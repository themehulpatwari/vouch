import type { Metadata } from "next";

import { AppearanceBar } from "@/components/settings/AppearanceBar";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return (
    <PlaceholderPage title="Settings" subtitle="Your account and notification preferences.">
      <AppearanceBar />
    </PlaceholderPage>
  );
}
