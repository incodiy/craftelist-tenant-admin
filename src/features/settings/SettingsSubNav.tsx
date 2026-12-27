"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CreditCard,
  Lock,
  ShieldCheck,
  User,
  Users,
} from "@craftelist/ui/primitives";

const SETTINGS_TABS = [
  {
    href: "/settings/profile",
    label: "Profil & Pajak",
    hint: "Brand, logo & PB1",
    Icon: User,
  },
  {
    href: "/settings/staff",
    label: "Staf & RBAC",
    hint: "Peran & outlet",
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
] as const;

export function SettingsSubNav() {
  const pathname = usePathname() ?? "";
  return (
    <nav
      aria-label="Navigasi Pengaturan"
      className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
    >
      {SETTINGS_TABS.map(({ href, label, hint, Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={`group flex items-start gap-2.5 rounded-2xl border px-3.5 py-2.5 transition ${
              active
                ? "border-[var(--primary)] bg-[var(--primary)]/10 shadow-sm"
                : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)]/50 hover:bg-[var(--surface-elevated)]/60"
            }`}
          >
            <span
              className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition ${
                active
                  ? "bg-[var(--primary)] text-[var(--primary-fg)]"
                  : "bg-[var(--surface-elevated)] text-[var(--text-muted)] group-hover:text-[var(--primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[var(--text)]">{label}</p>
              <p className="truncate text-[10px] text-[var(--text-muted)]">{hint}</p>
            </div>
          </Link>
        );
      })}
    </nav>
  );
}
