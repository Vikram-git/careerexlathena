/** Magic-byte sniff for allowed document types. */
export function sniffDocument(bytes: Uint8Array): {
  ok: boolean;
  kind: "pdf" | "zip" | "ole" | "unknown";
} {
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return { ok: true, kind: "pdf" };
  }
  if (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
    return { ok: true, kind: "zip" }; // docx / other OOXML
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  ) {
    return { ok: true, kind: "ole" }; // legacy doc
  }
  return { ok: false, kind: "unknown" };
}

export async function sniffBlob(blob: Blob): Promise<ReturnType<typeof sniffDocument>> {
  const buf = await blob.slice(0, 8).arrayBuffer();
  return sniffDocument(new Uint8Array(buf));
}
