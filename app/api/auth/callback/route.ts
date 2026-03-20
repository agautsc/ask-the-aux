import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  // Handle user denial
  if (error) {
    return NextResponse.redirect(`${APP_URL}/export?error=access_denied`);
  }

  // Verify state (CSRF protection)
  const cookieStore = await cookies();
  const savedState = cookieStore.get("spotify_auth_state")?.value;
  cookieStore.delete("spotify_auth_state");

  if (!state || state !== savedState) {
    return NextResponse.redirect(`${APP_URL}/export?error=state_mismatch`);
  }

  if (!code) {
    return NextResponse.redirect(`${APP_URL}/export?error=no_code`);
  }

  // Exchange code for tokens
  const credentials = Buffer.from(
    `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
  ).toString("base64");

  const tokenRes = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${credentials}`,
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: process.env.SPOTIFY_REDIRECT_URI!,
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(`${APP_URL}/export?error=token_exchange`);
  }

  const tokens = await tokenRes.json();

  // Store tokens in HTTP-only cookies (never exposed to browser JS)
  const isProduction = process.env.NODE_ENV === "production";
  cookieStore.set("spotify_access_token", tokens.access_token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    maxAge: tokens.expires_in, // ~3600 seconds
    path: "/",
  });

  if (tokens.refresh_token) {
    cookieStore.set("spotify_refresh_token", tokens.refresh_token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30, // 30 days
      path: "/",
    });
  }

  // Client-readable indicator — not sensitive, just signals "logged in" to the UI
  cookieStore.set("spotify_authed", "1", {
    httpOnly: false,
    secure: isProduction,
    sameSite: "lax",
    maxAge: tokens.expires_in,
    path: "/",
  });

  return NextResponse.redirect(`${APP_URL}/export?success=1`);
}
