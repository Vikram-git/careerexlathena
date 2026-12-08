import { NextResponse } from "next/server";
import { findApplicationById } from "@/lib/applications/submit";
import { getSession, requireRole } from "@/lib/auth/session";
import { getObjectStore } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

type AppFile = { kind?: string; key?: string; fileName?: string };

export async function GET(_req: Request, ctx: Ctx) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    requireRole(session, ["admin", "recruiter"]);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await ctx.params;
  const found = await findApplicationById(id);
  if (!found) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const app = { ...found.application } as Record<string, unknown>;
  delete app.tokenHash;

  const documents = (app.documents ?? {}) as {
    coverLetterText?: string;
    files?: AppFile[];
  };
  const store = getObjectStore();
  const files = await Promise.all(
    (documents.files ?? []).map(async (f) => {
      let url: string | undefined;
      if (f.key) {
        url = await store
          .getPresignedGetUrl(f.key, 60 * 60)
          .catch(() => undefined);
      }
      return {
        kind: f.kind ?? "file",
        fileName: f.fileName ?? "file",
        key: f.key,
        url,
      };
    }),
  );

  const resume = files.find((f) => f.kind === "resume");

  return NextResponse.json({
    applicationId: id,
    status: found.status,
    application: {
      ...app,
      documents: {
        coverLetterText: documents.coverLetterText,
        files,
      },
    },
    resumeUrl: resume?.url,
    resumeFileName: resume?.fileName,
  });
}
