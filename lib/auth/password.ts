const opts = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

async function argon() {
  // Dynamic import keeps native binding off the instrumentation/edge graph.
  return import("@node-rs/argon2");
}

export async function hashPassword(password: string): Promise<string> {
  const { hash } = await argon();
  return hash(password, opts);
}

export async function verifyPassword(
  hashValue: string,
  password: string,
): Promise<boolean> {
  try {
    const { verify } = await argon();
    return await verify(hashValue, password, opts);
  } catch {
    return false;
  }
}
