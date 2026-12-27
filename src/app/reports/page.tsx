// allow-static-shell: compatibility redirect to canonical reports P&L route
import { redirect } from "next/navigation";

export default function ReportsIndexPage() {
  redirect("/reports/pnl");
}
