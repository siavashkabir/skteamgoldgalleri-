import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "پنل مرکزی skteam",
};

export default function MasterAdminLayout({ children }: { children: ReactNode }) {
  return children;
}
