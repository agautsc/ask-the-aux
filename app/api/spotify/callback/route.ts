import { NextRequest, NextResponse } from "next/server";
import { applySpotifyUserCookies, exchangeCodeForTokens } from "@/lib/spotify";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const error = request.nextUrl.searchParams.get("error");

  if (error) {
    return NextResponse.redirect(new URL(`/?spotify_error=${encodeURIComponent(error)}`, request.url));
  }

  if (!code) {
    return NextResponse.redirect(new URL("/?spotify_error=missing_code", request.url));
  }

  try {
    const token = await exchangeCodeForTokens(code, state);
    const response = NextResponse.redirect(new URL("/?spotify=connected", request.url));

    applySpotifyUserCookies(
      response,
      token.access_token,
      token.refresh_token ?? "",
      token.expires_in,
    );

    return response;
  } catch (caughtError) {
    const message =
      caughtError instanceof Error ? caughtError.message : "Could not complete Spotify connection.";

    return NextResponse.redirect(
      new URL(`/?spotify_error=${encodeURIComponent(message)}`, request.url),
    );
  }
}
