import { FiTrendingUp } from "react-icons/fi";
import { VALUE_RETURNED_URL } from "@/lib/constants";

// Header link to Tony's Value Returned preview. Admins and owners only.
export default function ValueReturnedLink({ isAdmin }: { isAdmin: boolean }) {
  if (!isAdmin) return null;
  return (
    <a
      href={VALUE_RETURNED_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-white/30 bg-white/10 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
      title="Open Tony's Value Returned page"
    >
      <FiTrendingUp className="w-4 h-4" />
      <span className="hidden sm:inline">Value Returned</span>
      <span className="sm:hidden">Value</span>
    </a>
  );
}
