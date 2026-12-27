"use client";

import {
  CreditCard,
  Lock,
  ShieldCheck,
  User,
  Users,
  X,
} from "@craftelist/ui/primitives";
import { ModuleSubNav, type ModuleSubNavItem } from "@/components/ModuleSubNav";

export type SettingsFeedbackState = { kind: "success" | "error"; text: string } | null;

const SETTINGS_TABS: readonly ModuleSubNavItem[] = [
  {
    href: "/settings/profile",
    label: "Profil & Pajak",
    hint: "Brand, logo & PB1",
    Icon: User,
  },
  {
    href: "/settings/staff",
    label: "Akun & Hak Akses",
    hint: "Login, peran & outlet",
    Icon: Users,
  },
  {
    href: "/settings/billing",
    label: "Langganan & Kuota",
    hint: "Paket & invoice",
    Icon: CreditCard,
  },
  {
    href: "/settings/payment-gateway",
    label: "Payment Gateway",
    hint: "Xendit, Midtrans, Espay",
    Icon: ShieldCheck,
  },
  {
    href: "/settings/privacy",
    label: "Privasi UU PDP",
    hint: "Consent & ekspor",
    Icon: Lock,
  },
];

export function SettingsSubNav() {
  return <ModuleSubNav items={SETTINGS_TABS} ariaLabel="Navigasi Pengaturan" />;
}

export function SettingsFeedbackBanner({
  feedback,
  onDismiss,
}: {
  feedback: SettingsFeedbackState;
  onDismiss?: () => void;
}) {
  if (!feedback) return null;
  return (
    <div
      role={feedback.kind === "error" ? "alert" : "status"}
      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
        feedback.kind === "error"
          ? "border-[var(--danger)]/40 bg-[var(--danger-bg)]/50 text-[var(--danger-fg)]"
          : "border-[var(--success)]/40 bg-[var(--success-bg)]/50 text-[var(--success-fg)]"
      }`}
    >
      <span>{feedback.text}</span>
      {onDismiss ? (
        <button
          type="button"
          aria-label="Tutup pesan"
          onClick={onDismiss}
          className="cursor-pointer opacity-75 transition hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
