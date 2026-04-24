import { NextRequest, NextResponse } from "next/server";
import type { PlaylistEntry } from "@/lib/types";
import { getValidUserAccessToken, youtubeFetch } from "@/lib/youtube";

type BuildPlaylistPayload = {
  question: string;
  entries: PlaylistEntry[];
};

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
        { error: "Connect YouTube before building the playlist." },
        { status: 401 },
      );
    }

    const videoIds = entries
      .filter((entry) => entry.track.provider === "youtube" && entry.track.youtubeVideoId)
      .map((entry) => entry.track.youtubeVideoId as string);

    if (videoIds.length !== entries.length) {
      return NextResponse.json(
        { error: "Every answer must be a YouTube result before building a YouTube playlist." },
        { status: 400 },
      );
    }

    const playlist = await youtubeFetch<{
      id: string;
    }>(
      "/playlists?part=snippet,status",
      {
        method: "POST",
        body: JSON.stringify({
          snippet: {
            title: `Ask The Aux: ${question.slice(0, 100)}`,
            description: `Built from one shared question on ${new Date().toLocaleDateString("en-US")}.`,
          },
          status: {
            privacyStatus: "private",
          },
        }),
      },
      accessToken,
    );

    for (const videoId of videoIds) {
      await youtubeFetch(
        "/playlistItems?part=snippet",
        {
          method: "POST",
          body: JSON.stringify({
            snippet: {
              playlistId: playlist.id,
              resourceId: {
                kind: "youtube#video",
                videoId,
              },
            },
          }),
        },
        accessToken,
      );
    }

    return NextResponse.json({
      playlistId: playlist.id,
      playlistUrl: `https://www.youtube.com/playlist?list=${playlist.id}`,
    });
  } catch (caughtError) {
    const message = caughtError instanceof Error ? caughtError.message : "Could not build playlist.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
