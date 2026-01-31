import { NextResponse } from "next/server";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { retrieveContext } from "@/lib/rag/embed";

const SYSTEM_PROMPT = `You are a helpful assistant that answers questions about a book the user is reading.
Use ONLY the following excerpts from the book to answer. Do not make up information.
If the excerpts do not contain enough information to answer, say so clearly.
Keep answers concise and grounded in the provided text.`;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { bookId, chapterId, message } = body as {
      bookId: string;
      chapterId?: string;
      message: string;
    };

    if (!bookId || !message?.trim()) {
      return NextResponse.json(
        { error: "bookId and message are required" },
        { status: 400 },
      );
    }

    const { text: context, sources } = await retrieveContext(
      bookId,
      message.trim(),
      {
        chapterId: chapterId ?? undefined,
        topK: 8,
      },
    );

    if (!context.trim()) {
      return NextResponse.json({
        answer:
          "No relevant passages were found for this book. Try indexing the book first, or rephrase your question.",
        sources: [],
      });
    }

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

    const response = await llm.invoke([
      new SystemMessage(
        SYSTEM_PROMPT + "\n\n--- Book excerpts ---\n\n" + context,
      ),
      new HumanMessage(message.trim()),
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
