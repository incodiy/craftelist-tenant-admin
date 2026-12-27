import { ReportsExportsClient } from "@/features/reports/ReportsExportsClient";
import { ReportsPageShell } from "@/features/reports/ReportsSubNav";

export default function ReportsExportsPage() {
  return (
    <ReportsPageShell
      title="Pusat Ekspor"
      subtitle="Unduh CSV round-trip dan laporan operasional server-authoritative terbebas formula injection (CWE-1236)."
    >
      <ReportsExportsClient />
    </ReportsPageShell>
  );
}
