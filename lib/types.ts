export interface Session {
  id: string;
  name: string;
  createdAt: number;
  questions: Question[];
  currentQuestionIndex: number;
  isComplete: boolean;
}

export interface Question {
  id: string;
  text: string;
  orderIndex: number;
  answer?: SongAnswer;
}

export interface SongAnswer {
  guestName?: string;
  trackName: string;
  artistName: string;
  albumArtUrl?: string;
  spotifyUri: string;
  spotifyTrackId: string;
}

export interface SpotifyTrack {
  id: string;
  name: string;
  uri: string;
  artists: { name: string }[];
  album: {
    name: string;
    images: { url: string; width: number; height: number }[];
  };
}
