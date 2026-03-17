import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import SideNav from "./sideNav";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const userId = "dummy_user";

  if (!userId) {
    redirect("/login");
  }

  const role = "admin";

  if (role !== "admin") {
    redirect("/login");
  }

  return <SideNav>{children}</SideNav>;
}
