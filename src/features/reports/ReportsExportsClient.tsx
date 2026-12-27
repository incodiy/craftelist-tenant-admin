"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SurfaceCard } from "@craftelist/ui/primitives";
import { ImportExportTab } from "@/features/import/ImportExportTab";
import { SettingsFeedbackBanner, type SettingsFeedbackState } from "@/features/settings/SettingsSubNav";
import { useTenantContextStore } from "@/stores/tenant-context";

export function ReportsExportsClient() {
  const { accessToken, activeTenantId, activeRole, hydrate } = useTenantContextStore();
  const [feedback, setFeedback] = useState<SettingsFeedbackState>(null);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  if (!accessToken || !activeTenantId) {
    return (
      <SurfaceCard>
        <p className="text-sm">
          Silakan{" "}
          <Link href="/login" className="font-semibold text-[var(--primary)] underline">
            masuk terlebih dahulu
          </Link>{" "}
          untuk mengakses pusat ekspor laporan dan data operasional.
        </p>
      </SurfaceCard>
    );
  }

  return (
    <div className="space-y-4">
      <SettingsFeedbackBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
      <ImportExportTab
        auth={{ token: accessToken, tenantId: activeTenantId }}
        role={activeRole}
        onFeedback={setFeedback}
      />
    </div>
  );
}
