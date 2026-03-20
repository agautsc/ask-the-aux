import Image from "next/image";
import { Question } from "@/lib/types";

interface PlaylistItemProps {
  question: Question;
  index: number;
}

export function PlaylistItem({ question, index }: PlaylistItemProps) {
  const { answer } = question;
  const art = answer?.albumArtUrl;

  return (
    <div className="flex items-center gap-3 px-4 py-4 bg-surface rounded-xl">
      {art ? (
        <Image
          src={art}
          alt={answer?.trackName ?? ""}
          width={56}
          height={56}
          className="rounded w-14 h-14 object-cover flex-shrink-0"
        />
      ) : (
        <div className="w-14 h-14 rounded bg-surface-2 flex items-center justify-center flex-shrink-0 text-2xl">
          🎵
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-muted text-xs mb-1 truncate">
          Q{index + 1}: {question.text}
        </p>
        <p className="text-white font-semibold truncate">
          {answer?.trackName ?? "—"}
        </p>
        <p className="text-muted text-sm truncate">
          {answer?.artistName}
          {answer?.guestName ? ` · ${answer.guestName}` : ""}
        </p>
      </div>
    </div>
  );
}
