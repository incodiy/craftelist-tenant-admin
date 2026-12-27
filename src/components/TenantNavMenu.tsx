"use client";

import { ChevronDown, ExternalLink } from "@craftelist/ui/primitives";
import Link from "next/link";
import { loadDisplayOpenMode, loadQueueUrl, openPosExternalView } from "@/features/pos/pos-utils";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useTenantContextStore } from "@/stores/tenant-context";
import { filterNavGroups, NAV_GROUPS, type NavItem } from "./tenant-nav";

export function NavIcon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

interface TenantNavMenuProps {
  compact: boolean;
  collapsedGroups: Record<string, boolean>;
  collapsedItems: Record<string, boolean>;
  onToggleGroup: (title: string) => void;
  onToggleItem: (href: string) => void;
  isActive: (href: string) => boolean;
}

function launchExternalNavItem(item: NavItem): void {
  const target = item.href === "/pos/queue" ? (loadQueueUrl() ?? item.href) : item.href;
  const windowName =
    item.href === "/pos/queue" ? "craftelist-queue-tv" : "craftelist-customer-display";
  openPosExternalView(target, windowName, loadDisplayOpenMode());
}

function ChildNavRow({
  item,
  isLast,
  active,
}: {
  item: NavItem;
  isLast: boolean;
  active: boolean;
}) {
  const rowClass = `group/child flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] transition ${
    active
      ? "bg-[var(--primary)]/12 font-semibold text-[var(--primary)]"
      : "font-medium text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
  }`;

  const content = (
    <>
      <NavIcon d={item.icon} />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.external ? (
        <ExternalLink
          className="h-3 w-3 shrink-0 opacity-0 transition group-hover/child:opacity-65"
          aria-hidden="true"
        />
      ) : null}
    </>
  );

  return (
    <div className="relative flex items-center py-[2px] pl-3.5">
      {isLast ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 h-1/2 w-2.5 rounded-bl-md border-b border-l border-[var(--primary)]/30"
        />
      ) : (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-0 w-px bg-[var(--primary)]/30"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-0 h-px w-2.5 bg-[var(--primary)]/30"
          />
        </>
      )}
      {item.external ? (
        <a
          href={item.href}
          title={`${item.label} (jendela/tab baru sesuai pengaturan Web POS)`}
          onClick={(e) => {
            e.preventDefault();
            launchExternalNavItem(item);
          }}
          className={rowClass}
        >
          {content}
        </a>
      ) : (
        <Link href={item.href} title={item.label} className={rowClass}>
          {content}
        </Link>
      )}
    </div>
  );
}

/**
 * Collapsible sidebar navigation tree with section groups, parent-child submenus,
 * and a continuous tree-rail connector aligned beneath the parent icon.
 */
export function TenantNavMenu({
  compact,
  collapsedGroups,
  collapsedItems,
  onToggleGroup,
  onToggleItem,
  isActive,
}: TenantNavMenuProps) {
  const activeRole = useTenantContextStore((s) => s.activeRole);
  const { entitlements } = useEntitlements();
  const visibleGroups = filterNavGroups(NAV_GROUPS, entitlements, activeRole);

  return (
    <nav className="flex-1 space-y-2.5 overflow-y-auto px-3 py-3" aria-label="Navigasi Tenant">
      {visibleGroups.map((group) => {
        const hasActive = group.items.some(
          (item) => isActive(item.href) || Boolean(item.children?.some((c) => !c.external && isActive(c.href))),
        );
        const isGroupCollapsed = !compact && Boolean(collapsedGroups[group.title]) && !hasActive;

        return (
          <div key={group.title}>
            {!compact ? (
              <button
                type="button"
                onClick={() => onToggleGroup(group.title)}
                aria-expanded={!isGroupCollapsed}
                className="mb-1 flex w-full items-center justify-between rounded-md px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] transition hover:bg-[var(--surface-elevated)]/70 hover:text-[var(--text)]"
              >
                <span>{group.title}</span>
                <span className="flex items-center gap-1">
                  {group.archivedReadOnly ? (
                    <span className="rounded bg-[var(--surface-elevated)] px-1 py-0.5 text-[9px] font-bold text-[var(--primary)]">
                      Arsip
                    </span>
                  ) : null}
                  <ChevronDown
                    className={`h-3 w-3 transition-transform duration-200 ${
                      isGroupCollapsed ? "-rotate-90" : "rotate-0"
                    }`}
                    aria-hidden="true"
                  />
                </span>
              </button>
            ) : null}

            {!isGroupCollapsed ? (
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const hasChildren = Boolean(item.children?.length);
                  const active = !item.external && isActive(item.href);
                  const hasActiveChild = Boolean(
                    item.children?.some((c) => !c.external && isActive(c.href)),
                  );
                  const isItemCollapsed = Boolean(collapsedItems[item.href]) && !hasActiveChild;

                  if (!hasChildren || compact) {
                    const singleClass = `flex items-center rounded-lg text-[13px] transition ${
                      compact ? "justify-center p-2.5" : "gap-2.5 px-2.5 py-2"
                    } ${
                      active
                        ? "bg-[var(--primary)]/12 font-semibold text-[var(--primary)]"
                        : "font-medium text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                    }`;
                    return (
                      <Link key={item.href} href={item.href} title={item.label} className={singleClass}>
                        <NavIcon d={item.icon} />
                        {!compact ? <span className="truncate">{item.label}</span> : null}
                      </Link>
                    );
                  }

                  return (
                    <div key={item.href}>
                      <div
                        className={`flex items-center rounded-lg transition ${
                          active
                            ? "bg-[var(--primary)]/12 text-[var(--primary)]"
                            : "text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                        }`}
                      >
                        <Link
                          href={item.href}
                          title={item.label}
                          className={`flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2 text-[13px] ${
                            active ? "font-semibold" : "font-medium"
                          }`}
                        >
                          <NavIcon d={item.icon} />
                          <span className="truncate">{item.label}</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => onToggleItem(item.href)}
                          aria-expanded={!isItemCollapsed}
                          aria-label={`${isItemCollapsed ? "Tampilkan" : "Sembunyikan"} submenu ${item.label}`}
                          title={isItemCollapsed ? `Tampilkan submenu ${item.label}` : `Sembunyikan submenu ${item.label}`}
                          className="mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-current opacity-70 transition hover:bg-[var(--surface)]/60 hover:opacity-100"
                        >
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform duration-200 ${
                              isItemCollapsed ? "-rotate-90" : "rotate-0"
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      <div
                        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                          isItemCollapsed ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"
                        }`}
                      >
                        <div className="overflow-hidden">
                          <div className="ml-[18px] pb-0.5">
                            {item.children!.map((child, idx) => (
                              <ChildNavRow
                                key={child.href}
                                item={child}
                                isLast={idx === item.children!.length - 1}
                                active={!child.external && isActive(child.href)}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
