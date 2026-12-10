// Who may see the Heartbeat finance page: the owner, plus any username listed in
// HEARTBEAT_ALLOWED_USERS (comma list). An empty list means owner only.
// Not isManager: admins do NOT get in unless they are listed.
export function allowedUsers(env: string | undefined = process.env.HEARTBEAT_ALLOWED_USERS): string[] {
  return (env ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function canSeeHeartbeat(
  username: string | null | undefined,
  role: string | null | undefined,
  env: string | undefined = process.env.HEARTBEAT_ALLOWED_USERS,
): boolean {
  if (role === "owner") return true;
  if (!username) return false;
  return allowedUsers(env).includes(username.trim().toLowerCase());
}
