// allow-static-shell: compatibility redirect to canonical finance ledger route
import { redirect } from "next/navigation";

export default function FinanceIndexPage() {
  redirect("/finance/ledger");
}
