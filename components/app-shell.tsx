"use client";

import { useState, useCallback } from "react";
import { BookPicker } from "@/components/book-picker";
import { EpubReader } from "@/components/epub-reader";

export function AppShell() {
  const [bookFile, setBookFile] = useState<File | null>(null);
  const [bookData, setBookData] = useState<ArrayBuffer | null>(null);

  const handleBookSelected = useCallback(
    (file: File, arrayBuffer: ArrayBuffer) => {
      setBookFile(file);
      setBookData(arrayBuffer);
    },
    [],
  );

  const handleCloseBook = useCallback(() => {
    setBookFile(null);
    setBookData(null);
  }, []);

  if (bookData && bookFile) {
    return (
      <EpubReader
        bookData={bookData}
        bookTitle={bookFile.name.replace(/\.epub$/i, "") || "Untitled"}
        onCloseBook={handleCloseBook}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-muted/30 to-background p-4">
      <div className="mb-8 text-center">
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Shiori
        </h1>
        <p className="mt-2 text-muted-foreground">Your local EPUB reader</p>
      </div>
      <BookPicker onBookSelected={handleBookSelected} />
    </div>
  );
}
