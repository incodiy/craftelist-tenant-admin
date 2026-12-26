import { StaffFormPage } from "@/features/settings/StaffFormPage";

export default async function EditStaffPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <section className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold">Ubah Peran &amp; Penugasan Staf</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Sesuaikan peran akses, status keanggotaan aktif, dan outlet yang dapat diakses staf.
        </p>
      </header>
      <StaffFormPage mode="edit" membershipId={id} />
    </section>
  );
}
