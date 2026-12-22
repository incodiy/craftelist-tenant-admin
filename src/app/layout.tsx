import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { Providers } from "@/components/Providers";
import { TenantShell } from "@/components/TenantShell";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Craftelist Tenant Admin",
  description: "Bakery Backoffice & Web POS",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const rawTheme = cookieStore.get("craftelist_theme")?.value;
  const theme = rawTheme === "dark" ? "dark" : "light";

  return (
    <html lang="id" data-theme={theme} className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[var(--canvas)] font-sans text-[var(--text)] antialiased selection:bg-[var(--primary)]/15 selection:text-[var(--primary)]">
        <Providers>
          <TenantShell>{children}</TenantShell>
        </Providers>
      </body>
    </html>
  );
}
