import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getProfile } from "@/lib/auth/users";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const profile = await getProfile(session.userId);
  return NextResponse.json({ user: session, profile });
}
