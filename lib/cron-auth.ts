import { createHash, timingSafeEqual } from "node:crypto";

// Constant-time compare of a provided secret with the expected one. Both sides are hashed first
// so the lengths match. Fails closed when the expected secret is unset or empty.
export function secretsMatch(provided: string | null | undefined, expected: string | null | undefined): boolean {
  if (!expected) return false;
  const a = createHash("sha256").update(provided ?? "").digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function isCronAuthorized(req: { headers: { get(name: string): string | null } }): boolean {
  return secretsMatch(req.headers.get("x-cron-secret"), process.env.CRON_SECRET);
}
