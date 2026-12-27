"use client";

import {
  CreditCard,
  FeedbackBanner,
  Lock,
  ShieldCheck,
  User,
  Users,
  type FeedbackState,
} from "@craftelist/ui/primitives";
import { ModuleSubNav, type ModuleSubNavItem } from "@/components/ModuleSubNav";

export type SettingsFeedbackState = FeedbackState;
export { FeedbackBanner as SettingsFeedbackBanner };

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
