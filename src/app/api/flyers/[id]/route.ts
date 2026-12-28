import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth/admin";
import { deleteOrArchiveFlyer } from "@/lib/flyers/lifecycle";
import { createAdminClient } from "@/lib/supabase/admin";

const FlyerIdSchema = z.string().uuid();

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser();
  if (auth.status === "unconfigured") {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }
  if (auth.status === "unauthenticated") {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }
  if (auth.status === "forbidden") {
    return NextResponse.json(
      { error: "Forbidden: admin access required." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const parsedId = FlyerIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Invalid flyer ID. Expected a valid UUID." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 }
    );
  }

  const result = await deleteOrArchiveFlyer(admin, parsedId.data);
  if (!result.ok) {
    if (result.reason === "not_found") {
      return NextResponse.json({ error: "Flyer not found." }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Failed to remove flyer." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { ok: true, action: result.action, flyerId: result.flyerId },
    { status: 200 }
  );
}
