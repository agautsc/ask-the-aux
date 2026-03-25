"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useSession } from "@/hooks/useSession";
import { SpotifyTrack } from "@/lib/types";

export default function ConfirmPage() {
  const router = useRouter();
  const { session, isComplete, answerQuestion } = useSession();
  const [track, setTrack] = useState<SpotifyTrack | null>(null);
  const [guestName, setGuestName] = useState<string>("");
  // Prevents the effect from re-running (and redirecting) after submission
  const submitted = useRef(false);

  useEffect(() => {
    if (submitted.current) return;
    if (!session) {
      router.replace("/");
      return;
    }
    if (isComplete) {
      router.replace("/session/playlist");
      return;
    }
    // Read track from sessionStorage
    const raw = sessionStorage.getItem("pending-track");
    if (!raw) {
      router.replace("/session/question");
      return;
    }
    setTrack(JSON.parse(raw) as SpotifyTrack);
    setGuestName(sessionStorage.getItem("guest-name") ?? "");
  }, [session, isComplete, router]);

  if (!session || !track) return null;

  const question = session.questions[session.currentQuestionIndex];
  const art = track.album.images[0]?.url;
  const artist = track.artists.map((a) => a.name).join(", ");
  const isLastQuestion =
    session.currentQuestionIndex === session.questions.length - 1;

  function handleConfirm() {
    if (!track) return;
    submitted.current = true;
    answerQuestion({
      guestName: guestName || undefined,
      trackName: track.name,
      artistName: track.artists.map((a) => a.name).join(", "),
      albumArtUrl: track.album.images[0]?.url,
      spotifyUri: track.uri,
      spotifyTrackId: track.id,
    });
    sessionStorage.removeItem("pending-track");
    sessionStorage.removeItem("guest-name");

    if (isLastQuestion) {
      router.push("/session/playlist");
    } else {
      router.push("/session/handoff");
    }
  }

  return (
    <main className="min-h-[100dvh] flex flex-col bg-bg">
      {/* Header */}
      <div className="flex items-center gap-4 px-4 pt-4 py-4 border-b border-white/10">
        <button
          onClick={() => router.back()}
          className="text-muted active:text-white p-2 -ml-2 flex items-center gap-1"
        >
          ← Search Again
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-8">
        <p className="text-muted text-sm mb-2 text-center">{question.text}</p>

        {art ? (
          <Image
            src={art}
            alt={track.album.name}
            width={200}
            height={200}
            className="rounded-2xl w-48 h-48 object-cover mb-6 shadow-xl"
          />
        ) : (
          <div className="w-48 h-48 rounded-2xl bg-surface flex items-center justify-center mb-6 text-5xl">
            🎵
          </div>
        )}

        <h2 className="text-2xl font-bold text-white text-center">
          {track.name}
        </h2>
        <p className="text-muted text-lg text-center mt-1">{artist}</p>
        <p className="text-muted/60 text-sm text-center mt-1">
          {track.album.name}
        </p>
      </div>

      {/* Footer */}
      <div className="px-6 py-4 pb-safe">
        <button
          onClick={handleConfirm}
          className="w-full min-h-[56px] bg-accent active:bg-accent-hover text-black font-bold text-lg rounded-2xl transition-colors"
        >
          {isLastQuestion ? "Finish Session ✓" : "Add to Playlist ✓"}
        </button>
      </div>
    </main>
  );
}
