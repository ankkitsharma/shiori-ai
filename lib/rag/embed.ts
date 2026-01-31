import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { Pinecone } from "@pinecone-database/pinecone";

const EMBEDDING_MODEL = "gemini-embedding-001";
const CHUNK_SIZE = 800;
const CHUNK_OVERLAP = 100;
const TOP_K = 8;
/** ~3000 chars per page × 200 pages — chapters over this are rejected */
const MAX_CHAPTER_CHARS = 600_000;

export interface ChapterInput {
  id: string;
  title: string;
  text: string;
}

function getEmbeddings() {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) throw new Error("GOOGLE_API_KEY is not set");
  return new GoogleGenerativeAIEmbeddings({
    modelName: EMBEDDING_MODEL,
    apiKey,
  });
}

function getPineconeIndex() {
  const apiKey = process.env.PINECONE_API_KEY;
  const indexName = process.env.PINECONE_INDEX_NAME;
  if (!apiKey || !indexName)
    throw new Error("PINECONE_API_KEY or PINECONE_INDEX_NAME is not set");
  const pc = new Pinecone({ apiKey });
  return pc.index(indexName);
}

export async function indexBookChapters(
  bookId: string,
  bookTitle: string,
  chapters: ChapterInput[],
): Promise<{ chunkCount: number }> {
  for (const ch of chapters) {
    if (ch.text?.length > MAX_CHAPTER_CHARS) {
      throw new Error(
        "This chapter is too long to index (over 200 pages). Try a different chapter.",
      );
    }
  }
  const embeddings = getEmbeddings();
  const index = getPineconeIndex();
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: CHUNK_SIZE,
    chunkOverlap: CHUNK_OVERLAP,
  });

  const ns = index.namespace(bookId);
  const records: {
    id: string;
    values: number[];
    metadata: Record<string, string>;
  }[] = [];

  for (const chapter of chapters) {
    if (!chapter.text?.trim()) continue;
    const chunks = await splitter.splitText(chapter.text);
    for (let i = 0; i < chunks.length; i++) {
      const vector = await embeddings.embedQuery(chunks[i]);
      if (!vector?.length) {
        throw new Error(
          `Embedding API returned empty vector for chunk ${chapter.id}#${i}. Check GOOGLE_API_KEY and that the embedding model is available.`,
        );
      }
      records.push({
        id: `${chapter.id}#${i}`,
        values: vector,
        metadata: {
          bookId,
          bookTitle,
          chapterId: chapter.id,
          chapterTitle: chapter.title,
          text: chunks[i],
        },
      });
    }
  }

  if (records.length === 0) return { chunkCount: 0 };

  const batchSize = 100;
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    const valid = batch.filter((r) => r.values.length > 0);
    if (valid.length !== batch.length) {
      throw new Error(
        `Some vectors were empty (${batch.length - valid.length}). Cannot upsert to Pinecone.`,
      );
    }
    await ns.upsert(
      batch.map((r) => ({
        id: r.id,
        values: r.values,
        metadata: r.metadata,
      })),
    );
  }

  return { chunkCount: records.length };
}

export async function retrieveContext(
  bookId: string,
  query: string,
  options?: { chapterId?: string; topK?: number },
): Promise<{
  text: string;
  sources: { chapterId: string; chapterTitle: string }[];
}> {
  const embeddings = getEmbeddings();
  const index = getPineconeIndex();
  const ns = index.namespace(bookId);
  const topK = options?.topK ?? TOP_K;

  const queryVector = await embeddings.embedQuery(query);
  if (!queryVector?.length) {
    throw new Error(
      "Embedding API returned empty vector for query. Check GOOGLE_API_KEY.",
    );
  }
  const filter = options?.chapterId
    ? { chapterId: { $eq: options.chapterId } }
    : undefined;

  const result = await ns.query({
    vector: queryVector,
    topK,
    includeMetadata: true,
    ...(filter && { filter }),
  });

  const matches = result.matches ?? [];
  const texts: string[] = [];
  const seen = new Set<string>();
  const sources: { chapterId: string; chapterTitle: string }[] = [];

  for (const m of matches) {
    const meta = m.metadata as
      | { text?: string; chapterId?: string; chapterTitle?: string }
      | undefined;
    if (meta?.text) {
      texts.push(meta.text);
      const key = `${meta.chapterId ?? ""}#${meta.chapterTitle ?? ""}`;
      if (!seen.has(key)) {
        seen.add(key);
        sources.push({
          chapterId: meta.chapterId ?? "",
          chapterTitle: meta.chapterTitle ?? "",
        });
      }
    }
  }

  return {
    text: texts.join("\n\n"),
    sources,
  };
}

/** Returns true if the given chapter is already indexed for this book. */
export async function isChapterIndexed(
  bookId: string,
  chapterId: string,
): Promise<boolean> {
  const embeddings = getEmbeddings();
  const index = getPineconeIndex();
  const ns = index.namespace(bookId);
  const queryVector = await embeddings.embedQuery("chapter");
  if (!queryVector?.length) return false;
  const result = await ns.query({
    vector: queryVector,
    topK: 1,
    includeMetadata: false,
    filter: { chapterId: { $eq: chapterId } },
  });
  return (result.matches?.length ?? 0) > 0;
}
