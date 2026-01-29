"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface BookPickerProps {
  onBookSelected: (file: File, arrayBuffer: ArrayBuffer) => void;
}

export function BookPicker({ onBookSelected }: BookPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".epub")) {
      return;
    }
    try {
      const arrayBuffer = await file.arrayBuffer();
      onBookSelected(file, arrayBuffer);
    } finally {
      e.target.value = "";
    }
  };

  return (
    <Card className="w-full max-w-md border-2 border-dashed border-muted-foreground/25 bg-card/50 shadow-lg">
      <CardHeader className="text-center">
        <CardTitle className="text-2xl font-serif tracking-tight">
          Choose a book
        </CardTitle>
        <CardDescription className="text-base">
          Select an EPUB file from your computer to start reading
        </CardDescription>
      </CardHeader>
      <CardContent className="flex justify-center pb-8">
        <input
          ref={inputRef}
          type="file"
          accept=".epub"
          onChange={handleChange}
          className="hidden"
          aria-label="Choose EPUB file"
        />
        <Button
          size="lg"
          onClick={() => inputRef.current?.click()}
          className="font-medium"
        >
          Choose a book from your computer
        </Button>
      </CardContent>
    </Card>
  );
}
