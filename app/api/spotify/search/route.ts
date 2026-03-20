import { NextRequest, NextResponse } from "next/server";

// Module-level token cache (persists within a serverless instance lifetime)
let cachedToken: string | null = null;
let tokenExpiresAt = 0;

async function getClientToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiresAt - 30_000) {
    return cachedToken;
  }

  const credentials = Buffer.from(
    `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
  ).toString("base64");

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${credentials}`,
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) {
    throw new Error(`Token fetch failed: ${res.status}`);
  }

  const data = await res.json();
  cachedToken = data.access_token as string;
  tokenExpiresAt = Date.now() + (data.expires_in as number) * 1000;
  return cachedToken;
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q");
  if (!q || q.trim().length < 2) {
    return NextResponse.json({ tracks: [] });
  }

  try {
    const token = await getClientToken();
    const searchUrl = `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track&limit=10&market=US`;

    const res = await fetch(searchUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      // Token may have been revoked — clear cache and retry once
      cachedToken = null;
      tokenExpiresAt = 0;
      const freshToken = await getClientToken();
      const retryRes = await fetch(searchUrl, {
        headers: { Authorization: `Bearer ${freshToken}` },
      });
      if (!retryRes.ok) {
        return NextResponse.json({ tracks: [] }, { status: 502 });
      }
      const retryData = await retryRes.json();
      return NextResponse.json({ tracks: retryData.tracks?.items ?? [] });
    }

    const data = await res.json();
    return NextResponse.json({ tracks: data.tracks?.items ?? [] });
  } catch {
    return NextResponse.json({ tracks: [] }, { status: 500 });
  }
}
