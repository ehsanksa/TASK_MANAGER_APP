import { createHash } from "crypto";
import { formatApiKey } from "@/domain/access/api-key-token";

export function hashApiKey(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function assembleApiKey(prefix: string, secret: string) {
  const token = formatApiKey(prefix, secret);
  return { token, prefix, hash: hashApiKey(token) };
}
