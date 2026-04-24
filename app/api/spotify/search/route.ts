import { NextRequest, NextResponse } from "next/server";
import { spotifyFetch } from "@/lib/spotify";
import type { SongChoice } from "@/lib/types";

type SpotifySearchResponse = {
  tracks?: {
    items: Array<{
      id: string;
      name: string;
      uri: string;
      external_urls?: { spotify?: string };
      album?: {
        name: string;
        images?: Array<{ url: string }>;
      };
      artists?: Array<{ name: string }>;
    }>;
  };
};

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim();

  if (!query) {
    return NextResponse.json({ tracks: [] });
  }

  try {
    const data = await spotifyFetch<SpotifySearchResponse>(
      `/search?type=track&limit=8&q=${encodeURIComponent(query)}`,
    );

    const tracks: SongChoice[] =
      data.tracks?.items.map((track) => ({
        id: track.id,
        name: track.name,
        artistNames: track.artists?.map((artist) => artist.name) ?? [],
        albumName: track.album?.name ?? "",
        provider: "spotify",
        externalUrl: track.external_urls?.spotify ?? `https://open.spotify.com/track/${track.id}`,
        imageUrl: track.album?.images?.[0]?.url ?? null,
        spotifyUri: track.uri,
      })) ?? [];

    return NextResponse.json({ tracks });
  } catch (caughtError) {
    const message = caughtError instanceof Error ? caughtError.message : "Spotify search failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
