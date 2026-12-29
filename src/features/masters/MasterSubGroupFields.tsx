"use client";

export function MasterSubGroupFields({
  form,
  inputCls,
  setField,
}: {
  form: Record<string, unknown>;
  inputCls: string;
  setField: (key: string, val: unknown) => void;
}) {
  return (
    <>
      <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
        <span>Kode Grup *</span>
        <input
          required
          maxLength={60}
          placeholder="mis. COKELAT_BUBUK"
          value={String(form.code ?? "")}
          onChange={(e) => setField("code", e.target.value)}
          className={`${inputCls} font-mono uppercase`}
        />
      </label>
      <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
        <span>Nama Grup *</span>
        <input
          required
          maxLength={120}
          placeholder="mis. Cokelat Bubuk"
          value={String(form.name ?? "")}
          onChange={(e) => setField("name", e.target.value)}
          className={inputCls}
        />
      </label>
      <label className="block space-y-1 text-xs font-semibold text-[var(--text)]">
        <span>Deskripsi (opsional)</span>
        <textarea
          rows={2}
          maxLength={500}
          value={String(form.description ?? "")}
          onChange={(e) => setField("description", e.target.value)}
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
        />
      </label>
      <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text)]">
        <input
          type="checkbox"
          checked={form.is_active !== false}
          onChange={(e) => setField("is_active", e.target.checked)}
          className="h-4 w-4 accent-[var(--primary)]"
        />
        <span>Aktif</span>
      </label>
    </>
  );
}
