# Ask The Aux

One-question playlist MVP built with Next.js. YouTube is the recommended MVP path; Spotify is still available as an experimental provider.

## What it does

1. Start a round with one question.
2. Each person answers with a song and their name.
3. Anyone can pass to the next person.
4. The host reviews answers, then builds either a YouTube playlist or an experimental Spotify playlist in the connected account.
5. A markdown recap of names and songs can be downloaded.

## Setup

1. Copy `.env.example` to `.env.local`.
2. For YouTube search only, set `YOUTUBE_API_KEY`.
3. For YouTube playlist creation, create Google OAuth web credentials, enable the YouTube Data API, set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI`, then add `http://127.0.0.1:3000/api/youtube/callback` as an authorized redirect URI.
4. For experimental Spotify support, create a Spotify app, set `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, and `SPOTIFY_REDIRECT_URI`, then add `http://127.0.0.1:3000/api/spotify/callback` as a Spotify redirect URI.
5. Install dependencies with `npm install`.
6. Start the app with `npm run dev`.

## Checks

- `npm run lint` runs ESLint through the CLI.
- `npm run test` runs focused Node tests for local helpers.
- `npm run build` verifies the production Next.js build.

## Notes

- Spotify search uses your app credentials on the server.
- Playlist creation uses Spotify user auth and creates a private playlist.
- YouTube playlist creation uses Google OAuth and the YouTube Data API.
- YouTube search uses the YouTube Data API and can run from `YOUTUBE_API_KEY` without Google OAuth values.
- Round progress is saved in browser local storage for quick MVP persistence.
- For local Spotify auth, use `127.0.0.1` instead of `localhost`. Spotify's current redirect URI rules allow loopback IPs over HTTP, but not `localhost`.
