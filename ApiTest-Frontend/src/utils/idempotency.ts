/** getRandomValues is available on HTTP origins where randomUUID is not. */
export function newIdempotencyKey(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return `run-${Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('')}`
}
