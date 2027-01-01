import { FinancePageShell } from "@/features/finance/FinanceSubNav";
import { ReceivableFormPage } from "@/features/finance/payables-ar/ReceivableFormPage";

export default function CreateReceivablePage() {
  return (
    <FinancePageShell
      title="Buat Invoice Piutang B2B"
      subtitle="Terbitkan tagihan klien B2B dengan validasi nomor unik, jatuh tempo, dan jejak audit."
    >
      <ReceivableFormPage />
    </FinancePageShell>
  );
}
