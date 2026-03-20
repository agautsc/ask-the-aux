"use client";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function SearchBar({ value, onChange, placeholder }: SearchBarProps) {
  return (
    <div className="relative">
      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted text-lg pointer-events-none">
        🔍
      </span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? "Search for a song..."}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className="w-full bg-surface border border-white/10 rounded-xl pl-11 pr-10 py-3 text-white placeholder-muted text-base focus:outline-none focus:border-accent"
      />
      {value && (
        <button
          onClick={() => onChange("")}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted active:text-white p-1"
          aria-label="Clear search"
        >
          ✕
        </button>
      )}
    </div>
  );
}
