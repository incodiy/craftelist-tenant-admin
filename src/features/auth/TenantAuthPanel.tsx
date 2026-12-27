"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ActionButton, ErrorState, StatusBadge, SurfaceCard } from "@craftelist/ui/primitives";
import { tenantRequest } from "@/lib/api-client";
import {
  loginAndResolveTenant,
  type UserTenantMembership,
} from "@/lib/auth-flow";
import { useTenantContextStore } from "@/stores/tenant-context";

interface RegisterResponse {
  user: { user_id: string; email: string };
  tenant_id: string;
  tokens: { access_token: string; refresh_token?: string };
}

interface PendingTenantChoice {
  accessToken: string;
  refreshToken?: string;
  userEmail: string;
  memberships: UserTenantMembership[];
}

export function TenantAuthPanel() {
  const router = useRouter();
  const setSession = useTenantContextStore((s) => s.setSession);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessSlug, setBusinessSlug] = useState("");
  const [consent, setConsent] = useState(false);
  const [pendingChoice, setPendingChoice] = useState<PendingTenantChoice | null>(null);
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
          refreshToken: res.data.tokens.refresh_token ?? null,
          userEmail: res.data.user.email,
          tenantId: res.data.tenant_id,
        });
        router.push("/outlets");
        return;
      }

      const resolved = await loginAndResolveTenant(email, password);
      if (resolved.kind === "single") {
        setSession({
          accessToken: resolved.accessToken,
          refreshToken: resolved.refreshToken ?? null,
          userEmail: resolved.userEmail,
          tenantId: resolved.tenantId,
        });
        router.push("/outlets");
      } else if (resolved.kind === "multiple") {
        setPendingChoice({
          accessToken: resolved.accessToken,
          refreshToken: resolved.refreshToken,
          userEmail: resolved.userEmail,
          memberships: resolved.memberships,
        });
      } else {
        setError(resolved.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Autentikasi gagal.");
    } finally {
      setBusy(false);
    }
  }

  function handleSelectTenant(tenantId: string) {
    if (!pendingChoice) return;
    setSession({
      accessToken: pendingChoice.accessToken,
      refreshToken: pendingChoice.refreshToken ?? null,
      userEmail: pendingChoice.userEmail,
      tenantId,
    });
    setPendingChoice(null);
    router.push("/outlets");
  }

  if (pendingChoice) {
    return (
      <div className="mx-auto max-w-lg py-6">
        <SurfaceCard className="space-y-4">
          <header className="space-y-1">
            <StatusBadge label="Pilih Toko" tone="info" />
            <h1 className="text-xl font-bold tracking-tight text-[var(--text)]">Pilih Tenant / Bakery</h1>
            <p className="text-xs text-[var(--text-muted)]">
              Akun {pendingChoice.userEmail} terhubung ke lebih dari satu bakery.
            </p>
          </header>
          <div className="space-y-2">
            {pendingChoice.memberships.map((m) => (
              <button
                key={m.tenant_id}
                type="button"
                onClick={() => handleSelectTenant(m.tenant_id)}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left text-sm transition hover:border-[var(--primary)]"
              >
                <div>
                  <div className="font-semibold">{m.business_name}</div>
                  <div className="text-xs text-[var(--text-muted)]">/{m.tenant_slug}</div>
                </div>
                <StatusBadge label={m.role} tone="neutral" />
              </button>
            ))}
          </div>
          <ActionButton
            type="button"
            onClick={() => setPendingChoice(null)}
            className="w-full"
          >
            Kembali ke Form Masuk
          </ActionButton>
        </SurfaceCard>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg py-6">
      <SurfaceCard className="space-y-4">
        <header className="space-y-1">
          <StatusBadge label="Tenant Backoffice" tone="success" />
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">
            {mode === "login" ? "Masuk ke Craftelist" : "Daftar Bakery Baru"}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            {mode === "login"
              ? "Masuk cukup dengan email dan kata sandi. Toko aktif akan terdeteksi otomatis."
              : "Buat akun pemilik dan toko bakery baru beserta data master default."}
          </p>
        </header>
        <div className="flex gap-2">
          <ActionButton type="button" onClick={() => { setError(null); setMode("login"); }}>
            Masuk
          </ActionButton>
          <ActionButton type="button" onClick={() => { setError(null); setMode("register"); }}>
            Daftar Bakery Baru
          </ActionButton>
        </div>
        {error ? <ErrorState message={error} onRetry={() => setError(null)} /> : null}
        <form onSubmit={onSubmit} className="space-y-3 text-sm">
          {mode === "register" ? (
            <>
              <input required placeholder="Nama Lengkap" value={fullName} onChange={(e) => setFullName(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text)]" />
              <input required placeholder="Nama Usaha Bakery" value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text)]" />
              <input required placeholder="Slug Toko (contoh: oven-ibu)" value={businessSlug} onChange={(e) => setBusinessSlug(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text)]" />
            </>
          ) : null}
          <input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text)]" />
          <input required type="password" placeholder="Kata Sandi" value={password} onChange={(e) => setPassword(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text)]" />
          {mode === "register" ? (
            <label className="flex items-start gap-2 text-xs text-[var(--text-muted)]">
              <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>Saya menyetujui Kebijakan Privasi &amp; pemrosesan data sesuai UU PDP.</span>
            </label>
          ) : null}
          <ActionButton type="submit" disabled={busy} className="w-full">
            {busy ? "Memproses..." : mode === "login" ? "Masuk" : "Daftar Sekarang"}
          </ActionButton>
        </form>
      </SurfaceCard>
    </div>
  );
}
