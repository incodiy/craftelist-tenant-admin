import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "@craftelist/ui/primitives";

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Optional back link rendered directly above the title (for `/create`, `/edit`, detail routes). */
  backHref?: string;
  backLabel?: string;
  /** Optional `<TenantScopeBadge />` or outlet scope pill placed inline beside `<h1>`. */
  scopeBadge?: ReactNode;
  /** Right-side status badge or primary CTA controls. */
  actions?: ReactNode;
  className?: string;
}

/**
 * Canonical page header shared across all operational & settings views,
 * derived directly from `/settings/payment-gateway`.
 */
export function PageHeader({
  title,
  subtitle,
  backHref,
  backLabel = "Kembali",
  scopeBadge,
  actions,
  className = "",
}: PageHeaderProps) {
  return (
    <header className={`flex flex-wrap items-start justify-between gap-3 ${className}`.trim()}>
      <div className="min-w-0">
        {backHref ? (
          <Link
            href={backHref}
            className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{backLabel}</span>
          </Link>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">{title}</h1>
          {scopeBadge ? <div className="shrink-0">{scopeBadge}</div> : null}
        </div>
        {subtitle ? <p className="mt-1 text-sm text-[var(--text-muted)]">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
