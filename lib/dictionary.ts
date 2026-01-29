const DICTIONARY_API = "https://api.dictionaryapi.dev/api/v2/entries/en";

export interface DictionaryPhonetic {
  text?: string;
  audio?: string;
  sourceUrl?: string;
  license?: { name: string; url: string };
}

export interface DictionaryDefinition {
  definition: string;
  example?: string;
  synonyms: string[];
  antonyms: string[];
}

export interface DictionaryMeaning {
  partOfSpeech: string;
  definitions: DictionaryDefinition[];
  synonyms: string[];
  antonyms: string[];
}

export interface DictionaryEntry {
  word: string;
  phonetics: DictionaryPhonetic[];
  meanings: DictionaryMeaning[];
  license?: { name: string; url: string };
  sourceUrls?: string[];
}

export type DictionaryResult = DictionaryEntry[];

export async function fetchDefinition(
  word: string,
): Promise<{ data: DictionaryResult } | { error: string }> {
  const trimmed = word.trim().toLowerCase();
  if (!trimmed) return { error: "No word provided" };

  try {
    const res = await fetch(`${DICTIONARY_API}/${encodeURIComponent(trimmed)}`);
    if (!res.ok) {
      if (res.status === 404) return { error: "Word not found" };
      return { error: `Request failed: ${res.status}` };
    }
    const data: DictionaryResult = await res.json();
    return { data };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Network error";
    return { error: message };
  }
}
