"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ActionButton, ErrorState, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import { useTenantContextStore } from "@/stores/tenant-context";

interface RegisterResponse {
  user: { user_id: string; email: string };
  tenant_id: string;
  tokens: { access_token: string };
}

interface LoginTokens {
  access_token: string;
}

export function TenantAuthPanel() {
  const router = useRouter();
  const setSession = useTenantContextStore((s) => s.setSession);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tenantIdInput, setTenantIdInput] = useState("");
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessSlug, setBusinessSlug] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "register") {
        const res = await tenantRequest<RegisterResponse>("/auth/register", {
          method: "POST",
          body: JSON.stringify({
            email: email.trim(),
            password,
            full_name: fullName.trim(),
            business_name: businessName.trim(),
            business_slug: businessSlug.trim().toLowerCase(),
            privacy_consent_accepted: consent,
          }),
        });
        setSession({
          accessToken: res.data.tokens.access_token,
          userEmail: res.data.user.email,
          tenantId: res.data.tenant_id,
        });
      } else {
        const res = await tenantRequest<LoginTokens>("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: email.trim(), password }),
        });
        setSession({
          accessToken: res.data.access_token,
          userEmail: email.trim(),
          tenantId: tenantIdInput.trim(),
        });
      }
      router.push("/outlets");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Autentikasi gagal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg py-6">
      <SurfaceCard className="space-y-4">
        <header className="space-y-1">
          <StatusBadge label="Tenant Backoffice" tone="success" />
          <h1 className="text-2xl font-bold">
            {mode === "login" ? "Masuk ke Craftelist" : "Daftar Bakery Baru"}
          </h1>
        </header>
        <div className="flex gap-2">
          <ActionButton type="button" onClick={() => setMode("login")}>
            Masuk
          </ActionButton>
          <ActionButton type="button" onClick={() => setMode("register")}>
            Daftar Bakery Baru
          </ActionButton>
        </div>
        {error ? <ErrorState message={error} onRetry={() => setError(null)} /> : null}
        <form onSubmit={onSubmit} className="space-y-3 text-sm">
          {mode === "register" ? (
            <>
              <input required placeholder="Nama Lengkap" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2" />
              <input required placeholder="Nama Usaha Bakery" value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2" />
              <input required placeholder="Slug Toko (contoh: oven-ibu)" value={businessSlug} onChange={(e) => setBusinessSlug(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2" />
            </>
          ) : null}
          <input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2" />
          <input required type="password" placeholder="Kata Sandi" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2" />
          {mode === "login" ? (
            <input required placeholder="Tenant ID (UUID)" value={tenantIdInput} onChange={(e) => setTenantIdInput(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] px-3 py-2 font-mono text-xs" />
          ) : (
            <label className="flex items-start gap-2 text-xs text-[var(--text-muted)]">
              <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>Saya menyetujui Kebijakan Privasi &amp; pemrosesan data sesuai UU PDP.</span>
            </label>
          )}
          <ActionButton type="submit" disabled={busy} className="w-full">
            {busy ? "Memproses..." : mode === "login" ? "Masuk" : "Daftar Sekarang"}
          </ActionButton>
        </form>
      </SurfaceCard>
    </div>
  );
}
