import { NextRequest, NextResponse } from "next/server";
import { getValidUserAccessToken, spotifyFetch } from "@/lib/spotify";
import type { PlaylistEntry } from "@/lib/types";

type BuildPlaylistPayload = {
  question: string;
  entries: PlaylistEntry[];
};

function chunk<T>(items: T[], size: number) {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as BuildPlaylistPayload;
    const question = body.question?.trim();
    const entries = body.entries ?? [];

    if (!question) {
      return NextResponse.json({ error: "Question is required." }, { status: 400 });
    }

    if (!entries.length) {
      return NextResponse.json({ error: "At least one answer is required." }, { status: 400 });
    }

    const accessToken = await getValidUserAccessToken();

    if (!accessToken) {
      return NextResponse.json(
        { error: "Connect Spotify before building the playlist." },
        { status: 401 },
      );
    }
    const playlistName = `Ask The Aux: ${question.slice(0, 60)}`;
    const description = `Built on ${new Date().toLocaleDateString("en-US")} from one shared question.`;

    const playlist = await spotifyFetch<{
      id: string;
      external_urls?: { spotify?: string };
    }>(
      "/me/playlists",
      {
        method: "POST",
        body: JSON.stringify({
          name: playlistName,
          description,
          public: false,
        }),
      },
      accessToken,
    );

    const uris = entries
      .filter((entry) => entry.track.provider === "spotify" && entry.track.spotifyUri)
      .map((entry) => entry.track.spotifyUri as string);

    if (uris.length !== entries.length) {
      return NextResponse.json(
        { error: "Every answer must be a Spotify track before building a Spotify playlist." },
        { status: 400 },
      );
    }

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
