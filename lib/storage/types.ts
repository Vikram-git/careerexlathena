export type PutResult = {
  key: string;
  etag?: string;
};

export type GetResult = {
  key: string;
  body: Buffer;
  contentType?: string;
  etag?: string;
};

export type HeadResult = {
  key: string;
  contentType?: string;
  contentLength?: number;
  etag?: string;
};

export type ConditionalPut =
  | { ifNoneMatch: "*" }
  | { ifMatch: string };

export interface ObjectStore {
  putPrivate(
    key: string,
    body: Buffer | string,
    contentType: string,
    conditional?: ConditionalPut,
  ): Promise<PutResult>;
  putPublic(
    key: string,
    body: Buffer | string,
    contentType: string,
  ): Promise<PutResult>;
  getPrivate(key: string): Promise<GetResult | null>;
  headPrivate(key: string): Promise<HeadResult | null>;
  copyPrivate(fromKey: string, toKey: string): Promise<void>;
  deletePrivate(key: string): Promise<void>;
  deletePrivatePrefix(prefix: string): Promise<number>;
  listPrivatePrefix(prefix: string): Promise<string[]>;
  listPublicPrefix(prefix: string): Promise<string[]>;
  getPublic(key: string): Promise<GetResult | null>;
  createPresignedPost(input: {
    key: string;
    contentType: string;
    maxBytes: number;
    expiresSeconds: number;
  }): Promise<{
    url: string;
    fields: Record<string, string>;
  }>;
  getPresignedGetUrl(key: string, expiresSeconds: number): Promise<string>;
}
