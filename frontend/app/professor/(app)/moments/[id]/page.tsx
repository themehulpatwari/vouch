import type { Metadata } from "next";
import { Suspense } from "react";

import { MomentDetail } from "@/components/domain/MomentDetail";

export const metadata: Metadata = { title: "Moment" };

// The shared sidebar reads the URL (usePathname), which this [id] route only knows at request time
export const instant = false;

// The id is only known per request, so it's read inside Suspense (cacheComponents)
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense>{params.then(({ id }) => <MomentDetail id={id} as="professor" />)}</Suspense>;
}
