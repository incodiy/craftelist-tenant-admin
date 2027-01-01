import { FinancePageShell } from "@/features/finance/FinanceSubNav";
import { PayablesArHub } from "@/features/finance/payables-ar/PayablesArHub";

export default function FinancePayablesArPage() {
  return (
    <FinancePageShell
      title="Utang & Piutang"
      subtitle="Pusat kendali utang supplier TEMPO, piutang B2B, sisa piutang Pre-Order, dan kasbon karyawan."
    >
      <PayablesArHub />
    </FinancePageShell>
  );
}
