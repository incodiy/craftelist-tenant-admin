import { CapexTab } from "@/features/finance/CapexTab";
import { FinancePageShell } from "@/features/finance/FinanceSubNav";

export default function FinanceCapexPage() {
  return (
    <FinancePageShell
      title="CapEx & ROI"
      subtitle="Pantau investasi aset peralatan bakery dan estimasi balik modal secara server-authoritative."
    >
      <CapexTab />
    </FinancePageShell>
  );
}
