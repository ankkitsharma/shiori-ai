"use client";

import { useState, useRef, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface BookChatSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookId: string;
  bookTitle: string;
  getCurrentChapter: () => Promise<{
    chapter: { id: string; title: string; text: string } | null;
    reason?: string;
  }>;
}

export function BookChatSheet({
  open,
  onOpenChange,
  bookId,
  bookTitle,
  getCurrentChapter,
}: BookChatSheetProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    setInput("");
    setError(null);
    setLoading(true);

    try {
      const { chapter, reason } = await getCurrentChapter();
      if (!chapter) {
        setError(
          reason ??
            "Go to a chapter in the book first, then ask your question.",
        );
        setLoading(false);
        return;
      }
      setMessages((prev) => [...prev, { role: "user", content: text }]);
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookId,
          bookTitle,
          message: text,
          chapterId: chapter.id,
          chapterTitle: chapter.title,
          chapterText: chapter.text,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? "Request failed");
      }

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.answer ?? "" },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Error: ${msg}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col sm:max-w-md"
        showCloseButton
      >
        <SheetHeader>
          <SheetTitle className="font-serif">Ask about this book</SheetTitle>
        </SheetHeader>
        <p className="mt-1 text-sm text-muted-foreground">{bookTitle}</p>
        <div className="mt-4 flex-1 overflow-y-auto space-y-4 min-h-0">
          {messages.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Ask for a summary of this chapter, or ask any question about the
              book. Summaries use the full chapter; questions use the index.
              Make sure you&apos;re on a chapter in the book before asking.
            </p>
          )}
          {messages.map((m, i) => (
            <div
              key={i}
              className={
                m.role === "user"
                  ? "ml-4 rounded-lg bg-muted px-3 py-2 text-sm"
                  : "mr-4 rounded-lg border px-3 py-2 text-sm"
              }
            >
              {m.content}
            </div>
          ))}
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div ref={bottomRef} />
        </div>
        <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question or ask for a summary..."
            className="flex-1 rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            disabled={loading}
          />
          <Button type="submit" size="sm" disabled={loading}>
            {loading ? "..." : "Send"}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
