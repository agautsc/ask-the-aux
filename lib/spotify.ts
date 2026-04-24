import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextResponse } from "next/server";

const ACCOUNTS_BASE_URL = "https://accounts.spotify.com";
const API_BASE_URL = "https://api.spotify.com/v1";
const ACCESS_COOKIE = "spotify_access_token";
const REFRESH_COOKIE = "spotify_refresh_token";
const EXPIRY_COOKIE = "spotify_access_token_expires_at";
const SCOPES = ["playlist-modify-private", "playlist-modify-public"];

type ClientCredentialsToken = {
  accessToken: string;
  expiresAt: number;
};

type SpotifyTokenResponse = {
  access_token: string;
  token_type: string;
  scope?: string;
  expires_in: number;
  refresh_token?: string;
};

let clientCredentialsCache: ClientCredentialsToken | null = null;

function shouldUseSecureCookies() {
  const redirectUri = process.env.SPOTIFY_REDIRECT_URI ?? "";
  return process.env.NODE_ENV === "production" || redirectUri.startsWith("https://");
}

function getSpotifyEnv() {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  const redirectUri = process.env.SPOTIFY_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(
      "Missing Spotify configuration. Set SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, and SPOTIFY_REDIRECT_URI.",
    );
  }

  return { clientId, clientSecret, redirectUri };
}

function getStateSecret() {
  const explicitSecret = process.env.SPOTIFY_STATE_SECRET;

  if (explicitSecret) {
    return explicitSecret;
  }

  const { clientSecret } = getSpotifyEnv();
  return clientSecret;
}

function createBasicAuth(clientId: string, clientSecret: string) {
  return Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
}

async function fetchSpotifyToken(
  body: URLSearchParams,
): Promise<SpotifyTokenResponse> {
  const { clientId, clientSecret } = getSpotifyEnv();
  const response = await fetch(`${ACCOUNTS_BASE_URL}/api/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${createBasicAuth(clientId, clientSecret)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
    cache: "no-store",
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify token request failed: ${response.status} ${errorText}`);
  }

  return response.json();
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

export async function getAuthorizationUrl() {
  const { clientId, redirectUri } = getSpotifyEnv();
  const state = createSignedState();

  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    scope: SCOPES.join(" "),
    redirect_uri: redirectUri,
    state,
  });

  return `${ACCOUNTS_BASE_URL}/authorize?${params.toString()}`;
}

export async function exchangeCodeForTokens(code: string, state: string | null) {
  const { redirectUri } = getSpotifyEnv();

  if (!isValidSignedState(state)) {
    throw new Error("Spotify state mismatch. Please try connecting again.");
  }

  const token = await fetchSpotifyToken(
    new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
  );

  await setSpotifyUserCookies(token.access_token, token.refresh_token ?? "", token.expires_in);
  return token;
}

export function applySpotifyUserCookies(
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

async function setSpotifyUserCookies(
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

  store.set(ACCESS_COOKIE, accessToken, {
    ...common,
    maxAge: expiresInSeconds,
  });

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

async function refreshUserAccessToken(refreshToken: string) {
  const token = await fetchSpotifyToken(
    new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  );

  await setSpotifyUserCookies(
    token.access_token,
    token.refresh_token ?? refreshToken,
    token.expires_in,
  );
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

export async function getAppAccessToken() {
  if (clientCredentialsCache && Date.now() < clientCredentialsCache.expiresAt) {
    return clientCredentialsCache.accessToken;
  }

  const token = await fetchSpotifyToken(
    new URLSearchParams({
      grant_type: "client_credentials",
    }),
  );

  clientCredentialsCache = {
    accessToken: token.access_token,
    expiresAt: getSafeExpiryTimestamp(token.expires_in),
  };

  return clientCredentialsCache.accessToken;
}

export async function spotifyFetch<T>(path: string, init?: RequestInit, accessToken?: string): Promise<T> {
  const token = accessToken ?? (await getAppAccessToken());
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Spotify API request failed: ${response.status} ${errorText}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function getSpotifyProfile() {
  const accessToken = await getValidUserAccessToken();

  if (!accessToken) {
    return null;
  }

  try {
    return await spotifyFetch<{
      id: string;
      display_name: string | null;
      external_urls?: { spotify?: string };
    }>("/me", undefined, accessToken);
  } catch {
    return null;
  }
}

export type { SpotifyTokenResponse };
