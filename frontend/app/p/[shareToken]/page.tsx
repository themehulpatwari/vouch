import type { Metadata } from "next";
import { Suspense } from "react";

import { PublicProfileScreen } from "@/components/domain/PublicProfileScreen";

// Anyone with the link can open it, but it shouldn't show up in search results
export const metadata: Metadata = { title: "Student Profile", robots: { index: false, follow: false } };

// The token is only known per request, so it's read inside Suspense (cacheComponents)
export default function Page({ params }: { params: Promise<{ shareToken: string }> }) {
  return <Suspense>{params.then(({ shareToken }) => <PublicProfileScreen shareToken={shareToken} />)}</Suspense>;
}
