import { NextRequest, NextResponse } from "next/server";
import { decodeHtmlEntities } from "@/lib/html-text";
import type { SongChoice } from "@/lib/types";
import { getYouTubeApiKey, youtubeFetch } from "@/lib/youtube";

type YouTubeSearchResponse = {
  items?: Array<{
    id?: {
      videoId?: string;
    };
    snippet?: {
      title?: string;
      channelTitle?: string;
      thumbnails?: {
        high?: { url: string };
        medium?: { url: string };
        default?: { url: string };
      };
    };
  }>;
};

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim();

  if (!query) {
    return NextResponse.json({ tracks: [] });
  }

  try {
    const apiKey = getYouTubeApiKey();
    const data = await youtubeFetch<YouTubeSearchResponse>(
      `/search?part=snippet&type=video&maxResults=8&q=${encodeURIComponent(query + " song")}`,
      undefined,
      undefined,
      apiKey,
    );

    const tracks: SongChoice[] =
      data.items?.flatMap((item) => {
        if (!item.id?.videoId || !item.snippet?.title) {
          return [];
        }

        return [
          {
            id: item.id.videoId,
            name: decodeHtmlEntities(item.snippet.title),
            artistNames: item.snippet.channelTitle ? [decodeHtmlEntities(item.snippet.channelTitle)] : [],
            albumName: "YouTube",
            provider: "youtube",
            externalUrl: `https://www.youtube.com/watch?v=${item.id.videoId}`,
            imageUrl:
              item.snippet.thumbnails?.high?.url ??
              item.snippet.thumbnails?.medium?.url ??
              item.snippet.thumbnails?.default?.url ??
              null,
            youtubeVideoId: item.id.videoId,
          },
        ];
      }) ?? [];

    return NextResponse.json({ tracks });
  } catch (caughtError) {
    const message =
      caughtError instanceof Error
        ? caughtError.message
        : "YouTube search failed. Add YOUTUBE_API_KEY or connect YouTube first.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
