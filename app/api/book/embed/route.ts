import { NextResponse } from "next/server";
import { indexBookChapters } from "@/lib/rag/embed";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { bookId, bookTitle, chapters } = body as {
      bookId: string;
      bookTitle: string;
      chapters: { id: string; title: string; text: string }[];
    };

    if (!bookId || !Array.isArray(chapters)) {
      return NextResponse.json(
        { error: "bookId and chapters (array) are required" },
        { status: 400 },
      );
    }

    const result = await indexBookChapters(
      bookId,
      bookTitle ?? "Untitled",
      chapters,
    );
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Indexing failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
