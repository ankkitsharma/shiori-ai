"use client";

import { useState } from "react";
import { ReactReader } from "react-reader";
import type { Rendition } from "epubjs";
import { Button } from "@/components/ui/button";
import { DefinitionSheet } from "@/components/definition-sheet";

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

  return (
    <div className="flex h-screen flex-col bg-background">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b px-4 py-3">
        <h1
          className="truncate font-serif text-lg font-medium"
          title={bookTitle}
        >
          {bookTitle}
        </h1>
        <Button variant="outline" size="sm" onClick={onCloseBook}>
          Change book
        </Button>
      </header>
      <div className="relative min-h-0 flex-1">
        <div className="h-full min-h-[calc(100vh-theme(spacing.14))]">
          <ReactReader
            url={bookData}
            title={bookTitle}
            location={location}
            locationChanged={(loc) => setLocation(loc)}
            getRendition={(rendition) => {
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
    </div>
  );
}
