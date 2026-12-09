import Link from "next/link";
import { FiTrendingUp } from "react-icons/fi";

// Header link to Tony's Value Returned preview. Admins and owners only.
export default function ValueReturnedLink({ isAdmin }: { isAdmin: boolean }) {
  if (!isAdmin) return null;
  return (
    <Link
      href="/value-returned"
      className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-[10px] border border-white/30 bg-white/10 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
      aria-label="Value Returned"
      title="Open Tony's Value Returned page"
    >
      <FiTrendingUp className="w-4 h-4" />
      <span className="hidden sm:inline">Value Returned</span>
    </Link>
  );
}
