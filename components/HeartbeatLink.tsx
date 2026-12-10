import Link from "next/link";
import { FiActivity } from "react-icons/fi";

// Header link to the Heartbeat page. Shown only when the user's `heartbeat` flag
// (from /api/auth/me via useMe) is true; the page and API re-check access.
export default function HeartbeatLink({ canSeeHeartbeat }: { canSeeHeartbeat: boolean }) {
  if (!canSeeHeartbeat) return null;
  return (
    <Link
      href="/heartbeat"
      className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-[10px] border border-white/30 bg-white/10 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
      aria-label="Heartbeat"
      title="Open Heartbeat"
    >
      <FiActivity className="w-4 h-4" />
      <span className="hidden sm:inline">Heartbeat</span>
    </Link>
  );
}
