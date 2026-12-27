import { CashLedgerTab } from "@/features/finance/CashLedgerTab";
import { FinancePageShell } from "@/features/finance/FinanceSubNav";

export default function FinanceLedgerPage() {
  return (
    <FinancePageShell
      title="Buku Kas"
      subtitle="Catat arus kas masuk dan keluar dengan pemisahan ketat antara dompet BISNIS dan PRIBADI pemilik."
    >
      <CashLedgerTab />
    </FinancePageShell>
  );
}
