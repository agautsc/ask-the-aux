"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { clearSession, loadSession, saveSession } from "@/lib/session";
import { Question, Session, SongAnswer } from "@/lib/types";

interface SessionContextType {
  session: Session | null;
  createSession: (name: string, questionTexts: string[]) => void;
  answerQuestion: (answer: SongAnswer) => void;
  resetSession: () => void;
  currentQuestion: Question | null;
  isComplete: boolean;
}

const SessionContext = createContext<SessionContextType | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);

  // Load from localStorage on mount
  useEffect(() => {
    setSession(loadSession());
  }, []);

  // Persist to localStorage on every change
  useEffect(() => {
    if (session) {
      saveSession(session);
    }
  }, [session]);

  const createSession = useCallback(
    (name: string, questionTexts: string[]) => {
      const newSession: Session = {
        id: crypto.randomUUID(),
        name,
        createdAt: Date.now(),
        questions: questionTexts.map((text, i) => ({
          id: crypto.randomUUID(),
          text,
          orderIndex: i,
        })),
        currentQuestionIndex: 0,
        isComplete: false,
      };
      setSession(newSession);
    },
    []
  );

  const answerQuestion = useCallback((answer: SongAnswer) => {
    setSession((prev) => {
      if (!prev) return prev;
      const questions = prev.questions.map((q, i) =>
        i === prev.currentQuestionIndex ? { ...q, answer } : q
      );
      const nextIndex = prev.currentQuestionIndex + 1;
      const isComplete = nextIndex >= questions.length;
      return {
        ...prev,
        questions,
        currentQuestionIndex: isComplete ? prev.currentQuestionIndex : nextIndex,
        isComplete,
      };
    });
  }, []);

  const resetSession = useCallback(() => {
    clearSession();
    setSession(null);
  }, []);

  const currentQuestion = session
    ? (session.questions[session.currentQuestionIndex] ?? null)
    : null;

  const isComplete = session?.isComplete ?? false;

  return (
    <SessionContext.Provider
      value={{
        session,
        createSession,
        answerQuestion,
        resetSession,
        currentQuestion,
        isComplete,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSessionContext(): SessionContextType {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSessionContext must be used within SessionProvider");
  return ctx;
}
