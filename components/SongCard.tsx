import Image from "next/image";
import { SpotifyTrack } from "@/lib/types";

interface SongCardProps {
  track: SpotifyTrack;
  onClick: (track: SpotifyTrack) => void;
}

export function SongCard({ track, onClick }: SongCardProps) {
  const artist = track.artists.map((a) => a.name).join(", ");
  const art = track.album.images[track.album.images.length - 1]?.url;

  return (
    <button
      onClick={() => onClick(track)}
      className="w-full flex items-center gap-3 px-4 py-3 min-h-[56px] bg-surface active:bg-surface-2 rounded-xl transition-colors text-left"
    >
      {art ? (
        <Image
          src={art}
          alt={track.album.name}
          width={48}
          height={48}
          className="rounded w-12 h-12 object-cover flex-shrink-0"
        />
      ) : (
        <div className="w-12 h-12 rounded bg-surface-2 flex items-center justify-center flex-shrink-0 text-xl">
          🎵
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-white font-medium truncate">{track.name}</p>
        <p className="text-muted text-sm truncate">{artist}</p>
      </div>
    </button>
  );
}
