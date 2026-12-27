// allow-static-shell: compatibility redirect to canonical HR employees route
import { redirect } from "next/navigation";

export default function HrIndexPage() {
  redirect("/hr/employees");
}
