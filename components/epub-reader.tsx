"use client";

import { useState, useRef } from "react";
import { ReactReader } from "react-reader";
import type { Rendition } from "epubjs";
import type { Book } from "epubjs";
import { BookOpen, Search, Globe } from "lucide-react";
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
  const [selectedText, setSelectedText] = useState<string | null>(null);
  const [selectionDialogOpen, setSelectionDialogOpen] = useState(false);
  const [bookId] = useState(() => crypto.randomUUID());
  const [chatOpen, setChatOpen] = useState(false);

  const isSingleWord =
    selectedText != null && selectedText.trim().split(/\s+/).length === 1;
  const dictionaryWord =
    isSingleWord && selectedText
      ? (selectedText
          .trim()
          .split(/\s+/)[0]
          ?.replace(/[^a-zA-Z'-]/g, "") ?? "")
      : null;
  const bookRef = useRef<Book | null>(null);
  const renditionRef = useRef<Rendition | null>(null);

  const getCurrentChapter = async (): Promise<{
    id: string;
    title: string;
    text: string;
  } | null> => {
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
    if (!items?.length) return null;
    const currentIndex = renditionRef.current?.location?.start?.index ?? 0;
    const section = items[Math.min(currentIndex, items.length - 1)];
    if (!section) return null;
    try {
      await section.load();
      const doc = section.document as Document | undefined;
      const text =
        doc?.body?.innerText?.trim() ??
        doc?.documentElement?.textContent?.trim() ??
        "";
      if (!text) return null;
      if (text.length > MAX_CHAPTER_CHARS) return null;
      const id = section.idref ?? `ch${currentIndex}`;
      const title = section.href ?? `Chapter ${currentIndex + 1}`;
      return { id, title, text };
    } catch {
      return null;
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
                  setSelectedText(text);
                  setSelectionDialogOpen(true);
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
      {selectionDialogOpen && selectedText && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            aria-label="Close selection menu"
            onClick={() => {
              setSelectionDialogOpen(false);
              setSelectedText(null);
            }}
          />
          <div
            className="fixed bottom-8 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-lg border bg-background px-2 py-1.5 shadow-lg"
            role="dialog"
            aria-label="Selection actions"
          >
            {isSingleWord && dictionaryWord && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 px-2"
                title="Search in dictionary"
                onClick={() => {
                  setDefinitionWord(dictionaryWord);
                  setDefinitionOpen(true);
                  setSelectionDialogOpen(false);
                  setSelectedText(null);
                }}
              >
                <BookOpen className="size-4" />
                <span className="text-xs">Dictionary</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 px-2"
              title="Search on Google"
              onClick={() => {
                window.open(
                  `https://www.google.com/search?q=${encodeURIComponent(selectedText)}`,
                  "_blank",
                  "noopener,noreferrer",
                );
                setSelectionDialogOpen(false);
                setSelectedText(null);
              }}
            >
              <Search className="size-4" />
              <span className="text-xs">Google</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 px-2"
              title="Search on Wikipedia"
              onClick={() => {
                window.open(
                  `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(selectedText)}`,
                  "_blank",
                  "noopener,noreferrer",
                );
                setSelectionDialogOpen(false);
                setSelectedText(null);
              }}
            >
              <Globe className="size-4" />
              <span className="text-xs">Wikipedia</span>
            </Button>
          </div>
        </>
      )}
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
        getCurrentChapter={getCurrentChapter}
      />
    </div>
  );
}
