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
  bookId: string | null;
  bookTitle: string;
  chapterId?: string | null;
}

export function BookChatSheet({
  open,
  onOpenChange,
  bookId,
  bookTitle,
  chapterId,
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
    if (!text || !bookId || loading) return;

    setInput("");
    setError(null);
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookId,
          message: text,
          ...(chapterId && { chapterId }),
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
        {!bookId ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Index the book first using &quot;Index for Q&amp;A&quot; in the
            header.
          </p>
        ) : (
          <>
            <div className="mt-4 flex-1 overflow-y-auto space-y-4 min-h-0">
              {messages.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Ask for a summary, or ask any question about the book. Answers
                  are based on the indexed text.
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
                placeholder="Ask a question..."
                className="flex-1 rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                disabled={loading || !bookId}
              />
              <Button type="submit" size="sm" disabled={loading || !bookId}>
                {loading ? "..." : "Send"}
              </Button>
            </form>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
