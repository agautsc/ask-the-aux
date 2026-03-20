"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/hooks/useSession";
import { PlaylistItem } from "@/components/PlaylistItem";

export default function PlaylistPage() {
  const router = useRouter();
  const { session } = useSession();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!session) {
      router.replace("/");
    }
  }, [session, router]);

  if (!session) return null;

  const answeredQuestions = session.questions.filter((q) => q.answer);

  async function handleShare() {
    const text = session!.questions
      .filter((q) => q.answer)
      .map(
        (q, i) =>
          `Q${i + 1}: ${q.text}\n→ ${q.answer!.trackName} — ${q.answer!.artistName}${q.answer!.guestName ? ` (${q.answer!.guestName})` : ""}`
      )
      .join("\n\n");

    const shareData = {
      title: session!.name,
      text: `${session!.name}\n\n${text}`,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch {
        // User cancelled
      }
    } else {
      await navigator.clipboard.writeText(shareData.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <main className="min-h-[100dvh] flex flex-col bg-bg">
      {/* Header */}
      <div className="px-4 pt-4 pb-4 border-b border-white/10">
        <h1 className="text-2xl font-bold text-white">{session.name}</h1>
        <p className="text-muted text-sm mt-1">
          {answeredQuestions.length} song
          {answeredQuestions.length !== 1 ? "s" : ""}
        </p>
      </div>

      {/* Playlist */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="flex flex-col gap-3">
          {session.questions.map((question, i) => (
            <PlaylistItem key={question.id} question={question} index={i} />
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="px-4 py-4 pb-safe border-t border-white/10 flex flex-col gap-3">
        <button
          onClick={() => router.push("/export")}
          className="w-full min-h-[56px] bg-accent active:bg-accent-hover text-black font-bold text-lg rounded-2xl transition-colors"
        >
          Export to Spotify →
        </button>
        <button
          onClick={handleShare}
          className="w-full min-h-[56px] bg-surface active:bg-surface-2 text-white font-semibold text-base rounded-2xl border border-white/10 transition-colors"
        >
          {copied ? "Copied!" : "Share as Text"}
        </button>
        <button
          onClick={() => router.push("/")}
          className="w-full min-h-[48px] text-muted text-sm active:text-white transition-colors"
        >
          Back to Home
        </button>
      </div>
    </main>
  );
}
