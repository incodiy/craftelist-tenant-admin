import { PnlReportTab } from "@/features/finance/PnlReportTab";
import { ReportsPageShell } from "@/features/reports/ReportsSubNav";

export default function ReportsPnlPage() {
  return (
    <ReportsPageShell
      title="Laporan Laba Rugi"
      subtitle="Perhitungan Direct COGS aktual, beban operasional bisnis, waste, dan laba bersih bebas penghitungan ganda."
    >
      <PnlReportTab />
    </ReportsPageShell>
  );
}
