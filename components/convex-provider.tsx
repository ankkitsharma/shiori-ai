"use client";

import {
  ConvexProvider as ConvexProviderBase,
  ConvexReactClient,
} from "convex/react";

const convex =
  typeof process.env.NEXT_PUBLIC_CONVEX_URL === "string"
    ? new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL)
    : null;

export function ConvexProvider({ children }: { children: React.ReactNode }) {
  if (!convex) return <>{children}</>;
  return <ConvexProviderBase client={convex}>{children}</ConvexProviderBase>;
}
