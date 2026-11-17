// FNV-1a 32-bit: tiny content hash for asset file names and dedup.
// Figma's sandbox has no crypto API, and collisions here only cost a shared file name.
export function fnv1a(data: Uint8Array | string): string {
  let h = 0x811c9dc5
  const len = data.length
  for (let i = 0; i < len; i++) {
    h ^= typeof data === 'string' ? data.charCodeAt(i) : data[i]
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

// File extension from magic bytes.
export function imageExt(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpg'
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'gif'
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return 'webp'
  return 'png'
}
