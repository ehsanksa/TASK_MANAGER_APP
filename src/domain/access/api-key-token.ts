export function formatApiKey(prefix: string, secret: string) {
  return `tm_${prefix}_${secret}`;
}

export function isBearerApiKey(token: string) {
  return token.startsWith("tm_");
}
