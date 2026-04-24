export type MediaProvider = "spotify" | "youtube";

export type SongChoice = {
  id: string;
  name: string;
  artistNames: string[];
  albumName: string;
  provider: MediaProvider;
  externalUrl: string;
  imageUrl: string | null;
  spotifyUri?: string;
  youtubeVideoId?: string;
};

export type PlaylistEntry = {
  id: string;
  name: string;
  track: SongChoice;
};
