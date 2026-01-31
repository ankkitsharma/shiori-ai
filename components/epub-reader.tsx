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

/** Normalize href for TOC matching: strip fragment and decode */
function normalizeHref(href: string): string {
  const withoutFragment = href.split("#")[0].trim();
  try {
    return decodeURI(withoutFragment);
  } catch {
    return withoutFragment;
  }
}

type TocItem = {
  href?: string;
  label?: string;
  subitems?: TocItem[];
};

/** Flatten TOC into href → label map (first occurrence wins). */
function buildTocHrefToLabel(toc: TocItem[] | undefined): Map<string, string> {
  const map = new Map<string, string>();
  if (!toc?.length) return map;
  function walk(items: TocItem[]) {
    for (const item of items) {
      if (
        item.href != null &&
        item.href !== "" &&
        item.label != null &&
        item.label.trim() !== ""
      ) {
        const key = normalizeHref(item.href);
        if (!map.has(key)) map.set(key, item.label.trim());
      }
      if (Array.isArray(item.subitems) && item.subitems.length > 0) {
        walk(item.subitems);
      }
    }
  }
  walk(toc);
  return map;
}

/** Get first heading text from document (h1 then h2). */
function getFirstHeadingText(doc: Document | undefined): string | null {
  if (!doc) return null;
  const h1 = doc.querySelector("h1, [role='heading'][aria-level='1']");
  if (h1?.textContent?.trim()) return h1.textContent.trim();
  const h2 = doc.querySelector("h2, [role='heading'][aria-level='2']");
  if (h2?.textContent?.trim()) return h2.textContent.trim();
  return null;
}

export interface GetCurrentChapterResult {
  chapter: { id: string; title: string; text: string } | null;
  reason?: string;
}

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

  const getCurrentChapter = async (): Promise<GetCurrentChapterResult> => {
    const book = bookRef.current;
    if (!book) {
      return {
        chapter: null,
        reason: "Book not ready yet. Wait for the reader to load.",
      };
    }
    try {
      await book.opened;
    } catch {
      return { chapter: null, reason: "Book failed to open." };
    }
    const spine = book.spine as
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
      return {
        chapter: null,
        reason: "This book has no chapters (empty spine).",
      };
    }
    const loc = renditionRef.current?.location?.start;
    const currentIndex = loc?.index ?? 0;
    const section = items[Math.min(currentIndex, items.length - 1)];
    if (!section) {
      return { chapter: null, reason: "Could not find current section." };
    }
    try {
      await section.load();
    } catch {
      return { chapter: null, reason: "Could not load this section." };
    }
    const doc = section.document as Document | undefined;
    const text =
      doc?.body?.innerText?.trim() ??
      doc?.documentElement?.textContent?.trim() ??
      "";
    if (!text) {
      return {
        chapter: null,
        reason: "This section has no text (e.g. cover or images).",
      };
    }
    if (text.length > MAX_CHAPTER_CHARS) {
      return {
        chapter: null,
        reason: "This section is too long to index. Try a shorter chapter.",
      };
    }
    const id = section.idref ?? `ch${currentIndex}`;
    const sectionHref = section.href ?? "";
    const tocHrefToLabel = buildTocHrefToLabel(
      (book as { navigation?: { toc?: TocItem[] } }).navigation?.toc,
    );
    const normalizedHref = normalizeHref(sectionHref);
    const basename = sectionHref
      ? sectionHref.replace(/^.*\//, "").split("#")[0]
      : "";
    const tocLabel =
      tocHrefToLabel.get(normalizedHref) ??
      (basename
        ? (tocHrefToLabel.get(basename) ??
          tocHrefToLabel.get(decodeURIComponent(basename)))
        : undefined);
    const headingTitle = getFirstHeadingText(doc);
    const title =
      tocLabel ??
      headingTitle ??
      (basename || sectionHref || `Chapter ${currentIndex + 1}`);
    return { chapter: { id, title, text } };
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
