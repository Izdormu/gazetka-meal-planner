import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth/admin";
import {
  deleteOrArchiveFlyer,
  getWarsawTodayIso,
} from "@/lib/flyers/lifecycle";
import { UpdateFlyerDatesSchema } from "@/lib/schemas";
import { createAdminClient } from "@/lib/supabase/admin";

const FlyerIdSchema = z.string().uuid();

function authFailureResponse(
  status: "unconfigured" | "unauthenticated" | "forbidden"
) {
  if (status === "unconfigured") {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }
  if (status === "unauthenticated") {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }
  return NextResponse.json(
    { error: "Forbidden: admin access required." },
    { status: 403 }
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser();
  if (auth.status !== "authorized") {
    return authFailureResponse(auth.status);
  }

  const { id } = await context.params;
  const parsedId = FlyerIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Invalid flyer ID. Expected a valid UUID." },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsedDates = UpdateFlyerDatesSchema.safeParse(body);
  if (!parsedDates.success) {
    return NextResponse.json(
      {
        error: "Invalid flyer store or dates.",
        issues: parsedDates.error.flatten(),
      },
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

  const updatePayload: {
    valid_from: string;
    valid_to: string;
    store?: "biedronka" | "lidl";
    updated_at: string;
  } = {
    valid_from: parsedDates.data.valid_from,
    valid_to: parsedDates.data.valid_to,
    updated_at: new Date().toISOString(),
  };

  if (parsedDates.data.store) {
    updatePayload.store = parsedDates.data.store;
  }

  const { data: updated, error: updateError } = await admin
    .from("flyers")
    .update(updatePayload)
    .eq("id", parsedId.data)
    .select("id, store, valid_from, valid_to, status, created_at")
    .maybeSingle();

  if (updateError) {
    console.error("[flyers/patch] Failed to update flyer:", updateError);
    return NextResponse.json(
      { error: "Failed to update flyer." },
      { status: 500 }
    );
  }

  if (!updated) {
    return NextResponse.json({ error: "Flyer not found." }, { status: 404 });
  }

  const todayIso = getWarsawTodayIso();
  return NextResponse.json(
    {
      ok: true,
      flyer: {
        ...updated,
        is_expired: updated.valid_to < todayIso,
      },
    },
    { status: 200 }
  );
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser();
  if (auth.status !== "authorized") {
    return authFailureResponse(auth.status);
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
