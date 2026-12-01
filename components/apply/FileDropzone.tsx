"use client";

import { useCallback, useRef, useState } from "react";
import {
  MAX_UPLOAD_BYTES,
  type LocalFileMeta,
} from "@/lib/schemas/application";
import { putFile, removeFile, sniffAllowed } from "@/lib/apply/file-store";
import { uploadFileToStore } from "@/lib/apply/upload-client";
import styles from "./apply.module.css";

type FileDropzoneProps = {
  kind: LocalFileMeta["kind"];
  value?: LocalFileMeta | null;
  accept?: string;
  label: string;
  hint?: string;
  onChange: (meta: LocalFileMeta | null) => void;
};

export function FileDropzone({
  kind,
  value,
  accept = ".pdf,.doc,.docx,application/pdf",
  label,
  hint,
  onChange,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setError(null);
      if (file.size > MAX_UPLOAD_BYTES) {
        setError("File must be 5MB or smaller");
        return;
      }
      setBusy(true);
      setProgress(15);
      try {
        setProgress(45);
        if (kind === "resume" || kind === "coverLetter") {
          const ok = await sniffAllowed(file);
          if (!ok) {
            throw new Error("File content does not look like PDF/DOC/DOCX");
          }
        }
        setProgress(70);
        if (value?.uploadId?.startsWith("local_")) {
          await removeFile(value.uploadId).catch(() => undefined);
        }
        // Keep a local IndexedDB copy for draft UX, then upload to tmp store (S3 or local)
        await putFile(file, kind).catch(() => undefined);
        setProgress(85);
        const meta = await uploadFileToStore(file, kind);
        setProgress(100);
        onChange(meta);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed");
        onChange(null);
      } finally {
        setBusy(false);
        setTimeout(() => setProgress(0), 400);
      }
    },
    [kind, onChange, value?.uploadId],
  );

  return (
    <div>
      <p className={styles.label}>{label}</p>
      {hint ? <p className={styles.hint}>{hint}</p> : null}
      {!value ? (
        <div
          className={`${styles.dropzone} ${active ? styles.dropzoneActive : ""}`}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
          }}
          onClick={() => inputRef.current?.click()}
          onDragEnter={(e) => {
            e.preventDefault();
            setActive(true);
          }}
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={() => setActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setActive(false);
            void handleFile(e.dataTransfer.files?.[0]);
          }}
        >
          <p>Drag & drop or click to upload</p>
          <p className={styles.hint}>PDF, DOC, DOCX · max 5MB</p>
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            hidden
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
        </div>
      ) : (
        <div className={styles.fileRow}>
          <div>
            <strong>{value.fileName}</strong>
            <div className={styles.hint}>
              {(value.size / 1024).toFixed(0)} KB
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className={styles.btnGhost}
              onClick={() => inputRef.current?.click()}
              disabled={busy}
            >
              Replace
            </button>
            <button
              type="button"
              className={styles.btnGhost}
              onClick={() => {
                void removeFile(value.uploadId);
                onChange(null);
              }}
              disabled={busy}
            >
              Remove
            </button>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            hidden
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
        </div>
      )}
      {progress > 0 ? (
        <div className={styles.progress} aria-hidden="true">
          <div className={styles.progressFill} style={{ width: `${progress}%` }} />
        </div>
      ) : null}
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
