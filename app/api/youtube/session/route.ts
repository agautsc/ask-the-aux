import { NextResponse } from "next/server";
import { getYouTubeProfile, hasYouTubeConnection } from "@/lib/youtube";

export async function GET() {
  const [profile, connected] = await Promise.all([
    getYouTubeProfile(),
    hasYouTubeConnection(),
  ]);

  return NextResponse.json({
    connected,
    profile,
  });
}
