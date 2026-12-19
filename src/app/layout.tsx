import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { Providers } from "@/components/Providers";
import { TenantShell } from "@/components/TenantShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Craftelist Tenant Admin",
  description: "Bakery Backoffice & Web POS",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const rawTheme = cookieStore.get("craftelist_theme")?.value;
  const theme = rawTheme === "dark" ? "dark" : "light";

  return (
    <html lang="id" data-theme={theme}>
      <body className="min-h-screen bg-[var(--canvas)] font-sans text-[var(--text)] antialiased">
        <Providers>
          <TenantShell>{children}</TenantShell>
        </Providers>
      </body>
    </html>
  );
}
