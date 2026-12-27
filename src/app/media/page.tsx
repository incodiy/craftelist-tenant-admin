import { TenantShell } from "@/components/TenantShell";
import { MediaLibraryPage } from "@/features/media/MediaLibraryPage";

export default function MediaPage() {
  return (
    <TenantShell>
      <MediaLibraryPage />
    </TenantShell>
  );
}
