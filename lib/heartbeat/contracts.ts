// Unsigned contracts for the Heartbeat inbox. Reads public.heartbeat_inbox (read only, server client).
// Env missing or query failing falls back to the "not connected" state; never invents rows.
import { getSupabase } from "@/lib/supabase";

export type ContractRow = { id: string; name: string; sentOn: string; owner: string };
export type ContractsState =
  | { connected: false; rows: [] }
  | { connected: true; rows: ContractRow[] };

type InboxRow = { id: string; title: string | null; counterparty: string | null; sent_at: string | null; created_at: string | null };

export async function readContracts(): Promise<ContractsState> {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) return { connected: false, rows: [] };
  try {
    const { data, error } = await getSupabase()
      .from("heartbeat_inbox")
      .select("id,title,counterparty,sent_at,created_at")
      .eq("status", "unsigned")
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(50);
    if (error || !Array.isArray(data)) return { connected: false, rows: [] };
    const rows = (data as InboxRow[]).map((r) => ({
      id: String(r.id),
      name: r.title || "Untitled",
      sentOn: (r.sent_at || r.created_at || "").slice(0, 10) || "date unknown",
      owner: r.counterparty || "unknown",
    }));
    return { connected: true, rows };
  } catch {
    return { connected: false, rows: [] };
  }
}
