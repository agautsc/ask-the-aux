import { NextRequest, NextResponse } from "next/server";
import { getProviderTrackIds, normalizeBuildPlaylistPayload } from "@/lib/playlist-payload";
import { getValidUserAccessToken, youtubeFetch } from "@/lib/youtube";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const payload = normalizeBuildPlaylistPayload(body);

    if ("error" in payload) {
      return NextResponse.json({ error: payload.error }, { status: 400 });
    }

    const videoIds = getProviderTrackIds(payload.entries, "youtube");

    if (videoIds.length !== payload.entries.length) {
      return NextResponse.json(
        { error: "Every answer must be a YouTube result before building a YouTube playlist." },
        { status: 400 },
      );
    }

    const accessToken = await getValidUserAccessToken();

    if (!accessToken) {
      return NextResponse.json(
        { error: "Connect YouTube before building the playlist." },
        { status: 401 },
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
            title: payload.playlistName.slice(0, 100),
            description: `Ask The Aux question: ${payload.question}`.slice(0, 5000),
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
