import type { ReactNode } from "react";
import SideNav from "./sideNav";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <SideNav>{children}</SideNav>;
}
