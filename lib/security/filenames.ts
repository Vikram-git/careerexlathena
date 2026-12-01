/** Sanitize uploaded filenames — strip paths, control chars, keep a short safe basename. */
export function sanitizeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "file";
  const cleaned = base
    .replace(/[^\w.\- ()[\]]+/g, "_")
    .replace(/^\.+/, "")
    .slice(0, 180);
  return cleaned || "file";
}

export function kindFilename(
  kind: string,
  originalName: string,
): string {
  return `${kind}-${sanitizeFilename(originalName)}`;
}
