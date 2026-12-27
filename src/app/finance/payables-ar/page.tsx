import { FinancePageShell } from "@/features/finance/FinanceSubNav";
import { SupplierPayablesTab } from "@/features/inventory/SupplierPayablesTab";

export default function FinancePayablesArPage() {
  return (
    <FinancePageShell
      title="Utang & Piutang"
      subtitle="Pusat pelunasan tagihan supplier TEMPO dan pemantauan jatuh tempo lintas outlet."
    >
      <SupplierPayablesTab />
    </FinancePageShell>
  );
}
