"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/hooks/useSession";
import Cookies from "js-cookie";
import { Suspense } from "react";

function ExportContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session } = useSession();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportResult, setExportResult] = useState<{
    name: string;
    playlistUrl: string;
    trackCount: number;
  } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) {
      router.replace("/");
      return;
    }
    // Check if we just returned from Spotify OAuth
    const success = searchParams.get("success");
    const error = searchParams.get("error");

    if (success) {
      setIsLoggedIn(true);
      // Clean up URL
      window.history.replaceState({}, "", "/export");
    }
    if (error) {
      const messages: Record<string, string> = {
        access_denied: "Spotify login was cancelled.",
        state_mismatch: "Security error. Please try again.",
        token_exchange: "Failed to connect to Spotify. Please try again.",
      };
      setAuthError(messages[error] ?? "Something went wrong.");
      window.history.replaceState({}, "", "/export");
    }

    // Check for existing token via a non-httpOnly cookie signal
    // We set a plain client-readable cookie just to indicate auth state
    const hasToken = Cookies.get("spotify_authed") === "1";
    if (hasToken) setIsLoggedIn(true);
  }, [session, router, searchParams]);

  if (!session) return null;

  async function handleExport() {
    if (!session) return;
    setIsExporting(true);
    setExportError(null);

    const trackUris = session.questions
      .filter((q) => q.answer?.spotifyUri)
      .map((q) => q.answer!.spotifyUri);

    if (trackUris.length === 0) {
      setExportError("No songs to export.");
      setIsExporting(false);
      return;
    }

    try {
      const res = await fetch("/api/spotify/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playlistName: session.name,
          trackUris,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 401) {
          setIsLoggedIn(false);
          setExportError("Session expired. Please log in again.");
        } else {
          setExportError("Export failed. Please try again.");
        }
        return;
      }

      setExportResult({
        name: data.name,
        playlistUrl: data.playlistUrl,
        trackCount: data.trackCount,
      });
    } catch {
      setExportError("Network error. Please try again.");
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <main className="min-h-[100dvh] flex flex-col bg-bg">
      {/* Header */}
      <div className="flex items-center gap-4 px-4 pt-4 py-4 border-b border-white/10">
        <button
          onClick={() => router.back()}
          className="text-muted active:text-white p-2 -ml-2"
        >
          ← Back
        </button>
        <h1 className="text-lg font-semibold">Export to Spotify</h1>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 pb-safe gap-6 text-center">
        {exportResult ? (
          /* Success state */
          <>
            <div className="text-6xl">✅</div>
            <div>
              <h2 className="text-2xl font-bold text-white">
                Playlist Created!
              </h2>
              <p className="text-muted mt-2">
                &ldquo;{exportResult.name}&rdquo; &mdash; {exportResult.trackCount} tracks
              </p>
            </div>
            <a
              href={exportResult.playlistUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full max-w-sm min-h-[56px] flex items-center justify-center bg-accent active:bg-accent-hover text-black font-bold text-lg rounded-2xl transition-colors"
            >
              Open in Spotify →
            </a>
          </>
        ) : !isLoggedIn ? (
          /* Not logged in */
          <>
            <div className="text-6xl">🎵</div>
            <div>
              <h2 className="text-2xl font-bold text-white">
                Export to Spotify
              </h2>
              <p className="text-muted mt-2">
                Sign in with your Spotify account to save this playlist.
              </p>
            </div>

            {authError && (
              <p className="text-red-400 text-sm">{authError}</p>
            )}

            <a
              href="/api/auth/login"
              className="w-full max-w-sm min-h-[56px] flex items-center justify-center bg-accent active:bg-accent-hover text-black font-bold text-lg rounded-2xl transition-colors"
            >
              Log in to Spotify
            </a>
          </>
        ) : (
          /* Logged in, ready to export */
          <>
            <div className="text-6xl">🎵</div>
            <div>
              <h2 className="text-2xl font-bold text-white">
                Ready to Export
              </h2>
              <p className="text-muted mt-2">
                {session.questions.filter((q) => q.answer).length} songs will
                be added to &ldquo;{session.name}&rdquo;
              </p>
            </div>

            {exportError && (
              <p className="text-red-400 text-sm">{exportError}</p>
            )}

            <button
              onClick={handleExport}
              disabled={isExporting}
              className="w-full max-w-sm min-h-[56px] bg-accent active:bg-accent-hover disabled:opacity-60 text-black font-bold text-lg rounded-2xl transition-colors"
            >
              {isExporting ? "Creating Playlist..." : "Create Playlist"}
            </button>
          </>
        )}
      </div>
    </main>
  );
}

export default function ExportPage() {
  return (
    <Suspense>
      <ExportContent />
    </Suspense>
  );
}
