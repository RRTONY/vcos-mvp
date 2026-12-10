import { getCached } from "@/lib/api-cache";
import { computeQboStatus, QBO_SOURCES, type QboStatus } from "@/lib/qbo-status";

export async function readQboStatus(): Promise<QboStatus> {
  const [token, spend, summary] = await Promise.all(
    Object.values(QBO_SOURCES).map((s) => getCached(s).catch(() => null)),
  );
  return computeQboStatus({ token, spend, summary }, !!process.env.QBO_REFRESH_TOKEN);
}
