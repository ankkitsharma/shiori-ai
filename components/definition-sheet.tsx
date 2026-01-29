"use client";

import { useEffect, useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { fetchDefinition, type DictionaryEntry } from "@/lib/dictionary";

interface DefinitionSheetProps {
  word: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DefinitionSheet({
  word,
  open,
  onOpenChange,
}: DefinitionSheetProps) {
  const [result, setResult] = useState<
    { data: DictionaryEntry[] } | { error: string } | null
  >(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!word?.trim() || !open) {
      setResult(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setResult(null);
    fetchDefinition(word)
      .then((res) => {
        if (!cancelled) {
          setResult(res);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [word, open]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="font-serif">
            {word ? `“${word}”` : "Definition"}
          </SheetTitle>
        </SheetHeader>
        <div className="mt-4 space-y-6 pr-6">
          {loading && (
            <p className="text-muted-foreground text-sm">Looking up…</p>
          )}
          {!loading && result && "error" in result && (
            <p className="text-muted-foreground text-sm">{result.error}</p>
          )}
          {!loading && result && "data" in result && result.data.length > 0 && (
            <DefinitionContent entry={result.data[0]} />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DefinitionContent({ entry }: { entry: DictionaryEntry }) {
  const audioUrl = entry.phonetics?.find((p) => p.audio)?.audio;
  const phoneticText = entry.phonetics?.find((p) => p.text)?.text;

  const playAudio = () => {
    if (!audioUrl) return;
    const audio = new Audio(audioUrl);
    audio.play().catch(() => {});
  };

  return (
    <div className="space-y-6 font-serif">
      <div className="flex flex-wrap items-center gap-2">
        {phoneticText && (
          <span className="text-muted-foreground text-sm">{phoneticText}</span>
        )}
        {audioUrl && (
          <button
            type="button"
            onClick={playAudio}
            className="rounded-md border px-2 py-1 text-xs hover:bg-muted"
            aria-label="Play pronunciation"
          >
            Play
          </button>
        )}
      </div>
      {entry.meanings.map((meaning, i) => (
        <div key={i} className="space-y-2">
          <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            {meaning.partOfSpeech}
          </p>
          <ul className="list-disc space-y-1 pl-4 text-sm">
            {meaning.definitions.slice(0, 5).map((def, j) => (
              <li key={j}>
                <span>{def.definition}</span>
                {def.example && (
                  <p className="mt-1 italic text-muted-foreground">
                    “{def.example}”
                  </p>
                )}
              </li>
            ))}
          </ul>
          {meaning.synonyms.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Synonyms: {meaning.synonyms.slice(0, 6).join(", ")}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
