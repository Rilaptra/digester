/**
 * ⚡ Native Bun Hashing Utilities
 * Uses rapidhash (v1.3+) and crc32 (v1.1+) built into Bun's native layer.
 */

export function rapidHash(data: string | Uint8Array): string {
  return Bun.hash.rapidhash(data).toString(16);
}

export function crc32(data: string | Uint8Array): string {
  return Bun.hash.crc32(data).toString(16);
}
