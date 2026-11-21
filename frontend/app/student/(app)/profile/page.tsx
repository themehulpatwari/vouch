import type { Metadata } from "next";
import { StudentProfileScreen } from "@/components/domain/StudentProfileScreen";

export const metadata: Metadata = { title: "My Profile" };
export default function Page() { return <StudentProfileScreen />; }
