import { NextResponse } from "next/server";
import { getSpotifyProfile } from "@/lib/spotify";

export async function GET() {
  const profile = await getSpotifyProfile();

  return NextResponse.json({
    connected: Boolean(profile),
    profile: profile
      ? {
          id: profile.id,
          displayName: profile.display_name ?? "Spotify user",
          spotifyUrl: profile.external_urls?.spotify ?? null,
        }
      : null,
  });
}
