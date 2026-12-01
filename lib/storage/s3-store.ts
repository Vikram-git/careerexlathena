import {
  CopyObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { StorageConfig } from "./config";
import type {
  ConditionalPut,
  GetResult,
  HeadResult,
  ObjectStore,
  PutResult,
} from "./types";

async function streamToBuffer(
  body: { transformToByteArray?: () => Promise<Uint8Array> } | undefined,
): Promise<Buffer> {
  if (!body?.transformToByteArray) return Buffer.alloc(0);
  return Buffer.from(await body.transformToByteArray());
}

export class S3ObjectStore implements ObjectStore {
  private readonly client: S3Client;
  private readonly publicBucket: string;
  private readonly privateBucket: string;

  constructor(cfg: StorageConfig) {
    this.client = new S3Client({ region: cfg.AWS_REGION });
    this.publicBucket = cfg.CAREERS_PUBLIC_BUCKET!;
    this.privateBucket = cfg.CAREERS_PRIVATE_BUCKET!;
  }

  async putPrivate(
    key: string,
    body: Buffer | string,
    contentType: string,
    conditional?: ConditionalPut,
  ): Promise<PutResult> {
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body, "utf8");
    const res = await this.client.send(
      new PutObjectCommand({
        Bucket: this.privateBucket,
        Key: key,
        Body: buf,
        ContentType: contentType,
        ...(conditional && "ifNoneMatch" in conditional
          ? { IfNoneMatch: "*" }
          : {}),
        ...(conditional && "ifMatch" in conditional
          ? { IfMatch: conditional.ifMatch }
          : {}),
      }),
    );
    return { key, etag: res.ETag };
  }

  async putPublic(
    key: string,
    body: Buffer | string,
    contentType: string,
  ): Promise<PutResult> {
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body, "utf8");
    const res = await this.client.send(
      new PutObjectCommand({
        Bucket: this.publicBucket,
        Key: key,
        Body: buf,
        ContentType: contentType,
        CacheControl: "public, max-age=60",
      }),
    );
    return { key, etag: res.ETag };
  }

  async getPrivate(key: string): Promise<GetResult | null> {
    try {
      const res = await this.client.send(
        new GetObjectCommand({ Bucket: this.privateBucket, Key: key }),
      );
      return {
        key,
        body: await streamToBuffer(res.Body as { transformToByteArray?: () => Promise<Uint8Array> }),
        contentType: res.ContentType,
        etag: res.ETag,
      };
    } catch {
      return null;
    }
  }

  async getPublic(key: string): Promise<GetResult | null> {
    try {
      const res = await this.client.send(
        new GetObjectCommand({ Bucket: this.publicBucket, Key: key }),
      );
      return {
        key,
        body: await streamToBuffer(res.Body as { transformToByteArray?: () => Promise<Uint8Array> }),
        contentType: res.ContentType,
        etag: res.ETag,
      };
    } catch {
      return null;
    }
  }

  async headPrivate(key: string): Promise<HeadResult | null> {
    try {
      const res = await this.client.send(
        new HeadObjectCommand({ Bucket: this.privateBucket, Key: key }),
      );
      return {
        key,
        contentType: res.ContentType,
        contentLength: res.ContentLength,
        etag: res.ETag,
      };
    } catch {
      return null;
    }
  }

  async copyPrivate(fromKey: string, toKey: string): Promise<void> {
    await this.client.send(
      new CopyObjectCommand({
        Bucket: this.privateBucket,
        CopySource: `${this.privateBucket}/${fromKey}`,
        Key: toKey,
      }),
    );
  }

  async deletePrivate(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.privateBucket, Key: key }),
    );
  }

  async deletePrivatePrefix(prefix: string): Promise<number> {
    const keys = await this.listPrivatePrefix(prefix);
    for (let i = 0; i < keys.length; i += 1000) {
      const chunk = keys.slice(i, i + 1000);
      if (!chunk.length) continue;
      await this.client.send(
        new DeleteObjectsCommand({
          Bucket: this.privateBucket,
          Delete: { Objects: chunk.map((Key) => ({ Key })) },
        }),
      );
    }
    return keys.length;
  }

  async listPrivatePrefix(prefix: string): Promise<string[]> {
    const keys: string[] = [];
    let token: string | undefined;
    do {
      const res = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.privateBucket,
          Prefix: prefix,
          ContinuationToken: token,
        }),
      );
      for (const obj of res.Contents ?? []) {
        if (obj.Key) keys.push(obj.Key);
      }
      token = res.IsTruncated ? res.NextContinuationToken : undefined;
    } while (token);
    return keys;
  }

  async listPublicPrefix(prefix: string): Promise<string[]> {
    const keys: string[] = [];
    let token: string | undefined;
    do {
      const res = await this.client.send(
        new ListObjectsV2Command({
          Bucket: this.publicBucket,
          Prefix: prefix,
          ContinuationToken: token,
        }),
      );
      for (const obj of res.Contents ?? []) {
        if (obj.Key) keys.push(obj.Key);
      }
      token = res.IsTruncated ? res.NextContinuationToken : undefined;
    } while (token);
    return keys;
  }

  async createPresignedPost(input: {
    key: string;
    contentType: string;
    maxBytes: number;
    expiresSeconds: number;
  }): Promise<{ url: string; fields: Record<string, string> }> {
    const { url, fields } = await createPresignedPost(this.client, {
      Bucket: this.privateBucket,
      Key: input.key,
      Expires: input.expiresSeconds,
      Conditions: [
        ["content-length-range", 1, input.maxBytes],
        ["eq", "$Content-Type", input.contentType],
      ],
      Fields: {
        "Content-Type": input.contentType,
      },
    });
    return { url, fields };
  }

  async getPresignedGetUrl(key: string, expiresSeconds: number): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.privateBucket, Key: key }),
      { expiresIn: expiresSeconds },
    );
  }
}
