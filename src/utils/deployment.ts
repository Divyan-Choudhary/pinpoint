export function supportsLocalAI(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1";
}
