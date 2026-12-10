import { supabase } from "@/lib/supabase";
import { computeQboStatus, QBO_SOURCES, type QboStatus } from "@/lib/qbo-status";

type StatusRow = { fetched_at: string; consecutive_failures: number; last_error: string | null };

// Selects ONLY the heartbeat columns. Never `data` (token blob / finance payload).
async function readRow(source: string): Promise<StatusRow | null> {
  const { data } = await supabase
    .from("vcos_api_cache")
    .select("fetched_at, consecutive_failures, last_error")
    .eq("source", source)
    .maybeSingle();
  return (data as StatusRow | null) ?? null;
}

export async function readQboStatus(): Promise<QboStatus> {
  const [token, spend, summary] = await Promise.all(
    Object.values(QBO_SOURCES).map((s) => readRow(s).catch(() => null)),
  );
  return computeQboStatus({ token, spend, summary }, !!process.env.QBO_REFRESH_TOKEN);
}
