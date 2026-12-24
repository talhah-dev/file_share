import { Suspense } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AuthLogin } from "@/components/admin/auth-login";
import { ADMIN_COOKIE_NAME, parseAdminCookieFromHeader } from "@/lib/server/admin-auth";

export const metadata: Metadata = {
  title: "Auth",
  robots: { index: false, follow: false },
};

async function AuthGate() {
  await connection();
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const session = token
    ? parseAdminCookieFromHeader(`${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`)
    : null;

  if (session) {
    redirect("/dashboard");
  }

  return <AuthLogin />;
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <AuthGate />
    </Suspense>
  );
}
