"use client";

import { CraftInspectTrigger } from "@craftelist/ui";
import { CraftSelect, SurfaceCard } from "@craftelist/ui/primitives";
import type { MasterRefItem } from "@/lib/f3-api";
import {
  FULFILLMENT_OPTIONS,
  NUM_INPUT_CLS,
  TEXT_INPUT_CLS,
  type PlanScenarioFormState,
} from "./plan-helpers";

interface PlanTargetTabProps {
  planCode: string;
  planName: string;
  categoryId: string;
  outputUnitId: string;
  estPrepMinutes: string;
  planNotes: string;
  categories: MasterRefItem[];
  units: MasterRefItem[];
  scenario: PlanScenarioFormState;
  disabled?: boolean;
  onPlanChange: (patch: {
    code?: string;
    name?: string;
    categoryId?: string;
    outputUnitId?: string;
    estPrepMinutes?: string;
    notes?: string;
  }) => void;
  onScenarioChange: (patch: Partial<PlanScenarioFormState>) => void;
}

export function PlanTargetTab({
  planCode,
  planName,
  categoryId,
  outputUnitId,
  estPrepMinutes,
  planNotes,
  categories,
  units,
  scenario,
  disabled = false,
  onPlanChange,
  onScenarioChange,
}: PlanTargetTabProps) {
  return (
    <div className="space-y-4">
      <SurfaceCard className="space-y-4">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">Identitas Rencana Produk</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Draft ini terisolasi dari katalog POS &amp; Storefront sampai Anda meluncurkannya.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text)]">Nama Rencana Produk *</label>
            <input
              required
              disabled={disabled}
              value={planName}
              onChange={(e) => onPlanChange({ name: e.target.value })}
              placeholder="Mis. Brownies Fudge Premium"
              className={TEXT_INPUT_CLS}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text)]">Kode Draft (opsional)</label>
            <input
              disabled={disabled}
              value={planCode}
              onChange={(e) => onPlanChange({ code: e.target.value })}
              placeholder="Mis. RND-BRW-01"
              className={`${TEXT_INPUT_CLS} font-mono`}
            />
          </div>
          <CraftSelect
            id="plan-cat"
            label="Kategori Produk *"
            value={categoryId}
            disabled={disabled}
            onChange={(v) => onPlanChange({ categoryId: v })}
            placeholder="Pilih kategori..."
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
          />
          <CraftSelect
            id="plan-unit"
            label="Satuan Hasil *"
            value={outputUnitId}
            disabled={disabled}
            onChange={(v) => onPlanChange({ outputUnitId: v })}
            placeholder="Pilih satuan..."
            options={units.map((u) => ({
              value: u.id,
              label: u.code ? `${u.code} — ${u.name}` : u.name,
            }))}
          />
          <div className="space-y-1 sm:col-span-2">
            <label className="text-xs font-semibold text-[var(--text)]">Catatan Konsep / Target Pasar</label>
            <textarea
              rows={2}
              disabled={disabled}
              value={planNotes}
              onChange={(e) => onPlanChange({ notes: e.target.value })}
              placeholder="Catatan rasa, positioning harga, atau target kemasan..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
            />
          </div>
        </div>
      </SurfaceCard>

      <SurfaceCard className="space-y-4">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">Skala Produksi, Susut &amp; Target Harga Jual</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Tentukan rentang harga jual (rendah–tinggi) untuk melihat proyeksi untung–rugi yang jujur.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text)]">Nama Skenario</label>
            <input
              disabled={disabled}
              value={scenario.name}
              onChange={(e) => onScenarioChange({ name: e.target.value })}
              placeholder="Standar / Ekonomis / Premium"
              className={TEXT_INPUT_CLS}
            />
          </div>
          <CraftInspectTrigger id="cockpit-hpp">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text)]">Skala Resep (×)</label>
              <input
                disabled={disabled}
                value={scenario.recipe_multiplier}
                onChange={(e) => onScenarioChange({ recipe_multiplier: e.target.value })}
                className={NUM_INPUT_CLS}
              />
            </div>
          </CraftInspectTrigger>
          <CraftInspectTrigger id="cockpit-hpp">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text)]">Yield / Hasil Batch</label>
              <input
                disabled={disabled}
                value={scenario.expected_yield_qty}
                onChange={(e) => onScenarioChange({ expected_yield_qty: e.target.value })}
                className={NUM_INPUT_CLS}
              />
            </div>
          </CraftInspectTrigger>
          <CraftInspectTrigger id="cockpit-weight">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text)]">Susut Panggang (%)</label>
              <input
                disabled={disabled}
                value={scenario.bake_loss_pct}
                onChange={(e) => onScenarioChange({ bake_loss_pct: e.target.value })}
                placeholder="0 – 99"
                className={NUM_INPUT_CLS}
              />
            </div>
          </CraftInspectTrigger>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text)]">Estimasi Produksi (menit)</label>
            <input
              type="number"
              min={0}
              max={10080}
              disabled={disabled}
              value={estPrepMinutes}
              onChange={(e) => onPlanChange({ estPrepMinutes: e.target.value })}
              className={NUM_INPUT_CLS}
            />
          </div>
          <CraftSelect
            id="scen-fulfillment"
            label="Mode Pemenuhan"
            value={scenario.fulfillment_mode}
            disabled={disabled}
            onChange={(v) =>
              onScenarioChange({
                fulfillment_mode: v as PlanScenarioFormState["fulfillment_mode"],
              })
            }
            options={FULFILLMENT_OPTIONS}
          />
          <CraftInspectTrigger id="cockpit-profit">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text)]">Harga Jual Rendah (Rp)</label>
              <input
                disabled={disabled}
                value={scenario.selling_price_low}
                onChange={(e) => onScenarioChange({ selling_price_low: e.target.value })}
                className={NUM_INPUT_CLS}
              />
            </div>
          </CraftInspectTrigger>
          <CraftInspectTrigger id="cockpit-profit">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text)]">Harga Jual Tinggi (Rp)</label>
              <input
                disabled={disabled}
                value={scenario.selling_price_high}
                onChange={(e) => onScenarioChange({ selling_price_high: e.target.value })}
                className={NUM_INPUT_CLS}
              />
            </div>
          </CraftInspectTrigger>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text)]">Bobot PO</label>
              <input
                type="number"
                min={1}
                disabled={disabled}
                value={scenario.po_quota_weight}
                onChange={(e) => onScenarioChange({ po_quota_weight: e.target.value })}
                className={NUM_INPUT_CLS}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text)]">Avg Qty/Order</label>
              <input
                type="number"
                min={1}
                disabled={disabled}
                value={scenario.avg_order_qty}
                onChange={(e) => onScenarioChange({ avg_order_qty: e.target.value })}
                className={NUM_INPUT_CLS}
              />
            </div>
          </div>
        </div>
      </SurfaceCard>
    </div>
  );
}
