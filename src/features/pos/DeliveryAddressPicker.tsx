"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import {
  DetailDrawer,
  ExternalLink,
  MapPin,
  SkeletonBlock,
} from "@craftelist/ui/primitives";
import { buildGoogleMapsUrl } from "../outlets/outlets-utils";

const CraftLocation = dynamic(
  () => import("@craftelist/ui/location").then((m) => m.CraftLocation),
  {
    ssr: false,
    loading: () => <SkeletonBlock className="h-[360px] w-full rounded-xl" />,
  },
);

type PickedLocation = { lat: number; lng: number; address: string };

interface DeliveryAddressPickerProps {
  value: string;
  onChange: (next: string) => void;
  /** Default map center (outlet GPS) so the picker opens near the shop. */
  originLat?: number;
  originLng?: number;
  disabled?: boolean;
}

/**
 * Delivery address input with an interactive map picker (`@incodiy/cavaloc` via CraftLocation).
 * Typing stays possible; the map only assists by searching / pinning and filling the address text.
 */
export function DeliveryAddressPicker({
  value,
  onChange,
  originLat,
  originLng,
  disabled,
}: DeliveryAddressPickerProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<PickedLocation | null>(null);
  const [confirmed, setConfirmed] = useState<{ lat: number; lng: number } | null>(null);

  const initial = draft ?? confirmed ?? (originLat !== undefined && originLng !== undefined
    ? { lat: originLat, lng: originLng }
    : null);
  const mapsUrl = confirmed
    ? buildGoogleMapsUrl(String(confirmed.lat), String(confirmed.lng))
    : null;

  const apply = () => {
    if (draft) {
      setConfirmed({ lat: draft.lat, lng: draft.lng });
      if (draft.address.trim()) onChange(draft.address.trim());
    }
    setOpen(false);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex gap-1.5">
        <input
          type="text"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Alamat lengkap penerima..."
          className="min-h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs"
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            setDraft(null);
            setOpen(true);
          }}
          className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-[var(--primary)] transition hover:bg-[var(--surface-elevated)] disabled:opacity-50"
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          Peta
        </button>
      </div>
      {confirmed ? (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface-elevated)]/60 px-2.5 py-1 text-[10px] text-[var(--text-muted)]">
          <span className="font-mono tabular-nums">
            {confirmed.lat.toFixed(6)}, {confirmed.lng.toFixed(6)}
          </span>
          {mapsUrl ? (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[var(--primary)] hover:underline"
            >
              Buka di Google Maps <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      ) : null}

      <DetailDrawer
        open={open}
        onClose={() => setOpen(false)}
        variant="modal"
        maxWidthClass="max-w-3xl"
        title="Pilih Lokasi Pengantaran"
        subtitle="Cari alamat atau klik/geser pin di peta, lalu tekan Gunakan Lokasi Ini."
      >
        <div className="space-y-3">
          <div className="overflow-hidden rounded-xl border border-[var(--border)]">
            <CraftLocation
              tier="enterprise"
              locale="id"
              mapHeight={360}
              zoom={initial ? 15 : 12}
              showAutoInputs={false}
              initialAddress={value}
              initialCoords={initial ?? undefined}
              searchPlaceholder="Cari alamat, gedung, atau nama jalan penerima..."
              enableFullscreen
              enableDarkTiles
              enableIndonesianAddressParser
              enableMultiProvider
              enableGeofencing={false}
              enableTravelRouting={false}
              enableNearbyRadar={false}
              enableMapExport={false}
              enableMultiLocation={false}
              enableGeoSpatialImportExport={false}
              enableRoutePlanner={false}
              enableLiveTracking={false}
              enableRideDispatch={false}
              enableSavedPlaces={false}
              enableHeatmap={false}
              enableLiveTraffic={false}
              enableWeatherAqi={false}
              onLocationSelected={(loc) => {
                if (loc.lat === undefined || loc.lng === undefined) return;
                setDraft({ lat: loc.lat, lng: loc.lng, address: loc.address ?? "" });
              }}
            />
          </div>
          {draft ? (
            <p className="rounded-lg bg-[var(--surface-elevated)]/60 px-3 py-2 text-[11px] text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--text)]">Terpilih: </span>
              {draft.address || "Alamat belum terdeteksi — isi manual setelah ini."}
              <span className="ml-2 font-mono tabular-nums">
                ({draft.lat.toFixed(6)}, {draft.lng.toFixed(6)})
              </span>
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-9 rounded-lg border border-[var(--border)] px-4 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!draft}
              onClick={apply}
              className="min-h-9 rounded-lg bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-fg)] disabled:opacity-50"
            >
              Gunakan Lokasi Ini
            </button>
          </div>
        </div>
      </DetailDrawer>
    </div>
  );
}
