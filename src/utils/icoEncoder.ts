export interface IcoImageEntry {
  width: number;
  height: number;
  pngBytes: Uint8Array;
}

/**
 * Pure TypeScript binary ICO encoder.
 * Writes a valid Windows/Browser ICONDIR (6 bytes) + N * ICONDIRENTRY (16 bytes each)
 * followed by raw PNG payloads. Supports sizes up to 256x256 (encoded as 0 in ICONDIRENTRY).
 */
export function encodeIcoFromPngs(entries: IcoImageEntry[]): Uint8Array {
  if (entries.length === 0) {
    throw new Error('At least one PNG entry is required to build an ICO file.');
  }

  const count = entries.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  const directoryTotalSize = headerSize + count * dirEntrySize;

  let totalBytes = directoryTotalSize;
  for (const entry of entries) {
    if (entry.width < 1 || entry.width > 256 || entry.height < 1 || entry.height > 256) {
      throw new Error(`Invalid ICO dimensions ${entry.width}x${entry.height}. Must be 1..256.`);
    }
    if (entry.pngBytes.byteLength === 0) {
      throw new Error('ICO entry PNG payload cannot be empty.');
    }
    totalBytes += entry.pngBytes.byteLength;
  }

  const buffer = new ArrayBuffer(totalBytes);
  const view = new DataView(buffer);
  const out = new Uint8Array(buffer);

  // ICONDIR header (6 bytes, little-endian)
  view.setUint16(0, 0, true); // Reserved: 0
  view.setUint16(2, 1, true); // Type: 1 = ICON
  view.setUint16(4, count, true); // Image count

  let currentOffset = directoryTotalSize;

  for (let i = 0; i < count; i++) {
    const entry = entries[i];
    const dirPos = headerSize + i * dirEntrySize;

    // Width/height in ICO directory: 0 represents 256px
    const widthByte = entry.width === 256 ? 0 : entry.width;
    const heightByte = entry.height === 256 ? 0 : entry.height;

    view.setUint8(dirPos + 0, widthByte);
    view.setUint8(dirPos + 1, heightByte);
    view.setUint8(dirPos + 2, 0); // Color count (0 = >=256 colors / truecolor PNG)
    view.setUint8(dirPos + 3, 0); // Reserved
    view.setUint16(dirPos + 4, 1, true); // Color planes
    view.setUint16(dirPos + 6, 32, true); // Bits per pixel (32-bit RGBA)
    view.setUint32(dirPos + 8, entry.pngBytes.byteLength, true); // Payload byte size
    view.setUint32(dirPos + 12, currentOffset, true); // Offset from beginning of file

    out.set(entry.pngBytes, currentOffset);
    currentOffset += entry.pngBytes.byteLength;
  }

  return out;
}

export function encodeIcoBlobFromPngs(entries: IcoImageEntry[]): Blob {
  const bytes = encodeIcoFromPngs(entries);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: 'image/x-icon' });
}
