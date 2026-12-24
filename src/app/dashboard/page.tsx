import { Suspense } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { ADMIN_COOKIE_NAME, parseAdminCookieFromHeader } from "@/lib/server/admin-auth";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

async function DashboardGate() {
  await connection();
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const session = token
    ? parseAdminCookieFromHeader(`${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`)
    : null;

  if (!session) {
    redirect("/auth");
  }

  return <AdminDashboard />;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <DashboardGate />
    </Suspense>
  );
}
