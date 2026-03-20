"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/hooks/useSession";

export default function HandoffPage() {
  const router = useRouter();
  const { session } = useSession();
  const [guestName, setGuestName] = useState("");

  useEffect(() => {
    if (!session) {
      router.replace("/");
    }
  }, [session, router]);

  if (!session) return null;

  const questionNumber = session.currentQuestionIndex + 1;
  const totalQuestions = session.questions.length;

  function handleReady() {
    // Store guest name for use on the question page
    if (guestName.trim()) {
      sessionStorage.setItem("guest-name", guestName.trim());
    } else {
      sessionStorage.removeItem("guest-name");
    }
    router.push("/session/question");
  }

  return (
    <main className="min-h-[100dvh] flex flex-col items-center justify-center px-6 pb-safe bg-handoff">
      <div className="w-full max-w-sm flex flex-col items-center gap-8">
        {/* Progress */}
        <p className="text-white/60 text-base font-medium tracking-wider uppercase">
          Question {questionNumber} of {totalQuestions}
        </p>

        {/* Message */}
        <div className="text-center">
          <div className="text-5xl mb-4">📱</div>
          <h1 className="text-3xl font-bold text-white leading-tight">
            Pass the phone to the next person
          </h1>
        </div>

        {/* Guest name */}
        <div className="w-full">
          <label className="block text-white/60 text-sm mb-2 font-medium">
            Your name (optional)
          </label>
          <input
            type="text"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="Enter your name..."
            className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-white/40 text-base focus:outline-none focus:border-white/60"
          />
        </div>

        {/* CTA */}
        <button
          onClick={handleReady}
          className="w-full min-h-[56px] bg-accent active:bg-accent-hover text-black font-bold text-lg rounded-2xl transition-colors"
        >
          I&rsquo;m Ready →
        </button>
      </div>
    </main>
  );
}
