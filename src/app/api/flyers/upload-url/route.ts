import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminUser } from "@/lib/auth/admin";
import {
  FLYER_UPLOADS_BUCKET,
  MAX_PDF_UPLOAD_BYTES,
} from "@/lib/flyer-upload";
import { createAdminClient } from "@/lib/supabase/admin";

const UploadUrlRequestSchema = z
  .object({
    fileName: z.string().trim().min(1).max(255),
    fileSize: z.number().int().positive().max(MAX_PDF_UPLOAD_BYTES),
    mimeType: z.string().trim().optional(),
  })
  .refine(
    (data) =>
      data.mimeType === "application/pdf" ||
      data.fileName.toLowerCase().endsWith(".pdf"),
    {
      message: "Only PDF files are allowed.",
      path: ["fileName"],
    }
  );

export async function POST(request: Request) {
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = UploadUrlRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid PDF upload metadata.",
        issues: parsed.error.flatten(),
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

  // Ensure the private temporary bucket exists.
  const { error: getBucketError } =
    await admin.storage.getBucket(FLYER_UPLOADS_BUCKET);

  if (getBucketError) {
    const { error: createBucketError } = await admin.storage.createBucket(
      FLYER_UPLOADS_BUCKET,
      {
        public: false,
        fileSizeLimit: MAX_PDF_UPLOAD_BYTES,
        allowedMimeTypes: ["application/pdf"],
      }
    );

    if (
      createBucketError &&
      !createBucketError.message.toLowerCase().includes("already exists")
    ) {
      console.error(
        "[flyers/upload-url] Failed to ensure storage bucket:",
        createBucketError
      );
      return NextResponse.json(
        { error: "Failed to prepare upload storage bucket." },
        { status: 500 }
      );
    }
  }

  const storagePath = `uploads/${crypto.randomUUID()}.pdf`;
  const { data, error: signError } = await admin.storage
    .from(FLYER_UPLOADS_BUCKET)
    .createSignedUploadUrl(storagePath);

  if (signError || !data) {
    console.error(
      "[flyers/upload-url] Failed to create signed upload URL:",
      signError
    );
    return NextResponse.json(
      { error: "Failed to create signed upload URL." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    bucket: FLYER_UPLOADS_BUCKET,
    storagePath: data.path,
    token: data.token,
    signedUrl: data.signedUrl,
  });
}
