import { NextRequest, NextResponse } from "next/server";
import { getProviderTrackIds, normalizeBuildPlaylistPayload } from "@/lib/playlist-payload";
import { getValidUserAccessToken, spotifyFetch } from "@/lib/spotify";

function chunk<T>(items: T[], size: number) {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const payload = normalizeBuildPlaylistPayload(body);

    if ("error" in payload) {
      return NextResponse.json({ error: payload.error }, { status: 400 });
    }

    const uris = getProviderTrackIds(payload.entries, "spotify");

    if (uris.length !== payload.entries.length) {
      return NextResponse.json(
        { error: "Every answer must be a Spotify track before building a Spotify playlist." },
        { status: 400 },
      );
    }

    const accessToken = await getValidUserAccessToken();

    if (!accessToken) {
      return NextResponse.json(
        { error: "Connect Spotify before building the playlist." },
        { status: 401 },
      );
    }

    const playlistName = payload.playlistName.slice(0, 100);
    const description = `Ask The Aux question: ${payload.question}`;

    const playlist = await spotifyFetch<{
      id: string;
      external_urls?: { spotify?: string };
    }>(
      "/me/playlists",
      {
        method: "POST",
        body: JSON.stringify({
          name: playlistName,
          description: description.slice(0, 300),
          public: false,
        }),
      },
      accessToken,
    );

    for (const uriBatch of chunk(uris, 100)) {
      await spotifyFetch(
        `/playlists/${playlist.id}/items`,
        {
          method: "POST",
          body: JSON.stringify({ uris: uriBatch }),
        },
        accessToken,
      );
    }

    return NextResponse.json({
      playlistId: playlist.id,
      playlistUrl: playlist.external_urls?.spotify ?? `https://open.spotify.com/playlist/${playlist.id}`,
    });
  } catch (caughtError) {
    const message = caughtError instanceof Error ? caughtError.message : "Could not build playlist.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
