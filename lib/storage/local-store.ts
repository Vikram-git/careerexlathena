import { createHmac, randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  ConditionalPut,
  GetResult,
  HeadResult,
  ObjectStore,
  PutResult,
} from "./types";

function defaultLocalRoot() {
  // Vercel serverless FS is read-only except /tmp (ephemeral — demo only).
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "exlathena-careers");
  }
  return path.join(process.cwd(), ".data", "careers");
}

/**
 * Filesystem stand-in for S3 — mirrors key layout under .data/careers/{public|private}/
 * Used when CAREERS_STORAGE_MODE=local (default for dev/tests).
 */
export class LocalObjectStore implements ObjectStore {
  constructor(private readonly root = defaultLocalRoot()) {}

  private privatePath(key: string) {
    return path.join(this.root, "private", key);
  }

  private publicPath(key: string) {
    return path.join(this.root, "public", key);
  }

  private async ensureParent(filePath: string) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
  }

  private etagFor(buf: Buffer): string {
    return `"${createHmac("sha1", "local").update(buf).digest("hex")}"`;
  }

  private metaPath(filePath: string) {
    return `${filePath}.meta.json`;
  }

  private async writeMeta(filePath: string, meta: Record<string, unknown>) {
    await fs.writeFile(this.metaPath(filePath), JSON.stringify(meta), "utf8");
  }

  private async readMeta(filePath: string): Promise<Record<string, unknown> | null> {
    try {
      return JSON.parse(await fs.readFile(this.metaPath(filePath), "utf8")) as Record<
        string,
        unknown
      >;
    } catch {
      return null;
    }
  }

  async putPrivate(
    key: string,
    body: Buffer | string,
    contentType: string,
    conditional?: ConditionalPut,
  ): Promise<PutResult> {
    const filePath = this.privatePath(key);
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body, "utf8");
    const existing = await this.headPrivate(key);

    if (conditional && "ifNoneMatch" in conditional) {
      if (existing) {
        const err = new Error("Precondition failed: object exists") as Error & {
          name: string;
          code: string;
        };
        err.name = "PreconditionFailed";
        err.code = "PreconditionFailed";
        throw err;
      }
    }
    if (conditional && "ifMatch" in conditional) {
      if (!existing || existing.etag !== conditional.ifMatch) {
        const err = new Error("Precondition failed: etag mismatch") as Error & {
          name: string;
          code: string;
        };
        err.name = "PreconditionFailed";
        err.code = "PreconditionFailed";
        throw err;
      }
    }

    await this.ensureParent(filePath);
    await fs.writeFile(filePath, buf);
    const etag = this.etagFor(buf);
    await this.writeMeta(filePath, { contentType, etag, contentLength: buf.length });
    return { key, etag };
  }

  async putPublic(
    key: string,
    body: Buffer | string,
    contentType: string,
  ): Promise<PutResult> {
    const filePath = this.publicPath(key);
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body, "utf8");
    await this.ensureParent(filePath);
    await fs.writeFile(filePath, buf);
    const etag = this.etagFor(buf);
    await this.writeMeta(filePath, { contentType, etag, contentLength: buf.length });
    return { key, etag };
  }

  async getPrivate(key: string): Promise<GetResult | null> {
    const filePath = this.privatePath(key);
    try {
      const body = await fs.readFile(filePath);
      const meta = await this.readMeta(filePath);
      return {
        key,
        body,
        contentType: String(meta?.contentType ?? "application/octet-stream"),
        etag: meta?.etag ? String(meta.etag) : this.etagFor(body),
      };
    } catch {
      return null;
    }
  }

  async getPublic(key: string): Promise<GetResult | null> {
    const filePath = this.publicPath(key);
    try {
      const body = await fs.readFile(filePath);
      const meta = await this.readMeta(filePath);
      return {
        key,
        body,
        contentType: String(meta?.contentType ?? "application/octet-stream"),
        etag: meta?.etag ? String(meta.etag) : this.etagFor(body),
      };
    } catch {
      return null;
    }
  }

  async headPrivate(key: string): Promise<HeadResult | null> {
    const filePath = this.privatePath(key);
    try {
      const st = await fs.stat(filePath);
      const meta = await this.readMeta(filePath);
      return {
        key,
        contentLength: st.size,
        contentType: meta?.contentType ? String(meta.contentType) : undefined,
        etag: meta?.etag ? String(meta.etag) : undefined,
      };
    } catch {
      return null;
    }
  }

  async copyPrivate(fromKey: string, toKey: string): Promise<void> {
    const src = await this.getPrivate(fromKey);
    if (!src) throw new Error(`Source missing: ${fromKey}`);
    await this.putPrivate(toKey, src.body, src.contentType ?? "application/octet-stream");
  }

  async deletePrivate(key: string): Promise<void> {
    const filePath = this.privatePath(key);
    await fs.rm(filePath, { force: true });
    await fs.rm(this.metaPath(filePath), { force: true });
  }

  async deletePrivatePrefix(prefix: string): Promise<number> {
    const keys = await this.listPrivatePrefix(prefix);
    for (const key of keys) await this.deletePrivate(key);
    return keys.length;
  }

  private async walk(dir: string, base: string): Promise<string[]> {
    const out: string[] = [];
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return out;
    }
    for (const ent of entries) {
      if (ent.name.endsWith(".meta.json")) continue;
      const full = path.join(dir, ent.name);
      const rel = path.join(base, ent.name).replace(/\\/g, "/");
      if (ent.isDirectory()) out.push(...(await this.walk(full, rel)));
      else out.push(rel);
    }
    return out;
  }

  async listPrivatePrefix(prefix: string): Promise<string[]> {
    const root = path.join(this.root, "private");
    const all = await this.walk(root, "");
    return all.filter((k) => k.startsWith(prefix));
  }

  async listPublicPrefix(prefix: string): Promise<string[]> {
    const root = path.join(this.root, "public");
    const all = await this.walk(root, "");
    return all.filter((k) => k.startsWith(prefix));
  }

  async createPresignedPost(input: {
    key: string;
    contentType: string;
    maxBytes: number;
    expiresSeconds: number;
  }): Promise<{ url: string; fields: Record<string, string> }> {
    const token = randomBytes(16).toString("hex");
    const ticketKey = `uploads/tickets/${token}.json`;
    await this.putPrivate(
      ticketKey,
      JSON.stringify({
        key: input.key,
        contentType: input.contentType,
        maxBytes: input.maxBytes,
        expiresAt: Date.now() + input.expiresSeconds * 1000,
      }),
      "application/json",
    );
    return {
      url: `/api/uploads/local`,
      fields: {
        ticket: token,
        key: input.key,
        "Content-Type": input.contentType,
      },
    };
  }

  async getPresignedGetUrl(key: string, expiresSeconds: number): Promise<string> {
    const token = randomBytes(12).toString("hex");
    const ticketKey = `uploads/get-tickets/${token}.json`;
    await this.putPrivate(
      ticketKey,
      JSON.stringify({
        key,
        expiresAt: Date.now() + expiresSeconds * 1000,
      }),
      "application/json",
    );
    return `/api/uploads/local-get?ticket=${token}`;
  }
}
