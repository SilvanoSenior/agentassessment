import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const novoToken = () => randomBytes(32).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export function tokenConfere(token: string, hash: string | null | undefined) {
  if (!hash) return false;
  const a = Buffer.from(hashToken(token));
  const b = Buffer.from(hash);
  return a.length === b.length && timingSafeEqual(a, b);
}
export const hashConteudo = (s: string) => createHash("sha256").update(s).digest("hex");
