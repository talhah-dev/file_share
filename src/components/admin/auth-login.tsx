"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { Particles } from "@/components/ui/particles";
import { useThemeMode } from "@/lib/hooks/use-theme-mode";
import { EASE_OUT } from "@/lib/ease";

export function AuthLogin() {
  const router = useRouter();
  const theme = useThemeMode();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Invalid credentials");
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none fixed inset-0 z-0">
        <Particles
          particleColors={
            theme === "dark"
              ? ["#FFFFFF", "#A963FE", "#FF9FFC"]
              : ["#141118", "#7C3AED"]
          }
          particleCount={120}
          particleSpread={10}
          speed={0.08}
          particleBaseSize={60}
          glow={0.3}
          twinkle={0.25}
          opacity={0.35}
          moveParticlesOnHover
          hoverEffect="parallax"
          clickBurst={false}
          lightMode={theme !== "dark"}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: EASE_OUT }}
        className="filzo-panel relative z-10 w-full max-w-[380px] rounded-[18px] p-6"
      >
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex size-11 items-center justify-center rounded-[13px] bg-primary/15 text-primary ring-1 ring-inset ring-primary/30">
            <Lock className="size-5" />
          </div>
          <h1 className="text-[22px] font-semibold tracking-[-0.03em] text-foreground">
            Filzo<span className="text-primary">.</span>
          </h1>
          <p className="mt-1 text-[13px] text-on-surface-subtle">Admin access</p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div>
            <label
              htmlFor="admin-email"
              className="mb-1.5 block text-[12px] font-medium text-on-surface-subtle"
            >
              Email
            </label>
            <div className="flex items-center gap-2 rounded-[11px] bg-surface-container px-3 ring-1 ring-inset ring-border focus-within:ring-primary/45">
              <Mail className="size-4 shrink-0 text-on-surface-subtle" />
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="h-10 w-full bg-transparent text-[14px] text-foreground placeholder:text-on-surface-subtle outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-[12px] font-medium text-on-surface-subtle"
            >
              Password
            </label>
            <div className="flex items-center gap-2 rounded-[11px] bg-surface-container px-3 ring-1 ring-inset ring-border focus-within:ring-primary/45">
              <Lock className="size-4 shrink-0 text-on-surface-subtle" />
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-10 w-full bg-transparent text-[14px] text-foreground placeholder:text-on-surface-subtle outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-[10px] bg-destructive/12 px-3 py-2 text-[12.5px] text-destructive">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="filzo-btn-primary mt-1 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[11px] text-[13.5px] font-semibold disabled:opacity-60"
          >
            {submitting && <Loader2 className="size-4 animate-spin" />}
            <span>Sign in</span>
          </button>
        </form>
      </motion.div>
    </div>
  );
}
