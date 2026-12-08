import { getObjectStore } from "@/lib/storage";
import { emailIndexKey, newId, sha256Hex } from "./crypto-id";
import { hashPassword, verifyPassword } from "./password";
import type { Role } from "./session";

export type UserAccount = {
  userId: string;
  email: string;
  passwordHash: string;
  role: Role;
  name: string;
  emailVerified: boolean;
  createdAt: string;
  failedLogins: number;
  lockedUntil?: string;
};

export type UserProfile = {
  userId: string;
  phone?: string;
  location?: string;
  linkedin?: string;
  github?: string;
  portfolio?: string;
  skills?: string[];
  experienceYears?: number;
  experienceMonths?: number;
  updatedAt: string;
};

function accountKey(userId: string) {
  return `users/${userId}/account.json`;
}
function profileKey(userId: string) {
  return `users/${userId}/profile.json`;
}

export async function findUserIdByEmail(email: string): Promise<string | null> {
  const store = getObjectStore();
  const idx = await store.getPrivate(emailIndexKey(email));
  if (!idx) return null;
  try {
    const parsed = JSON.parse(idx.body.toString("utf8")) as { userId?: string };
    return parsed.userId ?? null;
  } catch {
    return null;
  }
}

export async function getAccount(
  userId: string,
): Promise<UserAccount | null> {
  const store = getObjectStore();
  const obj = await store.getPrivate(accountKey(userId));
  if (!obj) return null;
  return JSON.parse(obj.body.toString("utf8")) as UserAccount;
}

export async function getProfile(
  userId: string,
): Promise<UserProfile | null> {
  const store = getObjectStore();
  const obj = await store.getPrivate(profileKey(userId));
  if (!obj) return null;
  return JSON.parse(obj.body.toString("utf8")) as UserProfile;
}

export async function registerUser(input: {
  email: string;
  password: string;
  name: string;
  role?: Role;
}): Promise<UserAccount> {
  const email = input.email.trim().toLowerCase();
  const store = getObjectStore();
  const userId = newId("usr");
  const now = new Date().toISOString();
  const account: UserAccount = {
    userId,
    email,
    passwordHash: await hashPassword(input.password),
    role: input.role ?? "candidate",
    name: input.name.trim(),
    emailVerified: process.env.NODE_ENV !== "production",
    createdAt: now,
    failedLogins: 0,
  };

  try {
    await store.putPrivate(
      emailIndexKey(email),
      JSON.stringify({ userId, email, createdAt: now }),
      "application/json",
      { ifNoneMatch: "*" },
    );
  } catch (e) {
    if (
      e instanceof Error &&
      (e.name === "PreconditionFailed" || /exists|Precondition|EEXIST/i.test(e.message))
    ) {
      const err = new Error("Email already registered") as Error & {
        status: number;
      };
      err.status = 409;
      throw err;
    }
    throw e;
  }

  await store.putPrivate(
    accountKey(userId),
    JSON.stringify(account),
    "application/json",
  );
  await store.putPrivate(
    profileKey(userId),
    JSON.stringify({
      userId,
      updatedAt: now,
      skills: [],
    } satisfies UserProfile),
    "application/json",
  );
  return account;
}

export async function authenticate(
  email: string,
  password: string,
): Promise<UserAccount> {
  const userId = await findUserIdByEmail(email);
  if (!userId) {
    const err = new Error("Invalid email or password") as Error & {
      status: number;
    };
    err.status = 401;
    throw err;
  }
  const account = await getAccount(userId);
  if (!account) {
    const err = new Error("Invalid email or password") as Error & {
      status: number;
    };
    err.status = 401;
    throw err;
  }
  if (account.lockedUntil && Date.parse(account.lockedUntil) > Date.now()) {
    const err = new Error("Account temporarily locked") as Error & {
      status: number;
    };
    err.status = 429;
    throw err;
  }
  const ok = await verifyPassword(account.passwordHash, password);
  const store = getObjectStore();
  if (!ok) {
    account.failedLogins += 1;
    if (account.failedLogins >= 5) {
      account.lockedUntil = new Date(Date.now() + 15 * 60_000).toISOString();
      account.failedLogins = 0;
    }
    await store.putPrivate(
      accountKey(account.userId),
      JSON.stringify(account),
      "application/json",
    );
    const err = new Error("Invalid email or password") as Error & {
      status: number;
    };
    err.status = 401;
    throw err;
  }
  account.failedLogins = 0;
  account.lockedUntil = undefined;
  await store.putPrivate(
    accountKey(account.userId),
    JSON.stringify(account),
    "application/json",
  );
  return account;
}

export async function saveProfile(
  userId: string,
  patch: Partial<UserProfile>,
): Promise<UserProfile> {
  const current =
    (await getProfile(userId)) ??
    ({ userId, skills: [], updatedAt: new Date().toISOString() } as UserProfile);
  const next: UserProfile = {
    ...current,
    ...patch,
    userId,
    updatedAt: new Date().toISOString(),
  };
  const store = getObjectStore();
  await store.putPrivate(profileKey(userId), JSON.stringify(next), "application/json");
  return next;
}

export async function ensureSeedAdmin(): Promise<void> {
  const email = "admin@exlathena.com";
  const existing = await findUserIdByEmail(email);
  if (existing) return;
  await registerUser({
    email,
    password: "AdminDemo!234",
    name: "ExlAthena Admin",
    role: "admin",
  });
}

export { sha256Hex };
