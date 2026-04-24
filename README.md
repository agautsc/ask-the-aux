# Ask The Aux

One-question playlist MVP built with Next.js, with Spotify and YouTube playlist options.

## What it does

1. Start a round with one question.
2. Each person answers with a song and their name.
3. Anyone can pass to the next person.
4. The final person builds either a Spotify or YouTube playlist in the connected account.
5. A markdown recap of names and songs can be downloaded.

## Setup

1. Create a Spotify app if you want the Spotify flow.
2. Add `http://127.0.0.1:3000/api/spotify/callback` as a Spotify redirect URI.
3. Create Google OAuth web credentials and enable the YouTube Data API if you want the YouTube flow.
4. Add `http://127.0.0.1:3000/api/youtube/callback` as an authorized Google redirect URI.
5. Copy `.env.example` to `.env.local` and fill in the provider values you want to use.
6. Install dependencies with `npm install`.
7. Start the app with `npm run dev`.

## Notes

- Spotify search uses your app credentials on the server.
- Playlist creation uses Spotify user auth and creates a private playlist.
- YouTube playlist creation uses Google OAuth and the YouTube Data API.
- YouTube search uses the YouTube Data API and works best with `YOUTUBE_API_KEY` configured.
- Round progress is saved in browser local storage for quick MVP persistence.
- For local Spotify auth, use `127.0.0.1` instead of `localhost`. Spotify's current redirect URI rules allow loopback IPs over HTTP, but not `localhost`.
