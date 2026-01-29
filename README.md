# Shiori

Local EPUB book reader with dictionary lookups and RAG-based Q&A (summaries and questions about the book).

## Getting Started

1. Copy `.env.example` to `.env.local` and fill in:
   - **GOOGLE_API_KEY** – [Google AI Studio](https://aistudio.google.com/apikey) (for Gemini embeddings and chat).
   - **PINECONE_API_KEY** and **PINECONE_INDEX_NAME** – [Pinecone](https://app.pinecone.io/) vector index (dimension **3072** for Gemini `embedding-001`).

2. Run the dev server:

```bash
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
