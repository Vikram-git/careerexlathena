import { NextResponse } from "next/server";
import { getObjectStore } from "@/lib/storage";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const ticket = url.searchParams.get("ticket");
  if (!ticket) {
    return NextResponse.json({ error: "Missing ticket" }, { status: 400 });
  }
  const store = getObjectStore();
  const ticketObj = await store.getPrivate(`uploads/get-tickets/${ticket}.json`);
  if (!ticketObj) {
    return NextResponse.json({ error: "Invalid ticket" }, { status: 403 });
  }
  const data = JSON.parse(ticketObj.body.toString("utf8")) as {
    key: string;
    expiresAt: number;
  };
  if (Date.now() > data.expiresAt) {
    return NextResponse.json({ error: "Expired" }, { status: 403 });
  }
  const obj = await store.getPrivate(data.key);
  if (!obj) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return new NextResponse(new Uint8Array(obj.body), {
    headers: {
      "Content-Type": obj.contentType ?? "application/octet-stream",
      "Cache-Control": "private, no-store",
    },
  });
}
