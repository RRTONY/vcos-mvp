// AES-256-GCM for the stored QuickBooks refresh token. Key: HEARTBEAT_TOKEN_KEY
// (any string; hashed to 32 bytes). Output: base64(iv | tag | ciphertext).
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

function key(secret: string): Buffer {
  return createHash("sha256").update(secret).digest();
}

export function encryptToken(plain: string, secret: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(secret), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64");
}

export function decryptToken(blob: string, secret: string): string | null {
  try {
    const buf = Buffer.from(blob, "base64");
    const d = createDecipheriv("aes-256-gcm", key(secret), buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
