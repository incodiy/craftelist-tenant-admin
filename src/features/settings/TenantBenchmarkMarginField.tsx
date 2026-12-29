"use client";

export function TenantBenchmarkMarginField({
  value,
  disabled,
  onChange,
}: {
  value: string;
  disabled: boolean;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5 sm:col-span-2">
      <label htmlFor="profile-benchmark-margin" className="block text-xs font-semibold text-[var(--text)]">
        Margin Benchmark Default HPP &amp; Product Studio (%)
      </label>
      <input
        id="profile-benchmark-margin"
        type="number"
        min="0"
        max="99.99"
        step="0.01"
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 font-mono text-xs tabular-nums text-[var(--text)] focus:border-[var(--primary)] focus:outline-none disabled:opacity-60"
      />
      <p className="text-[11px] text-[var(--text-muted)]">
        Dipakai sebagai acuan harga saran otomatis pada Kalkulator HPP &amp; Product Studio (bawaan awal 36%).
      </p>
    </div>
  );
}
