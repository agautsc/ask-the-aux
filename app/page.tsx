"use client";

import { useRouter } from "next/navigation";
import { useSession } from "@/hooks/useSession";

export default function HomePage() {
  const router = useRouter();
  const { session, resetSession } = useSession();
  const hasActiveSession = session && !session.isComplete;
  const hasCompletedSession = session?.isComplete;

  return (
    <main className="min-h-[100dvh] flex flex-col items-center justify-center px-6 pb-safe bg-bg">
      <div className="w-full max-w-sm flex flex-col items-center gap-8">
        {/* Logo */}
        <div className="text-center">
          <div className="text-6xl mb-4">🎵</div>
          <h1 className="text-4xl font-bold text-white tracking-tight">
            Ask the Aux
          </h1>
          <p className="mt-2 text-muted text-lg">What song says it all?</p>
        </div>

        {/* Actions */}
        <div className="w-full flex flex-col gap-3">
          <button
            onClick={() => router.push("/setup")}
            className="w-full min-h-[56px] bg-accent active:bg-accent-hover text-black font-bold text-lg rounded-2xl transition-colors"
          >
            Start New Session
          </button>

          {hasActiveSession && (
            <button
              onClick={() => router.push("/session/handoff")}
              className="w-full min-h-[56px] bg-surface active:bg-surface-2 text-white font-semibold text-lg rounded-2xl border border-white/10 transition-colors"
            >
              Continue Session &rsaquo;
            </button>
          )}

          {hasCompletedSession && (
            <button
              onClick={() => router.push("/session/playlist")}
              className="w-full min-h-[56px] bg-surface active:bg-surface-2 text-white font-semibold text-lg rounded-2xl border border-white/10 transition-colors"
            >
              View Completed Playlist &rsaquo;
            </button>
          )}

          {session && (
            <button
              onClick={resetSession}
              className="w-full min-h-[48px] text-muted text-sm active:text-white transition-colors"
            >
              Clear Session
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
