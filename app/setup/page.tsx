"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/hooks/useSession";

export default function SetupPage() {
  const router = useRouter();
  const { createSession } = useSession();
  const [sessionName, setSessionName] = useState("");
  const [questions, setQuestions] = useState<string[]>([""]);

  function addQuestion() {
    setQuestions((prev) => [...prev, ""]);
  }

  function updateQuestion(index: number, value: string) {
    setQuestions((prev) => prev.map((q, i) => (i === index ? value : q)));
  }

  function removeQuestion(index: number) {
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  }

  function handleStart() {
    const validQuestions = questions.map((q) => q.trim()).filter(Boolean);
    if (!sessionName.trim() || validQuestions.length === 0) return;
    createSession(sessionName.trim(), validQuestions);
    router.push("/session/handoff");
  }

  const canStart =
    sessionName.trim().length > 0 &&
    questions.some((q) => q.trim().length > 0);

  return (
    <main className="min-h-[100dvh] flex flex-col bg-bg">
      {/* Header */}
      <div className="flex items-center gap-4 px-4 pt-safe-or-4 py-4 border-b border-white/10">
        <button
          onClick={() => router.back()}
          className="text-muted active:text-white p-2 -ml-2"
          aria-label="Go back"
        >
          ←
        </button>
        <h1 className="text-lg font-semibold">New Session</h1>
      </div>

      {/* Form */}
      <div className="flex-1 overflow-y-auto px-4 py-6 flex flex-col gap-6">
        {/* Session Name */}
        <div>
          <label className="block text-sm text-muted mb-2 font-medium uppercase tracking-wider">
            Session Name
          </label>
          <input
            type="text"
            value={sessionName}
            onChange={(e) => setSessionName(e.target.value)}
            placeholder="e.g. Friday Dinner Party"
            className="w-full bg-surface border border-white/10 rounded-xl px-4 py-3 text-white placeholder-muted text-base focus:outline-none focus:border-accent"
          />
        </div>

        {/* Questions */}
        <div>
          <label className="block text-sm text-muted mb-3 font-medium uppercase tracking-wider">
            Questions
          </label>
          <div className="flex flex-col gap-3">
            {questions.map((q, i) => (
              <div key={i} className="flex gap-2 items-start">
                <input
                  type="text"
                  value={q}
                  onChange={(e) => updateQuestion(i, e.target.value)}
                  placeholder={`Question ${i + 1}...`}
                  className="flex-1 bg-surface border border-white/10 rounded-xl px-4 py-3 text-white placeholder-muted text-base focus:outline-none focus:border-accent"
                />
                {questions.length > 1 && (
                  <button
                    onClick={() => removeQuestion(i)}
                    className="mt-3 text-muted active:text-white p-1"
                    aria-label="Remove question"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>

          <button
            onClick={addQuestion}
            className="mt-3 flex items-center gap-2 text-accent active:text-accent-hover text-sm font-medium"
          >
            + Add Question
          </button>
        </div>
      </div>

      {/* Footer CTA */}
      <div className="px-4 py-4 pb-safe border-t border-white/10">
        <button
          onClick={handleStart}
          disabled={!canStart}
          className="w-full min-h-[56px] bg-accent active:bg-accent-hover disabled:opacity-40 text-black font-bold text-lg rounded-2xl transition-colors"
        >
          Start Session →
        </button>
      </div>
    </main>
  );
}
