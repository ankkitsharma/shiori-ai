"use client";

import { useState, useRef } from "react";
import { ReactReader } from "react-reader";
import type { Rendition } from "epubjs";
import type { Book } from "epubjs";
import { Button } from "@/components/ui/button";
import { DefinitionSheet } from "@/components/definition-sheet";
import { BookChatSheet } from "@/components/book-chat-sheet";

/** ~3000 chars per page × 200 pages */
const MAX_CHAPTER_CHARS = 600_000;

interface EpubReaderProps {
  bookData: ArrayBuffer;
  bookTitle: string;
  onCloseBook: () => void;
}

export function EpubReader({
  bookData,
  bookTitle,
  onCloseBook,
}: EpubReaderProps) {
  const [location, setLocation] = useState<string | number>(0);
  const [definitionWord, setDefinitionWord] = useState<string | null>(null);
  const [definitionOpen, setDefinitionOpen] = useState(false);
  const [bookId, setBookId] = useState<string | null>(null);
  const [indexedChapterId, setIndexedChapterId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [indexError, setIndexError] = useState<string | null>(null);
  const bookRef = useRef<Book | null>(null);
  const renditionRef = useRef<Rendition | null>(null);

  const handleIndexBook = async () => {
    const book = bookRef.current;
    const spine = book?.spine as
      | {
          spineItems?: {
            load(): Promise<unknown>;
            document?: Document;
            idref?: string;
            href?: string;
          }[];
        }
      | undefined;
    const items = spine?.spineItems;
    if (!items?.length) {
      setIndexError("Book not ready. Wait for it to load, then try again.");
      return;
    }
    const currentIndex = renditionRef.current?.location?.start?.index ?? 0;
    const section = items[Math.min(currentIndex, items.length - 1)];
    if (!section) {
      setIndexError("Could not determine current chapter.");
      return;
    }
    setIndexing(true);
    setIndexError(null);
    try {
      await section.load();
      const doc = section.document as Document | undefined;
      const text =
        doc?.body?.innerText?.trim() ??
        doc?.documentElement?.textContent?.trim() ??
        "";
      if (!text) {
        setIndexError("This chapter has no text to index.");
        return;
      }
      if (text.length > MAX_CHAPTER_CHARS) {
        setIndexError(
          "This chapter is too long to index (over 200 pages). Try a different chapter.",
        );
        return;
      }
      const chapterId = section.idref ?? `ch${currentIndex}`;
      const chapterTitle = section.href ?? `Chapter ${currentIndex + 1}`;
      const chapters = [{ id: chapterId, title: chapterTitle, text }];
      const id = bookId ?? crypto.randomUUID();
      const res = await fetch("/api/book/embed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookId: id,
          bookTitle,
          chapters,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Indexing failed");
      setBookId(id);
      setIndexedChapterId(chapterId);
      setChatOpen(true);
    } catch (err) {
      setIndexError(err instanceof Error ? err.message : "Indexing failed");
    } finally {
      setIndexing(false);
    }
  };

  return (
    <div className="flex h-screen flex-col bg-background">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3">
        <h1
          className="truncate font-serif text-lg font-medium"
          title={bookTitle}
        >
          {bookTitle}
        </h1>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleIndexBook}
            disabled={indexing}
            title="Index current chapter for summaries and Q&A"
          >
            {indexing ? "Indexing…" : "Index for Q&A"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setChatOpen(true)}
            title="Ask about this book"
          >
            Ask
          </Button>
          <Button variant="outline" size="sm" onClick={onCloseBook}>
            Change book
          </Button>
        </div>
      </header>
      {indexError && (
        <p className="bg-destructive/10 px-4 py-2 text-sm text-destructive">
          {indexError}
        </p>
      )}
      <div className="relative min-h-0 flex-1">
        <div className="h-full min-h-[calc(100vh-theme(spacing.14))]">
          <ReactReader
            url={bookData}
            title={bookTitle}
            location={location}
            locationChanged={(loc) => setLocation(loc)}
            getRendition={(rendition) => {
              renditionRef.current = rendition;
              bookRef.current = rendition.book as Book;
              const handleSelected = (
                cfiRange: string,
                contents: { window?: { getSelection?: () => Selection } },
              ) => {
                try {
                  const range = rendition.getRange(cfiRange);
                  const text = range?.toString?.()?.trim?.() ?? "";
                  if (!text) return;
                  const word =
                    text.split(/\s+/)[0]?.replace(/[^a-zA-Z'-]/g, "") ?? "";
                  if (word) {
                    setDefinitionWord(word);
                    setDefinitionOpen(true);
                  }
                  contents.window?.getSelection?.()?.removeAllRanges?.();
                } catch {
                  // ignore
                }
              };
              rendition.on("selected", handleSelected);
            }}
            epubOptions={{
              allowPopups: false,
            }}
          />
        </div>
      </div>
      <DefinitionSheet
        word={definitionWord}
        open={definitionOpen}
        onOpenChange={setDefinitionOpen}
      />
      <BookChatSheet
        open={chatOpen}
        onOpenChange={setChatOpen}
        bookId={bookId}
        bookTitle={bookTitle}
        chapterId={indexedChapterId}
      />
    </div>
  );
}
