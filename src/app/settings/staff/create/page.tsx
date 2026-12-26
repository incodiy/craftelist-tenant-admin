import { StaffFormPage } from "@/features/settings/StaffFormPage";

export default function CreateStaffPage() {
  return (
    <section className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold">Tambah Anggota Staf</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Undang anggota tim berdasarkan email, tentukan peran RBAC, dan atur cabang bertugas.
        </p>
      </header>
      <StaffFormPage mode="create" />
    </section>
  );
}
