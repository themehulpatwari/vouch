import type { Metadata } from "next";
import { SettingsPage } from "@/components/settings/SettingsPage";

export const instant = false;
export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <SettingsPage role="professor" />;
}
