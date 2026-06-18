import type { MediaProvider, PlaylistEntry, SongChoice } from "@/lib/types";

export type BuildPlaylistPayload = {
  question?: unknown;
  playlistName?: unknown;
  entries?: unknown;
};

export type NormalizedPlaylistPayload = {
  question: string;
  playlistName: string;
  entries: PlaylistEntry[];
};

function isSongChoice(value: unknown): value is SongChoice {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<SongChoice>;

  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    Array.isArray(candidate.artistNames) &&
    candidate.artistNames.every((artist) => typeof artist === "string") &&
    typeof candidate.albumName === "string" &&
    (candidate.provider === "spotify" || candidate.provider === "youtube") &&
    typeof candidate.externalUrl === "string"
  );
}

function isPlaylistEntry(value: unknown): value is PlaylistEntry {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<PlaylistEntry>;

  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    isSongChoice(candidate.track)
  );
}

export function normalizeBuildPlaylistPayload(
  body: BuildPlaylistPayload,
): NormalizedPlaylistPayload | { error: string } {
  const question = typeof body.question === "string" ? body.question.trim() : "";
  const playlistName =
    typeof body.playlistName === "string" ? body.playlistName.trim() : question;

  if (!question) {
    return { error: "Question is required." };
  }

  if (!Array.isArray(body.entries) || !body.entries.length) {
    return { error: "At least one answer is required." };
  }

  if (!body.entries.every(isPlaylistEntry)) {
    return { error: "Entries must include a name and selected song." };
  }

  return {
    question,
    playlistName: playlistName || question,
    entries: body.entries,
  };
}

export function getProviderTrackIds(entries: PlaylistEntry[], provider: MediaProvider) {
  if (provider === "spotify") {
    return entries
      .filter((entry) => entry.track.provider === "spotify" && entry.track.spotifyUri)
      .map((entry) => entry.track.spotifyUri as string);
  }

  return entries
    .filter((entry) => entry.track.provider === "youtube" && entry.track.youtubeVideoId)
    .map((entry) => entry.track.youtubeVideoId as string);
}
