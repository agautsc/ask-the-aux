"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/hooks/useSession";
import { useSpotifySearch } from "@/hooks/useSpotifySearch";
import { SearchBar } from "@/components/SearchBar";
import { SongCard } from "@/components/SongCard";
import { SpotifyTrack } from "@/lib/types";

// Mock tracks used before Spotify is wired up (or as fallback)
const MOCK_TRACKS: SpotifyTrack[] = [
  {
    id: "mock1",
    name: "Cruel Summer",
    uri: "spotify:track:1BxfuPKGuaTgP7aM0Bbdwr",
    artists: [{ name: "Taylor Swift" }],
    album: {
      name: "Lover",
      images: [{ url: "", width: 64, height: 64 }],
    },
  },
  {
    id: "mock2",
    name: "Eye of the Tiger",
    uri: "spotify:track:2HHtWyy5CgaQbC7XSoOb0e",
    artists: [{ name: "Survivor" }],
    album: {
      name: "Eye of the Tiger",
      images: [{ url: "", width: 64, height: 64 }],
    },
  },
  {
    id: "mock3",
    name: "Bohemian Rhapsody",
    uri: "spotify:track:7tFiyTwD0nx5a1eklYtX2J",
    artists: [{ name: "Queen" }],
    album: {
      name: "A Night at the Opera",
      images: [{ url: "", width: 64, height: 64 }],
    },
  },
];

export default function QuestionPage() {
  const router = useRouter();
  const { session, isComplete } = useSession();
  const [query, setQuery] = useState("");
  const { results, isLoading, error } = useSpotifySearch(query);

  useEffect(() => {
    if (!session) {
      router.replace("/");
      return;
    }
    if (isComplete) {
      router.replace("/session/playlist");
    }
  }, [session, isComplete, router]);

  if (!session || isComplete) return null;

  const question = session.questions[session.currentQuestionIndex];
  const questionNumber = session.currentQuestionIndex + 1;
  const totalQuestions = session.questions.length;

  // Use live results if available, otherwise show mocks when no query
  const displayTracks = query.length >= 2 ? results : [];
  const showMocks = query.length === 0;

  function handleSelectTrack(track: SpotifyTrack) {
    sessionStorage.setItem("pending-track", JSON.stringify(track));
    router.push("/session/confirm");
  }

  return (
    <main className="min-h-[100dvh] flex flex-col bg-bg">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-white/10">
        <p className="text-muted text-sm font-medium mb-1">
          Question {questionNumber} of {totalQuestions}
        </p>
        <h1 className="text-2xl font-bold text-white leading-tight">
          {question.text}
        </h1>
      </div>

      {/* Search */}
      <div className="px-4 py-4">
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder="Search for a song..."
        />
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto px-4 pb-safe">
        {isLoading && (
          <div className="flex flex-col gap-2">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="h-[56px] bg-surface rounded-xl animate-pulse"
              />
            ))}
          </div>
        )}

        {error && (
          <p className="text-red-400 text-sm text-center py-8">{error}</p>
        )}

        {!isLoading && !error && displayTracks.length > 0 && (
          <div className="flex flex-col gap-2">
            {displayTracks.map((track) => (
              <SongCard key={track.id} track={track} onClick={handleSelectTrack} />
            ))}
          </div>
        )}

        {!isLoading && !error && query.length >= 2 && displayTracks.length === 0 && (
          <p className="text-muted text-sm text-center py-8">
            No results for &ldquo;{query}&rdquo;
          </p>
        )}

        {showMocks && (
          <div className="flex flex-col gap-2">
            <p className="text-muted text-xs text-center pb-3">
              Example songs — search above to find yours
            </p>
            {MOCK_TRACKS.map((track) => (
              <SongCard key={track.id} track={track} onClick={handleSelectTrack} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
