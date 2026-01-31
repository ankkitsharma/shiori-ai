import { NextResponse } from "next/server";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import {
  retrieveContext,
  isChapterIndexed,
  indexBookChapters,
} from "@/lib/rag/embed";

const RAG_SYSTEM_PROMPT = `You are a helpful assistant that answers questions about a book the user is reading.
Use ONLY the following excerpts from the book to answer. Do not make up information.
If the excerpts do not contain enough information to answer, say so clearly.
Keep answers concise and grounded in the provided text.`;

const SUMMARY_SYSTEM_PROMPT = `You are a helpful assistant that summarizes book chapters.
Use ONLY the chapter text provided below. Give a clear, concise summary.
Do not make up information that is not in the text.`;

function isSummaryIntent(message: string): boolean {
  const lower = message.trim().toLowerCase();
  return (
    lower.includes("summar") ||
    lower.includes("summary") ||
    (lower.includes("summarise") && lower.length < 100)
  );
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { bookId, bookTitle, message, chapterId, chapterTitle, chapterText } =
      body as {
        bookId: string;
        bookTitle?: string;
        message: string;
        chapterId?: string;
        chapterTitle?: string;
        chapterText?: string;
      };

    if (!bookId || !message?.trim()) {
      return NextResponse.json(
        { error: "bookId and message are required" },
        { status: 400 },
      );
    }

    const trimmedMessage = message.trim();
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GOOGLE_API_KEY is not set" },
        { status: 500 },
      );
    }

    const llm = new ChatGoogleGenerativeAI({
      model: "gemini-2.5-flash-lite",
      apiKey,
      temperature: 0.2,
    });

    // Summary: send full chapter to Gemini, no indexing
    if (chapterText?.trim() && isSummaryIntent(trimmedMessage)) {
      const response = await llm.invoke([
        new SystemMessage(
          SUMMARY_SYSTEM_PROMPT +
            "\n\n--- Chapter" +
            (chapterTitle ? `: ${chapterTitle}` : "") +
            " ---\n\n" +
            chapterText.trim(),
        ),
        new HumanMessage(trimmedMessage),
      ]);
      const answer =
        typeof response.content === "string"
          ? response.content
          : String(response.content ?? "");
      return NextResponse.json({
        answer: answer.trim(),
        sources: chapterId
          ? [{ chapterId, chapterTitle: chapterTitle ?? "" }]
          : [],
      });
    }

    // Q&A: use index (index chapter only if not already indexed)
    if (chapterText?.trim() && chapterId) {
      const indexed = await isChapterIndexed(bookId, chapterId);
      if (!indexed) {
        await indexBookChapters(bookId, bookTitle ?? "Untitled", [
          {
            id: chapterId,
            title: chapterTitle ?? chapterId,
            text: chapterText.trim(),
          },
        ]);
      }

      console.log("Indexed chapter", chapterId);
    }

    const { text: context, sources } = await retrieveContext(
      bookId,
      trimmedMessage,
      {
        chapterId: chapterId ?? undefined,
        topK: 8,
      },
    );

    if (!context.trim()) {
      return NextResponse.json({
        answer:
          "No relevant passages found. Make sure you're viewing a chapter and ask a question about it, or rephrase your question.",
        sources: [],
      });
    }

    const response = await llm.invoke([
      new SystemMessage(
        RAG_SYSTEM_PROMPT + "\n\n--- Book excerpts ---\n\n" + context,
      ),
      new HumanMessage(trimmedMessage),
    ]);

    const answer =
      typeof response.content === "string"
        ? response.content
        : String(response.content ?? "");

    return NextResponse.json({
      answer: answer.trim(),
      sources: sources.map((s) => ({
        chapterId: s.chapterId,
        chapterTitle: s.chapterTitle,
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Chat failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
