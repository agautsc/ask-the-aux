import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getProviderTrackIds,
  normalizeBuildPlaylistPayload,
} from "../lib/playlist-payload.ts";

const youtubeEntry = {
  id: "entry-1",
  name: "Adam",
  track: {
    id: "video-1",
    name: "Song",
    artistNames: ["Artist"],
    albumName: "YouTube",
    provider: "youtube",
    externalUrl: "https://youtube.com/watch?v=video-1",
    imageUrl: null,
    youtubeVideoId: "video-1",
  },
};

const spotifyEntry = {
  id: "entry-2",
  name: "Sam",
  track: {
    id: "track-1",
    name: "Other Song",
    artistNames: ["Other Artist"],
    albumName: "Record",
    provider: "spotify",
    externalUrl: "https://open.spotify.com/track/track-1",
    imageUrl: null,
    spotifyUri: "spotify:track:track-1",
  },
};

test("normalizes playlist name separately from question", () => {
  assert.deepEqual(
    normalizeBuildPlaylistPayload({
      question: "  What song starts the night? ",
      playlistName: "  Friday songs ",
      entries: [youtubeEntry],
    }),
    {
      question: "What song starts the night?",
      playlistName: "Friday songs",
      entries: [youtubeEntry],
    },
  );
});

test("rejects malformed entries before playlist side effects", () => {
  assert.deepEqual(
    normalizeBuildPlaylistPayload({
      question: "Prompt",
      entries: [{ id: "broken" }],
    }),
    { error: "Entries must include a name and selected song." },
  );
});

test("filters provider-specific IDs before playlist creation", () => {
  assert.deepEqual(getProviderTrackIds([youtubeEntry, spotifyEntry], "youtube"), ["video-1"]);
  assert.deepEqual(getProviderTrackIds([youtubeEntry, spotifyEntry], "spotify"), [
    "spotify:track:track-1",
  ]);
});
