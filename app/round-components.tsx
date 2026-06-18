"use client";

import type { MediaProvider, PlaylistEntry, SongChoice } from "@/lib/types";

export function ordinal(value: number) {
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

export function ProviderCard({
  provider,
  currentProvider,
  title,
  badge,
  description,
  connected,
  disabled,
  onChoose,
}: {
  provider: MediaProvider;
  currentProvider: MediaProvider;
  title: string;
  badge?: string;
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
        <span className="provider-title">
          <strong>{title}</strong>
          {badge ? <small className="provider-badge">{badge}</small> : null}
        </span>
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

export function SelectedSongCard({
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

export function SearchResultCard({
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
      <div className="search-actions">
        <a className="button secondary compact" href={track.externalUrl} target="_blank" rel="noreferrer">
          Preview
        </a>
        <button
          className={`button compact ${selected ? "secondary" : ""}`}
          type="button"
          onClick={() => onSelect(track)}
        >
          {selected ? "Selected" : "Choose"}
        </button>
      </div>
    </div>
  );
}

export function EntrySummary({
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
