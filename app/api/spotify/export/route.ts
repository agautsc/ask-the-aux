import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

interface ExportBody {
  playlistName: string;
  trackUris: string[];
}

async function refreshAccessToken(refreshToken: string): Promise<string | null> {
  const credentials = Buffer.from(
    `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
  ).toString("base64");

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${credentials}`,
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();

  // Update the access token cookie
  const cookieStore = await cookies();
  cookieStore.set("spotify_access_token", data.access_token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: data.expires_in,
    path: "/",
  });

  return data.access_token as string;
}

async function spotifyFetch(
  url: string,
  options: RequestInit,
  accessToken: string
): Promise<Response> {
  return fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
  });
}

export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  let accessToken = cookieStore.get("spotify_access_token")?.value;
  const refreshToken = cookieStore.get("spotify_refresh_token")?.value;

  if (!accessToken && refreshToken) {
    accessToken = (await refreshAccessToken(refreshToken)) ?? undefined;
  }

  if (!accessToken) {
    return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  }

  const body = (await request.json()) as ExportBody;
  const { playlistName, trackUris } = body;

  if (!playlistName || !trackUris?.length) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  // Get the current user's Spotify ID
  const meRes = await spotifyFetch(
    "https://api.spotify.com/v1/me",
    { method: "GET" },
    accessToken
  );

  if (meRes.status === 401 && refreshToken) {
    // Token expired — refresh and retry
    const newToken = await refreshAccessToken(refreshToken);
    if (!newToken) {
      return NextResponse.json({ error: "token_refresh_failed" }, { status: 401 });
    }
    accessToken = newToken;
    const retryMe = await spotifyFetch(
      "https://api.spotify.com/v1/me",
      { method: "GET" },
      accessToken
    );
    if (!retryMe.ok) {
      return NextResponse.json({ error: "auth_failed" }, { status: 401 });
    }
    const userData = await retryMe.json();
    return createPlaylistAndAddTracks(
      userData.id,
      playlistName,
      trackUris,
      accessToken
    );
  }

  if (!meRes.ok) {
    return NextResponse.json({ error: "auth_failed" }, { status: 401 });
  }

  const userData = await meRes.json();
  return createPlaylistAndAddTracks(
    userData.id,
    playlistName,
    trackUris,
    accessToken
  );
}

async function createPlaylistAndAddTracks(
  userId: string,
  name: string,
  trackUris: string[],
  accessToken: string
): Promise<NextResponse> {
  // Create the playlist
  const createRes = await spotifyFetch(
    `https://api.spotify.com/v1/users/${userId}/playlists`,
    {
      method: "POST",
      body: JSON.stringify({
        name,
        public: false,
        description: "Created with Ask the Aux 🎵",
      }),
    },
    accessToken
  );

  if (!createRes.ok) {
    return NextResponse.json({ error: "create_failed" }, { status: 500 });
  }

  const playlist = await createRes.json();
  const playlistId = playlist.id as string;
  const playlistUrl = playlist.external_urls?.spotify as string;

  // Add tracks in batches of 100 (Spotify API limit)
  const BATCH_SIZE = 100;
  for (let i = 0; i < trackUris.length; i += BATCH_SIZE) {
    const batch = trackUris.slice(i, i + BATCH_SIZE);
    const addRes = await spotifyFetch(
      `https://api.spotify.com/v1/playlists/${playlistId}/tracks`,
      {
        method: "POST",
        body: JSON.stringify({ uris: batch }),
      },
      accessToken
    );
    if (!addRes.ok) {
      return NextResponse.json({ error: "add_tracks_failed" }, { status: 500 });
    }
  }

  return NextResponse.json({
    playlistId,
    playlistUrl,
    name,
    trackCount: trackUris.length,
  });
}
