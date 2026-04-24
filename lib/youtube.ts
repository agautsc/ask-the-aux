import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

const AUTH_BASE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API_BASE_URL = "https://www.googleapis.com/youtube/v3";
const ACCESS_COOKIE = "youtube_access_token";
const REFRESH_COOKIE = "youtube_refresh_token";
const EXPIRY_COOKIE = "youtube_access_token_expires_at";
const SCOPES = ["https://www.googleapis.com/auth/youtube"];

type YouTubeTokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope: string;
  token_type: string;
};

function shouldUseSecureCookies() {
  const redirectUri = process.env.GOOGLE_REDIRECT_URI ?? "";
  return process.env.NODE_ENV === "production" || redirectUri.startsWith("https://");
}

function getYouTubeEnv() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;
  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(
      "Missing Google configuration. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI.",
    );
  }

  return { clientId, clientSecret, redirectUri, apiKey };
}

function getStateSecret() {
  return process.env.GOOGLE_STATE_SECRET ?? getYouTubeEnv().clientSecret;
}

function getSafeExpiryTimestamp(expiresInSeconds: number) {
  return Date.now() + Math.max(0, expiresInSeconds - 60) * 1000;
}

function randomState() {
  return crypto.randomUUID();
}

function createSignedState() {
  const nonce = randomState();
  const signature = createHmac("sha256", getStateSecret()).update(nonce).digest("hex");
  return `${nonce}.${signature}`;
}

function isValidSignedState(state: string | null) {
  if (!state) {
    return false;
  }

  const [nonce, signature] = state.split(".");

  if (!nonce || !signature) {
    return false;
  }

  const expected = createHmac("sha256", getStateSecret()).update(nonce).digest("hex");
  const actualBuffer = Buffer.from(signature, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");

  if (actualBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(actualBuffer, expectedBuffer);
}

async function fetchGoogleToken(body: URLSearchParams): Promise<YouTubeTokenResponse> {
  const { clientId, clientSecret } = getYouTubeEnv();
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      ...Object.fromEntries(body.entries()),
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Google token request failed: ${response.status} ${errorText}`);
  }

  return response.json();
}

export function applyYouTubeUserCookies(
  response: NextResponse,
  accessToken: string,
  refreshToken: string,
  expiresInSeconds: number,
) {
  const common = {
    httpOnly: true as const,
    secure: shouldUseSecureCookies(),
    sameSite: "lax" as const,
    path: "/",
  };

  response.cookies.set(ACCESS_COOKIE, accessToken, {
    ...common,
    maxAge: expiresInSeconds,
  });

  if (refreshToken) {
    response.cookies.set(REFRESH_COOKIE, refreshToken, {
      ...common,
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  response.cookies.set(EXPIRY_COOKIE, String(getSafeExpiryTimestamp(expiresInSeconds)), {
    ...common,
    maxAge: expiresInSeconds,
  });
}

async function setYouTubeUserCookies(
  accessToken: string,
  refreshToken: string,
  expiresInSeconds: number,
) {
  const store = await cookies();
  const common = {
    httpOnly: true as const,
    secure: shouldUseSecureCookies(),
    sameSite: "lax" as const,
    path: "/",
  };

  store.set(ACCESS_COOKIE, accessToken, { ...common, maxAge: expiresInSeconds });

  if (refreshToken) {
    store.set(REFRESH_COOKIE, refreshToken, {
      ...common,
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  store.set(EXPIRY_COOKIE, String(getSafeExpiryTimestamp(expiresInSeconds)), {
    ...common,
    maxAge: expiresInSeconds,
  });
}

export async function getAuthorizationUrl() {
  const { clientId, redirectUri } = getYouTubeEnv();
  const state = createSignedState();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    scope: SCOPES.join(" "),
    state,
  });

  return `${AUTH_BASE_URL}?${params.toString()}`;
}

export async function exchangeCodeForTokens(code: string, state: string | null) {
  const { redirectUri } = getYouTubeEnv();

  if (!isValidSignedState(state)) {
    throw new Error("YouTube state mismatch. Please try connecting again.");
  }

  const token = await fetchGoogleToken(
    new URLSearchParams({
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
  );

  await setYouTubeUserCookies(token.access_token, token.refresh_token ?? "", token.expires_in);
  return token;
}

async function refreshUserAccessToken(refreshToken: string) {
  const token = await fetchGoogleToken(
    new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  );

  await setYouTubeUserCookies(token.access_token, token.refresh_token ?? refreshToken, token.expires_in);
  return token.access_token;
}

export async function getValidUserAccessToken() {
  const store = await cookies();
  const accessToken = store.get(ACCESS_COOKIE)?.value;
  const refreshToken = store.get(REFRESH_COOKIE)?.value;
  const expiry = Number(store.get(EXPIRY_COOKIE)?.value ?? "0");

  if (accessToken && Date.now() < expiry) {
    return accessToken;
  }

  if (refreshToken) {
    return refreshUserAccessToken(refreshToken);
  }

  return null;
}

export async function youtubeFetch<T>(
  path: string,
  init?: RequestInit,
  accessToken?: string,
  apiKey?: string,
): Promise<T> {
  const token = accessToken ?? (await getValidUserAccessToken());
  const headers = new Headers(init?.headers);

  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const requestUrl = new URL(`${API_BASE_URL}${path}`);

  if (!token && apiKey) {
    requestUrl.searchParams.set("key", apiKey);
  }

  const response = await fetch(requestUrl, {
    ...init,
    headers,
    cache: "no-store",
  });
 
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`YouTube API request failed: ${response.status} ${errorText}`);
  }

  return response.json() as Promise<T>;
}

export async function getYouTubeProfile() {
  const accessToken = await getValidUserAccessToken();

  if (!accessToken) {
    return null;
  }

  try {
    const response = await youtubeFetch<{
      items?: Array<{
        id: string;
        snippet?: {
          title?: string;
          customUrl?: string;
        };
      }>;
    }>("/channels?part=snippet&mine=true", undefined, accessToken);

    const channel = response.items?.[0];

    if (!channel) {
      return null;
    }

    return {
      id: channel.id,
      displayName: channel.snippet?.title ?? "YouTube user",
      youtubeUrl: channel.snippet?.customUrl
        ? `https://www.youtube.com/${channel.snippet.customUrl}`
        : "https://www.youtube.com",
    };
  } catch {
    return null;
  }
}

export function getYouTubeApiKey() {
  return getYouTubeEnv().apiKey;
}

export async function hasYouTubeConnection() {
  const accessToken = await getValidUserAccessToken();
  return Boolean(accessToken);
}
