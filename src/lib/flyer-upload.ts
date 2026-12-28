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

export const ALLOWED_FLYER_ACCEPT = ALLOWED_FLYER_MIME_TYPES.join(",");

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
