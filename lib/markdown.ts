import type { PlaylistEntry } from "@/lib/types";

export function buildRoundMarkdown(question: string, entries: PlaylistEntry[]) {
  const lines = [
    "# Ask The Aux Round",
    "",
    `Question: ${question}`,
    "",
    "## Answers",
    "",
    ...entries.map((entry, index) => {
      const artists = entry.track.artistNames.join(", ");

      return `${index + 1}. ${entry.name} - "${entry.track.name}" by ${artists}`;
    }),
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
  ];

  return lines.join("\n");
}

export function slugifyQuestion(question: string) {
  return question
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}
