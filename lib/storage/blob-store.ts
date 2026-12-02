import { createHmac, randomBytes } from "node:crypto";
import { del, get, head, list, put } from "@vercel/blob";
import type {
  ConditionalPut,
  GetResult,
  HeadResult,
  ObjectStore,
  PutResult,
} from "./types";

/**
 * Durable ObjectStore for Vercel using private Blob storage.
 * Keys are namespaced under careers/{private|public}/…
 * Presigned uploads reuse the local multipart ticket endpoints.
 */
export class BlobObjectStore implements ObjectStore {
  private token() {
    const t = process.env.BLOB_READ_WRITE_TOKEN;
    if (!t) throw new Error("BLOB_READ_WRITE_TOKEN is not set");
    return t;
  }

  private privatePath(key: string) {
    return `careers/private/${key}`;
  }

  private publicPath(key: string) {
    return `careers/public/${key}`;
  }

  private metaPath(pathname: string) {
    return `${pathname}.meta.json`;
  }

  private etagFor(buf: Buffer): string {
    return `"${createHmac("sha1", "blob").update(buf).digest("hex")}"`;
  }

  private async putPath(
    pathname: string,
    body: Buffer | string,
    contentType: string,
  ): Promise<{ etag: string }> {
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body, "utf8");
    const etag = this.etagFor(buf);
    const token = this.token();
    await put(pathname, buf, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType,
      token,
    });
    await put(
      this.metaPath(pathname),
      JSON.stringify({ contentType, etag, contentLength: buf.length }),
      {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "application/json",
        token,
      },
    );
    return { etag };
  }

  private async readMeta(
    pathname: string,
  ): Promise<Record<string, unknown> | null> {
    try {
      const got = await get(this.metaPath(pathname), {
        access: "private",
        token: this.token(),
        useCache: false,
      });
      if (!got?.stream) return null;
      const text = await new Response(got.stream).text();
      return JSON.parse(text) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  private async getPath(pathname: string): Promise<GetResult | null> {
    try {
      const token = this.token();
      const got = await get(pathname, {
        access: "private",
        token,
        useCache: false,
      });
      if (!got?.stream) return null;
      const ab = await new Response(got.stream).arrayBuffer();
      const body = Buffer.from(ab);
      const meta = await this.readMeta(pathname);
      const info = await head(pathname, { token }).catch(() => null);
      return {
        key: pathname,
        body,
        contentType:
          (meta?.contentType as string | undefined) ??
          info?.contentType ??
          undefined,
        etag: (meta?.etag as string | undefined) ?? info?.etag ?? undefined,
      };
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
    const pathname = this.privatePath(key);
    const existing = await this.headPrivate(key);
    if (conditional && "ifNoneMatch" in conditional && existing) {
      const err = new Error("Precondition failed: object exists") as Error & {
        name: string;
      };
      err.name = "PreconditionFailed";
      throw err;
    }
    if (conditional && "ifMatch" in conditional) {
      if (!existing || existing.etag !== conditional.ifMatch) {
        const err = new Error("Precondition failed: etag mismatch") as Error & {
          name: string;
        };
        err.name = "PreconditionFailed";
        throw err;
      }
    }
    const { etag } = await this.putPath(pathname, body, contentType);
    return { key, etag };
  }

  async putPublic(
    key: string,
    body: Buffer | string,
    contentType: string,
  ): Promise<PutResult> {
    const { etag } = await this.putPath(this.publicPath(key), body, contentType);
    return { key, etag };
  }

  async getPrivate(key: string): Promise<GetResult | null> {
    const got = await this.getPath(this.privatePath(key));
    if (!got) return null;
    return { ...got, key };
  }

  async getPublic(key: string): Promise<GetResult | null> {
    const got = await this.getPath(this.publicPath(key));
    if (!got) return null;
    return { ...got, key };
  }

  async headPrivate(key: string): Promise<HeadResult | null> {
    try {
      const pathname = this.privatePath(key);
      const info = await head(pathname, { token: this.token() });
      const meta = await this.readMeta(pathname);
      return {
        key,
        contentLength:
          (meta?.contentLength as number | undefined) ?? info.size,
        contentType:
          (meta?.contentType as string | undefined) ?? info.contentType,
        etag: (meta?.etag as string | undefined) ?? info.etag ?? undefined,
      };
    } catch {
      return null;
    }
  }

  async copyPrivate(fromKey: string, toKey: string): Promise<void> {
    const src = await this.getPrivate(fromKey);
    if (!src) throw new Error(`Source missing: ${fromKey}`);
    await this.putPrivate(
      toKey,
      src.body,
      src.contentType ?? "application/octet-stream",
    );
  }

  async deletePrivate(key: string): Promise<void> {
    const pathname = this.privatePath(key);
    await del([pathname, this.metaPath(pathname)], {
      token: this.token(),
    }).catch(() => undefined);
  }

  async deletePrivatePrefix(prefix: string): Promise<number> {
    const keys = await this.listPrivatePrefix(prefix);
    for (const key of keys) await this.deletePrivate(key);
    return keys.length;
  }

  private async listPrefix(
    root: "private" | "public",
    prefix: string,
  ): Promise<string[]> {
    const out: string[] = [];
    let cursor: string | undefined;
    const base = `careers/${root}/`;
    do {
      const page = await list({
        prefix: `${base}${prefix}`,
        cursor,
        token: this.token(),
      });
      for (const blob of page.blobs) {
        if (blob.pathname.endsWith(".meta.json")) continue;
        if (!blob.pathname.startsWith(base)) continue;
        out.push(blob.pathname.slice(base.length));
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return out;
  }

  async listPrivatePrefix(prefix: string): Promise<string[]> {
    return this.listPrefix("private", prefix);
  }

  async listPublicPrefix(prefix: string): Promise<string[]> {
    return this.listPrefix("public", prefix);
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

  async getPresignedGetUrl(
    key: string,
    expiresSeconds: number,
  ): Promise<string> {
    const ticket = randomBytes(12).toString("hex");
    const ticketKey = `uploads/get-tickets/${ticket}.json`;
    await this.putPrivate(
      ticketKey,
      JSON.stringify({
        key,
        expiresAt: Date.now() + expiresSeconds * 1000,
      }),
      "application/json",
    );
    return `/api/uploads/local-get?ticket=${ticket}`;
  }
}
