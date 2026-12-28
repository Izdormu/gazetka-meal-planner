export const FLYER_UPLOADS_BUCKET = "flyer-uploads";
export const MAX_PDF_UPLOAD_BYTES = 40 * 1024 * 1024;
export const STORAGE_PDF_PATH_REGEX =
  /^uploads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/i;

export const MIN_FLYER_FILES = 1;
export const MAX_FLYER_FILES = 5;
export const MAX_FLYER_FILE_SIZE_BYTES = 4 * 1024 * 1024;
export const MAX_TOTAL_UPLOAD_BYTES = 4 * 1024 * 1024;

export const ALLOWED_FLYER_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ALLOWED_FLYER_ACCEPT = ALLOWED_FLYER_MIME_TYPES.join(",");
export const ALLOWED_IMAGE_ACCEPT = ALLOWED_IMAGE_MIME_TYPES.join(",");
export const ALLOWED_PDF_ACCEPT = "application/pdf,.pdf";

export type FlyerFileValidationErrorCode =
  | "too_few"
  | "too_many"
  | "invalid_type"
  | "file_too_large"
  | "total_too_large";

export type FlyerFileValidationResult =
  | { ok: true }
  | {
      ok: false;
      code: FlyerFileValidationErrorCode;
      fileName?: string;
    };

export type PdfFileValidationResult =
  | { ok: true }
  | { ok: false; code: "invalid_type" | "file_too_large" };

export function validateWholePdfFile(file: {
  name: string;
  type: string;
  size: number;
}): PdfFileValidationResult {
  const isPdfMime = file.type === "application/pdf";
  const isPdfExt = file.name.toLowerCase().endsWith(".pdf");

  if (!isPdfMime && !(file.type === "" && isPdfExt)) {
    return { ok: false, code: "invalid_type" };
  }

  if (file.size <= 0 || file.size > MAX_PDF_UPLOAD_BYTES) {
    return { ok: false, code: "file_too_large" };
  }

  return { ok: true };
}

export function validateFlyerFiles(
  files: readonly { name: string; type: string; size: number }[]
): FlyerFileValidationResult {
  if (files.length < MIN_FLYER_FILES) {
    return { ok: false, code: "too_few" };
  }

  if (files.length > MAX_FLYER_FILES) {
    return { ok: false, code: "too_many" };
  }

  let totalBytes = 0;

  for (const file of files) {
    if (
      !ALLOWED_FLYER_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_FLYER_MIME_TYPES)[number]
      )
    ) {
      return { ok: false, code: "invalid_type", fileName: file.name };
    }

    if (file.size <= 0 || file.size > MAX_FLYER_FILE_SIZE_BYTES) {
      return { ok: false, code: "file_too_large", fileName: file.name };
    }

    totalBytes += file.size;
  }

  if (totalBytes > MAX_TOTAL_UPLOAD_BYTES) {
    return { ok: false, code: "total_too_large" };
  }

  return { ok: true };
}
