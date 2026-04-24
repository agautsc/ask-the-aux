"use client";

import { useEffect, useMemo, useState } from "react";
import type { MediaProvider, PlaylistEntry, SongChoice } from "@/lib/types";

type ProviderSession = {
  connected: boolean;
  profile: {
    id: string;
    displayName: string;
    spotifyUrl?: string | null;
    youtubeUrl?: string | null;
  } | null;
};

type RoundPhase = "setup" | "turn" | "review" | "complete";
type SubmissionStatus = "idle" | "locked";

type StoredRound = {
  question: string;
  entries: PlaylistEntry[];
  provider: MediaProvider;
  phase: RoundPhase;
};

const STORAGE_KEY = "ask-the-aux-round-v3";

function createEntry(name: string, track: SongChoice): PlaylistEntry {
  return {
    id: crypto.randomUUID(),
    name: name.trim(),
    track,
  };
}

function ordinal(value: number) {
  const remainder = value % 100;

  if (remainder >= 11 && remainder <= 13) {
    return `${value}th`;
  }

  switch (value % 10) {
    case 1:
      return `${value}st`;
    case 2:
      return `${value}nd`;
    case 3:
      return `${value}rd`;
    default:
      return `${value}th`;
  }
}

function ProviderCard({
  provider,
  currentProvider,
  title,
  description,
  connected,
  disabled,
  onChoose,
}: {
  provider: MediaProvider;
  currentProvider: MediaProvider;
  title: string;
  description: string;
  connected: boolean;
  disabled: boolean;
  onChoose: (provider: MediaProvider) => void;
}) {
  const isSelected = provider === currentProvider;

  return (
    <button
      className={`provider-card ${isSelected ? "selected" : ""}`}
      type="button"
      onClick={() => onChoose(provider)}
      disabled={disabled}
    >
      <span className="provider-card-top">
        <strong>{title}</strong>
        <span className={`connection-dot ${connected ? "connected" : ""}`} />
      </span>
      <span>{description}</span>
      <small>{connected ? "Connected" : "Connect before the playlist is built"}</small>
    </button>
  );
}

function SongArtwork({ track }: { track: SongChoice }) {
  return track.imageUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="cover" src={track.imageUrl} alt={`${track.albumName} cover`} />
  ) : (
    <div className="cover" />
  );
}

function SelectedSongCard({
  track,
  label = "Your answer",
  onClear,
}: {
  track: SongChoice;
  label?: string;
  onClear?: () => void;
}) {
  return (
    <div className="selected-song-card">
      <SongArtwork track={track} />
      <div className="song-meta">
        <span className="card-label">{label}</span>
        <strong>{track.name}</strong>
        <span>
          {track.artistNames.join(", ")}
          {track.albumName ? ` - ${track.albumName}` : ""}
        </span>
      </div>
      {onClear ? (
        <button className="button secondary compact" type="button" onClick={onClear}>
          Change
        </button>
      ) : null}
    </div>
  );
}

function SearchResultCard({
  track,
  selected,
  onSelect,
}: {
  track: SongChoice;
  selected: boolean;
  onSelect: (track: SongChoice) => void;
}) {
  return (
    <div className="search-card">
      <SongArtwork track={track} />
      <div className="song-meta">
        <strong>{track.name}</strong>
        <span>
          {track.artistNames.join(", ")}
          {track.albumName ? ` - ${track.albumName}` : ""}
        </span>
      </div>
      <button
        className={`button ${selected ? "secondary" : ""}`}
        type="button"
        onClick={() => onSelect(track)}
      >
        {selected ? "Selected" : "Choose song"}
      </button>
    </div>
  );
}

function EntrySummary({
  entry,
  index,
  editable,
  duplicate,
  onEdit,
  onRemove,
  onMoveUp,
  onMoveDown,
}: {
  entry: PlaylistEntry;
  index: number;
  editable: boolean;
  duplicate: boolean;
  onEdit?: () => void;
  onRemove?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}) {
  return (
    <div className={`entry-card ${duplicate ? "warning" : ""}`}>
      <div className="entry-main">
        <SongArtwork track={entry.track} />
        <div>
          <strong>
            {index + 1}. {entry.name || "Missing name"}
          </strong>
          <span>
            {entry.track.name} by {entry.track.artistNames.join(", ")}
          </span>
          {duplicate ? <small>Duplicate song in this round</small> : null}
        </div>
      </div>
      {editable ? (
        <div className="entry-actions">
          <button className="icon-button" type="button" onClick={onMoveUp} aria-label="Move answer up">
            Up
          </button>
          <button className="icon-button" type="button" onClick={onMoveDown} aria-label="Move answer down">
            Down
          </button>
          <button className="button secondary compact" type="button" onClick={onEdit}>
            Edit
          </button>
          <button className="button secondary compact danger" type="button" onClick={onRemove}>
            Remove
          </button>
        </div>
      ) : null}
    </div>
  );
}

export default function HomePage() {
  const [phase, setPhase] = useState<RoundPhase>("setup");
  const [provider, setProvider] = useState<MediaProvider>("youtube");
  const [questionDraft, setQuestionDraft] = useState("");
  const [question, setQuestion] = useState("");
  const [entries, setEntries] = useState<PlaylistEntry[]>([]);
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<SongChoice[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<SongChoice | null>(null);
  const [searchStatus, setSearchStatus] = useState<"idle" | "loading" | "error">("idle");
  const [searchMessage, setSearchMessage] = useState("");
  const [spotifySession, setSpotifySession] = useState<ProviderSession | null>(null);
  const [youtubeSession, setYouTubeSession] = useState<ProviderSession | null>(null);
  const [buildError, setBuildError] = useState("");
  const [isBuilding, setIsBuilding] = useState(false);
  const [playlistUrl, setPlaylistUrl] = useState<string | null>(null);
  const [hasLoadedStorage, setHasLoadedStorage] = useState(false);
  const [providerMessage, setProviderMessage] = useState("");
  const [submissionStatus, setSubmissionStatus] = useState<SubmissionStatus>("idle");
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [playlistName, setPlaylistName] = useState("");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);

    if (!saved) {
      setHasLoadedStorage(true);
      return;
    }

    try {
      const parsed = JSON.parse(saved) as StoredRound;
      const savedQuestion = parsed.question ?? "";

      setQuestion(savedQuestion);
      setQuestionDraft(savedQuestion);
      setEntries(parsed.entries ?? []);
      setProvider(parsed.provider ?? "youtube");
      setPhase(parsed.phase === "complete" ? "review" : parsed.phase ?? (savedQuestion ? "turn" : "setup"));
      setPlaylistName(savedQuestion ? `${savedQuestion} - Ask The Aux` : "");
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    } finally {
      setHasLoadedStorage(true);
    }
  }, []);

  useEffect(() => {
    if (!hasLoadedStorage) {
      return;
    }

    const payload: StoredRound = {
      question,
      entries,
      provider,
      phase,
    };

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }, [entries, hasLoadedStorage, phase, provider, question]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const spotifyState = params.get("spotify");
    const spotifyError = params.get("spotify_error");
    const youtubeState = params.get("youtube");
    const youtubeError = params.get("youtube_error");

    if (spotifyState === "connected") {
      setProviderMessage("Spotify connected. The final playlist has somewhere to land.");
      setProvider("spotify");
      return;
    }

    if (youtubeState === "connected") {
      setProviderMessage("YouTube connected. The final playlist has somewhere to land.");
      setProvider("youtube");
      return;
    }

    if (spotifyError) {
      setProviderMessage(`Spotify sign-in hit a problem: ${decodeURIComponent(spotifyError)}`);
      return;
    }

    if (youtubeError) {
      setProviderMessage(`YouTube sign-in hit a problem: ${decodeURIComponent(youtubeError)}`);
      return;
    }

    setProviderMessage("");
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSessions() {
      try {
        const [spotifyResponse, youtubeResponse] = await Promise.all([
          fetch("/api/spotify/session", { signal: controller.signal, cache: "no-store" }),
          fetch("/api/youtube/session", { signal: controller.signal, cache: "no-store" }),
        ]);

        const [spotifyData, youtubeData] = (await Promise.all([
          spotifyResponse.json(),
          youtubeResponse.json(),
        ])) as [ProviderSession, ProviderSession];

        setSpotifySession(spotifyData);
        setYouTubeSession(youtubeData);
      } catch {
        // Keep connect buttons visible if session checks fail.
      }
    }

    void loadSessions();

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (search.trim().length < 2 || submissionStatus === "locked" || phase === "review" || phase === "complete") {
      setSearchResults([]);
      setSearchStatus("idle");
      setSearchMessage("");
      return;
    }

    const controller = new AbortController();
    const handle = window.setTimeout(async () => {
      try {
        setSearchStatus("loading");
        setSearchMessage("");

        const response = await fetch(`/api/${provider}/search?q=${encodeURIComponent(search.trim())}`, {
          signal: controller.signal,
        });
        const data = (await response.json()) as { tracks?: SongChoice[]; error?: string };

        if (!response.ok) {
          throw new Error(data.error ?? "Search failed.");
        }

        setSearchResults(data.tracks ?? []);
        setSearchStatus("idle");

        if (!data.tracks?.length) {
          setSearchMessage("No songs matched yet. Try a title and artist together.");
        }
      } catch (caughtError) {
        if (controller.signal.aborted) {
          return;
        }

        setSearchStatus("error");
        setSearchResults([]);
        setSearchMessage(caughtError instanceof Error ? caughtError.message : "Search failed.");
      }
    }, 350);

    return () => {
      controller.abort();
      window.clearTimeout(handle);
    };
  }, [phase, provider, search, submissionStatus]);

  const providerLabel = provider === "spotify" ? "Spotify" : "YouTube";
  const activeSession = provider === "spotify" ? spotifySession : youtubeSession;
  const connectHref = provider === "spotify" ? "/api/spotify/login" : "/api/youtube/login";
  const profileHref =
    provider === "spotify" ? activeSession?.profile?.spotifyUrl : activeSession?.profile?.youtubeUrl;
  const currentTurnNumber = entries.length + 1;
  const isEditing = Boolean(editingEntryId);
  const canSubmitTurn = Boolean(name.trim() && selectedTrack);
  const duplicateTrackIds = useMemo(() => {
    const seen = new Set<string>();
    const duplicates = new Set<string>();

    entries.forEach((entry) => {
      const key = `${entry.track.provider}-${entry.track.id}`;
      if (seen.has(key)) {
        duplicates.add(key);
      }
      seen.add(key);
    });

    return duplicates;
  }, [entries]);

  function resetCurrentTurn() {
    setName("");
    setSearch("");
    setSearchResults([]);
    setSelectedTrack(null);
    setSearchMessage("");
    setSearchStatus("idle");
    setBuildError("");
    setEditingEntryId(null);
  }

  function changeProvider(nextProvider: MediaProvider) {
    if (phase !== "setup" || question || entries.length) {
      setBuildError("Start a fresh round before switching playlist provider.");
      return;
    }

    setProvider(nextProvider);
    resetCurrentTurn();
    setProviderMessage("");
  }

  function handleStartRound() {
    const trimmed = questionDraft.trim();
    if (!trimmed) {
      setBuildError("Add the one question you want everyone to answer first.");
      return;
    }

    setQuestion(trimmed);
    setPlaylistName(`${trimmed} - Ask The Aux`);
    setPlaylistUrl(null);
    setBuildError("");
    setPhase("turn");
  }

  function validateTurn() {
    if (!name.trim()) {
      return "Add your name before passing the device.";
    }

    if (!selectedTrack) {
      return "Choose the song that answers the question before continuing.";
    }

    if (selectedTrack.provider !== provider) {
      return `Pick a ${providerLabel} result before continuing.`;
    }

    return null;
  }

  function handleLockAnswer() {
    const message = validateTurn();
    if (message || !selectedTrack) {
      setBuildError(message ?? "Select a song first.");
      return;
    }

    if (editingEntryId) {
      setEntries((current) =>
        current.map((entry) =>
          entry.id === editingEntryId ? { ...entry, name: name.trim(), track: selectedTrack } : entry,
        ),
      );
      resetCurrentTurn();
      setPhase("review");
      return;
    }

    setEntries((current) => [...current, createEntry(name, selectedTrack)]);
    resetCurrentTurn();
    setSubmissionStatus("locked");
  }

  function handleNextPerson() {
    setSubmissionStatus("idle");
    setPhase("turn");
  }

  function handleReviewRound() {
    resetCurrentTurn();
    setSubmissionStatus("idle");
    setPhase("review");
  }

  function handleEditEntry(entry: PlaylistEntry) {
    setEditingEntryId(entry.id);
    setName(entry.name);
    setSelectedTrack(entry.track);
    setSearch("");
    setSearchResults([]);
    setSearchMessage("");
    setSubmissionStatus("idle");
    setPhase("turn");
  }

  function handleRemoveEntry(entryId: string) {
    setEntries((current) => current.filter((entry) => entry.id !== entryId));
  }

  function handleMoveEntry(entryId: string, direction: -1 | 1) {
    setEntries((current) => {
      const index = current.findIndex((entry) => entry.id === entryId);
      const nextIndex = index + direction;

      if (index < 0 || nextIndex < 0 || nextIndex >= current.length) {
        return current;
      }

      const nextEntries = [...current];
      const [entry] = nextEntries.splice(index, 1);
      nextEntries.splice(nextIndex, 0, entry);
      return nextEntries;
    });
  }

  async function handleBuildPlaylist() {
    if (!entries.length) {
      setBuildError("Lock at least one answer before building the playlist.");
      return;
    }

    if (!activeSession?.connected) {
      setBuildError(
        `Connect your ${providerLabel} account so we have somewhere to save the final playlist.`,
      );
      return;
    }

    setIsBuilding(true);
    setBuildError("");

    try {
      const response = await fetch(`/api/${provider}/build-playlist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: playlistName.trim() || question,
          entries,
        }),
      });

      const data = (await response.json()) as { playlistUrl?: string; error?: string };

      if (!response.ok || !data.playlistUrl) {
        throw new Error(data.error ?? "Could not build playlist.");
      }

      setPlaylistUrl(data.playlistUrl);
      setPhase("complete");
    } catch (caughtError) {
      setBuildError(
        caughtError instanceof Error ? caughtError.message : "Could not build the playlist.",
      );
    } finally {
      setIsBuilding(false);
    }
  }

  async function handleDownloadMarkdown() {
    try {
      const response = await fetch("/api/export-markdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          entries,
        }),
      });

      if (!response.ok) {
        throw new Error("Could not export markdown.");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const header = response.headers.get("Content-Disposition");
      const filenameMatch = header?.match(/filename="(.+)"/);

      anchor.href = url;
      anchor.download = filenameMatch?.[1] ?? "ask-the-aux-round.md";
      anchor.click();
      window.URL.revokeObjectURL(url);
    } catch (caughtError) {
      setBuildError(
        caughtError instanceof Error ? caughtError.message : "Could not export markdown.",
      );
    }
  }

  function handleStartOver() {
    const confirmed = window.confirm("Start a new round and clear the answers on this device?");
    if (!confirmed) {
      return;
    }

    setPhase("setup");
    setQuestion("");
    setQuestionDraft("");
    setEntries([]);
    setPlaylistUrl(null);
    setPlaylistName("");
    setSubmissionStatus("idle");
    resetCurrentTurn();
    window.localStorage.removeItem(STORAGE_KEY);
  }

  return (
    <main className="page-shell">
      <section className="app-frame">
        <div className="topbar">
          <div>
            <div className="eyebrow">Ask The Aux</div>
            <h1 className="headline">
              {phase === "setup"
                ? "Set the question."
                : phase === "turn"
                  ? isEditing
                    ? "Fix this answer."
                    : "Now answering."
                  : phase === "review"
                    ? "Host review."
                    : "Playlist ready."}
            </h1>
          </div>
          {phase !== "setup" ? (
            <button className="button secondary" type="button" onClick={handleStartOver}>
              Start over
            </button>
          ) : null}
        </div>

        {phase === "setup" ? (
          <section className="screen setup-screen">
            <div className="screen-copy">
              <span className="step-label">Setup</span>
              <h2>Choose where the final playlist will live.</h2>
              <p>
                Pick once, connect the host account, then pass the device around the room for song
                answers.
              </p>
            </div>

            <div className="provider-grid">
              <ProviderCard
                provider="youtube"
                currentProvider={provider}
                title="YouTube"
                description="Currently the most reliable connection flow."
                connected={Boolean(youtubeSession?.connected)}
                disabled={false}
                onChoose={changeProvider}
              />
              <ProviderCard
                provider="spotify"
                currentProvider={provider}
                title="Spotify"
                description="Familiar music search and Spotify playlist creation."
                connected={Boolean(spotifySession?.connected)}
                disabled={false}
                onChoose={changeProvider}
              />
            </div>

            <div className="host-strip">
              <div>
                <strong>{providerLabel} destination</strong>
                <p>
                  {activeSession?.connected
                    ? `Connected as ${activeSession.profile?.displayName ?? `${providerLabel} user`}.`
                    : `Connect your ${providerLabel} account so the finished playlist can be saved.`}
                </p>
              </div>
              <div className="button-row">
                <a className="button" href={connectHref}>
                  {activeSession?.connected ? `Reconnect ${providerLabel}` : `Connect ${providerLabel}`}
                </a>
                {profileHref ? (
                  <a className="button secondary" href={profileHref} target="_blank" rel="noreferrer">
                    View profile
                  </a>
                ) : null}
              </div>
            </div>

            <div className="question-panel">
              <div className="field">
                <label htmlFor="question">Question for the round</label>
                <input
                  id="question"
                  value={questionDraft}
                  onChange={(event) => setQuestionDraft(event.target.value)}
                  placeholder="What song feels like your perfect Friday night?"
                />
              </div>
              <button className="button gold primary-action" type="button" onClick={handleStartRound}>
                Start the round
              </button>
            </div>

            {providerMessage ? <p className="helper success">{providerMessage}</p> : null}
            {buildError ? <p className="helper error">{buildError}</p> : null}
          </section>
        ) : null}

        {phase === "turn" ? (
          <section className="screen turn-screen">
            {submissionStatus === "locked" ? (
              <div className="handoff-screen">
                <span className="step-label">Locked in</span>
                <h2>Pass the device.</h2>
                <p>The next person gets a fresh search and the same question.</p>
                <div className="button-row center">
                  <button className="button gold" type="button" onClick={handleNextPerson}>
                    Next person answers
                  </button>
                  <button className="button secondary" type="button" onClick={handleReviewRound}>
                    Host review
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="turn-header">
                  <span className="step-label">
                    {isEditing ? "Editing answer" : `${ordinal(currentTurnNumber)} person answering`}
                  </span>
                  <h2>{question}</h2>
                  <p>Pick the song that best answers this question.</p>
                </div>

                {selectedTrack ? (
                  <SelectedSongCard track={selectedTrack} onClear={() => setSelectedTrack(null)} />
                ) : null}

                {!selectedTrack ? (
                  <>
                    <div className="field">
                      <label htmlFor="search">Search {providerLabel}</label>
                      <input
                        id="search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Song title, artist, or both"
                      />
                    </div>

                    {searchStatus === "loading" ? <p className="helper">Searching {providerLabel}...</p> : null}
                    {searchMessage ? (
                      <p className={`helper ${searchStatus === "error" ? "error" : ""}`}>{searchMessage}</p>
                    ) : null}

                    {searchResults.length ? (
                      <div className="search-results">
                        {searchResults.map((track) => (
                          <SearchResultCard
                            key={`${track.provider}-${track.id}`}
                            track={track}
                            selected={false}
                            onSelect={setSelectedTrack}
                          />
                        ))}
                      </div>
                    ) : null}
                  </>
                ) : null}

                <div className="field">
                  <label htmlFor="name">Name for this answer</label>
                  <input
                    id="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Taylor"
                  />
                </div>

                <div className="sticky-actions">
                  <button
                    className="button gold primary-action"
                    type="button"
                    onClick={handleLockAnswer}
                    disabled={!canSubmitTurn}
                  >
                    {isEditing ? "Save answer" : "Lock answer and pass device"}
                  </button>
                  <button className="button secondary" type="button" onClick={handleReviewRound}>
                    Host review
                  </button>
                </div>

                {buildError ? <p className="helper error">{buildError}</p> : null}
              </>
            )}
          </section>
        ) : null}

        {phase === "review" ? (
          <section className="screen review-screen">
            <div className="screen-copy">
              <span className="step-label">Round review</span>
              <h2>Check the answers before the host builds.</h2>
              <p>Fix names, swap a song, remove an accidental answer, or reorder the final playlist.</p>
            </div>

            <div className="field">
              <label htmlFor="playlist-name">Playlist name</label>
              <input
                id="playlist-name"
                value={playlistName}
                onChange={(event) => setPlaylistName(event.target.value)}
                placeholder={`${question} - Ask The Aux`}
              />
            </div>

            <div className="entry-list">
              {entries.length ? (
                entries.map((entry, index) => {
                  const duplicate = duplicateTrackIds.has(`${entry.track.provider}-${entry.track.id}`);
                  return (
                    <EntrySummary
                      key={entry.id}
                      entry={entry}
                      index={index}
                      editable
                      duplicate={duplicate}
                      onEdit={() => handleEditEntry(entry)}
                      onRemove={() => handleRemoveEntry(entry.id)}
                      onMoveUp={() => handleMoveEntry(entry.id, -1)}
                      onMoveDown={() => handleMoveEntry(entry.id, 1)}
                    />
                  );
                })
              ) : (
                <div className="empty-state">
                  <strong>No answers locked yet</strong>
                  <span>Send the device back into the round for the first song answer.</span>
                </div>
              )}
            </div>

            <div className="host-strip">
              <div>
                <strong>{providerLabel} connection</strong>
                <p>
                  {activeSession?.connected
                    ? `Connected as ${activeSession.profile?.displayName ?? `${providerLabel} user`}.`
                    : `Connect your ${providerLabel} account so we have somewhere to save the final playlist.`}
                </p>
              </div>
              <div className="button-row">
                {!activeSession?.connected ? (
                  <a className="button secondary" href={connectHref}>
                    Connect {providerLabel}
                  </a>
                ) : null}
                <button
                  className="button gold"
                  type="button"
                  onClick={handleBuildPlaylist}
                  disabled={isBuilding || !entries.length}
                >
                  {isBuilding ? "Building playlist..." : "Finish round and build playlist"}
                </button>
              </div>
            </div>

            <div className="button-row">
              <button className="button secondary" type="button" onClick={handleNextPerson}>
                Add another answer
              </button>
            </div>

            {buildError ? <p className="helper error">{buildError}</p> : null}
          </section>
        ) : null}

        {phase === "complete" ? (
          <section className="screen complete-screen">
            <div className="screen-copy center">
              <span className="step-label">Playlist created</span>
              <h2>The round is saved.</h2>
              <p>Open the playlist, download the recap, or start a clean round for the next prompt.</p>
            </div>
            <div className="button-row center">
              {playlistUrl ? (
                <a className="button gold" href={playlistUrl} target="_blank" rel="noreferrer">
                  Open playlist
                </a>
              ) : null}
              <button className="button secondary" type="button" onClick={handleDownloadMarkdown}>
                Download markdown
              </button>
              <button className="button secondary" type="button" onClick={handleStartOver}>
                Start new round
              </button>
            </div>
            <div className="entry-list summary-list">
              {entries.map((entry, index) => (
                <EntrySummary
                  key={entry.id}
                  entry={entry}
                  index={index}
                  editable={false}
                  duplicate={false}
                />
              ))}
            </div>
            {buildError ? <p className="helper error">{buildError}</p> : null}
          </section>
        ) : null}
      </section>
    </main>
  );
}
