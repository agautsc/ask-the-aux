import { NextRequest } from "next/server";
import { buildRoundMarkdown, slugifyQuestion } from "@/lib/markdown";
import type { PlaylistEntry } from "@/lib/types";

type ExportMarkdownPayload = {
  question: string;
  entries: PlaylistEntry[];
};

export async function POST(request: NextRequest) {
  const body = (await request.json()) as ExportMarkdownPayload;
  const question = body.question?.trim();
  const entries = body.entries ?? [];

  if (!question) {
    return new Response("Question is required.", { status: 400 });
  }

  const markdown = buildRoundMarkdown(question, entries);
  const slug = slugifyQuestion(question) || "ask-the-aux-round";

  return new Response(markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}.md"`,
    },
  });
}
