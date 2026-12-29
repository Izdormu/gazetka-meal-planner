import { NextResponse } from "next/server";
import { createPartFromUri, type GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  createGeminiClient,
  generateContentSingleModel,
  generateContentWithFallback,
  resolveTaskCascadeCandidates,
} from "@/lib/ai/gemini";
import { logAiUsage } from "@/lib/ai-usage";
import { requireAdminUser } from "@/lib/auth/admin";
import {
  FLYER_UPLOADS_BUCKET,
  MAX_PDF_UPLOAD_BYTES,
  STORAGE_PDF_PATH_REGEX,
  validateFlyerFiles,
} from "@/lib/flyer-upload";
import {
  fetchRemotePdfSafely,
  hasPdfMagicBytes,
  type RemotePdfFetchErrorCode,
} from "@/lib/flyers/pdf-fetch";
import { getDictionary } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";
import type { Dictionary } from "@/lib/i18n/types";
import { ParsedFlyerResponseSchema, StoreSlugSchema } from "@/lib/schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import type { StoreSlug } from "@/types/database";

export const maxDuration = 60;

const GeminiFileRefSchema = z.object({
  name: z.string().regex(/^files\/[a-zA-Z0-9._-]+$/),
  uri: z
    .string()
    .url()
    .refine(
      (u) => u.startsWith("https://generativelanguage.googleapis.com/"),
      {
        message: "Invalid Gemini file URI.",
      }
    ),
  mimeType: z.string().min(1).max(100),
});

type GeminiFileRef = z.infer<typeof GeminiFileRefSchema>;

const SingleAttemptFields = {
  singleAttempt: z.boolean().optional(),
  skipModels: z.array(z.string().trim().min(1).max(120)).max(10).optional(),
  fallbackOffset: z.number().int().min(0).max(10).optional(),
  geminiFile: GeminiFileRefSchema.optional(),
};

const ParseJsonRequestSchema = z.union([
  z.object({
    store: StoreSlugSchema,
    storagePath: z.string().regex(STORAGE_PDF_PATH_REGEX),
    ...SingleAttemptFields,
  }),
  z.object({
    store: StoreSlugSchema,
    pdfUrl: z.string().trim().url(),
    ...SingleAttemptFields,
  }),
]);

const FLYER_RESPONSE_JSON_SCHEMA = {
  type: "object",
  properties: {
    deals: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          category: { type: "string" },
          package_weight_g: { type: "integer" },
          promo_price_pln: { type: "number" },
          regular_price_pln: { type: ["number", "null"] },
          promo_condition: { type: ["string", "null"] },
          macros_per_100g: {
            type: "object",
            properties: {
              kcal: { type: "number" },
              protein: { type: "number" },
              fat: { type: "number" },
              carbs: { type: "number" },
            },
            required: ["kcal", "protein", "fat", "carbs"],
          },
        },
        required: [
          "name",
          "category",
          "package_weight_g",
          "promo_price_pln",
          "regular_price_pln",
          "promo_condition",
          "macros_per_100g",
        ],
      },
    },
  },
  required: ["deals"],
} as const;

function buildFlyerPrompt(store: StoreSlug, isPdf: boolean): string {
  const storeLabel = store === "biedronka" ? "Biedronka" : "Lidl";
  return [
    `You are a structured grocery flyer parser for the Polish retail store ${storeLabel}.`,
    isPdf
      ? "Scan ALL pages of the attached multi-page PDF flyer. SKIP every non-food page or section (clothes, footwear, homeware, kitchen appliances, furniture, garden, DIY/tools, toys, cosmetics, hygiene, cleaning chemicals, laundry detergents, pet food, flowers, plants)."
      : "Extract all edible food and drink promotional deals visible in the attached flyer image(s).",
    "Extract ONLY edible food and beverage deals suitable for meal planning (meat, poultry, fish, dairy, eggs, produce, bread, grains, pasta, sauces, canned goods, frozen foods, healthy snacks, pantry items).",
    "Skip non-food items strictly — never include clothes, tools, homeware, chemicals, cosmetics, toys, pet food, or flowers.",
    "Rules for each extracted deal:",
    "- name: concise Polish product name (include key descriptors like 'Pierś z kurczaka' or 'Skyr naturalny').",
    "- category: short Polish grocery aisle category (e.g. 'Warzywa i owoce', 'Mięso i ryby', 'Nabiał i jaja', 'Pieczywo', 'Produkty sypkie', 'Napoje', 'Mrożonki').",
    "- package_weight_g: positive integer grams for one retail package (convert kg to g, l to g/ml 1:1 estimate, pieces to realistic gram weight).",
    "- promo_price_pln: numeric promotional price per package in PLN.",
    "- regular_price_pln: numeric regular/crossed-out price per package in PLN, or null if not shown.",
    "- promo_condition: short Polish condition string (e.g. 'z kartą Moja Biedronka', 'przy zakupie 2 szt.', '2+1 gratis', 'Lidl Plus') or null if unconditional.",
    "- macros_per_100g: realistic estimated nutrition per 100g as { kcal, protein, fat, carbs } (non-negative numbers).",
    "Return valid JSON matching the requested schema.",
  ].join("\n");
}

function mapRemotePdfError(
  code: RemotePdfFetchErrorCode,
  dict: Dictionary
): string {
  switch (code) {
    case "invalid_url":
      return dict.adminFlyers.errors.invalidPdfUrl;
    case "unsafe_url":
      return dict.adminFlyers.errors.urlBlocked;
    case "html_returned":
      return dict.adminFlyers.errors.urlReturnedHtml;
    case "not_pdf":
      return dict.adminFlyers.errors.urlNotPdf;
    case "too_large":
      return dict.adminFlyers.errors.pdfTooLarge;
    case "fetch_failed":
      return dict.adminFlyers.errors.urlFetchFailed;
  }
}

export type ParseFailureCode =
  | "overloaded"
  | "rate_limited"
  | "not_found"
  | "timeout"
  | "invalid_output"
  | "error";

function classifyParseError(
  err: unknown,
  dict: Dictionary
): { status: number; message: string; failureCode: ParseFailureCode } {
  const message = err instanceof Error ? err.message : String(err);
  const statusCode =
    err && typeof err === "object" && "status" in err
      ? Number((err as { status?: unknown }).status)
      : Number.NaN;

  if (
    statusCode === 503 ||
    /\b503\b|UNAVAILABLE|high demand/i.test(message)
  ) {
    return {
      status: 503,
      message: dict.adminFlyers.errors.aiOverloaded,
      failureCode: "overloaded",
    };
  }

  if (
    statusCode === 429 ||
    /\b429\b|RESOURCE_EXHAUSTED|quota/i.test(message)
  ) {
    return {
      status: 429,
      message: dict.adminFlyers.errors.aiOverloaded,
      failureCode: "rate_limited",
    };
  }

  if (statusCode === 404 || /\b404\b|NOT_FOUND/i.test(message)) {
    return {
      status: 502,
      message: dict.adminFlyers.errors.parseFailed,
      failureCode: "not_found",
    };
  }

  if (
    (err instanceof Error && err.name === "AbortError") ||
    /aborted|timed out|timeout/i.test(message)
  ) {
    return {
      status: 504,
      message: dict.adminFlyers.errors.parseTimeout,
      failureCode: "timeout",
    };
  }

  return {
    status: 500,
    message: dict.adminFlyers.errors.parseFailed,
    failureCode: "error",
  };
}

function validateAndRespondDeals(
  rawText: string | undefined,
  options?: {
    model?: string;
    nextModel?: string | null;
    elapsedSec?: number;
    geminiFile?: GeminiFileRef | null;
  }
): { ok: boolean; response: NextResponse } {
  const hasModelMeta = Boolean(options?.model);
  const failureMeta = hasModelMeta
    ? {
        retryable: Boolean(options?.nextModel),
        failedModel: options?.model,
        nextModel: options?.nextModel ?? null,
        failureCode: "invalid_output" as ParseFailureCode,
        ...(options?.elapsedSec !== undefined
          ? { elapsedSec: options.elapsedSec }
          : {}),
        ...(options?.nextModel && options?.geminiFile
          ? { geminiFile: options.geminiFile }
          : {}),
      }
    : {};

  const trimmed = rawText?.trim();
  if (!trimmed) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Gemini returned an empty response.", ...failureMeta },
        { status: 422 }
      ),
    };
  }

  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let decoded: unknown;
  try {
    decoded = JSON.parse(cleaned);
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Gemini returned invalid JSON.", ...failureMeta },
        { status: 422 }
      ),
    };
  }

  const validated = ParsedFlyerResponseSchema.safeParse(decoded);
  if (!validated.success) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "Parsed flyer output failed Zod validation.",
          issues: validated.error.flatten(),
          ...failureMeta,
        },
        { status: 422 }
      ),
    };
  }

  return {
    ok: true,
    response: NextResponse.json({
      deals: validated.data.deals,
      ...(options?.model ? { model: options.model } : {}),
    }),
  };
}

function parseFormSkipModels(raw: FormDataEntryValue | null): string[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter((item) => item.length > 0 && item.length <= 120)
      .slice(0, 10);
  } catch {
    return [];
  }
}

function parseFormFallbackOffset(raw: FormDataEntryValue | null): number {
  if (typeof raw !== "string" || !raw.trim()) return 0;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0 || num > 10) return 0;
  return num;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForGeminiFileActive(
  ai: GoogleGenAI,
  fileName: string
): Promise<{ uri: string; mimeType: string }> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const fileInfo = await ai.files.get({ name: fileName });
    if (fileInfo.state === "ACTIVE" && fileInfo.uri) {
      return {
        uri: fileInfo.uri,
        mimeType: fileInfo.mimeType ?? "application/pdf",
      };
    }
    if (fileInfo.state === "FAILED") {
      throw new Error("Gemini Files API failed to process the uploaded PDF.");
    }
    await sleep(1000);
  }
  throw new Error("Timed out waiting for Gemini Files API PDF processing.");
}

export async function POST(request: Request) {
  const requestStartedAt = Date.now();
  const locale = await getServerLocale();
  const dict = getDictionary(locale);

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

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY is not configured." },
      { status: 503 }
    );
  }

  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();

  // Mode A & B: JSON payload for whole PDF (Supabase Storage path or direct HTTPS PDF URL)
  if (contentType.includes("application/json")) {
    let jsonBody: unknown;
    try {
      jsonBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const parsedJson = ParseJsonRequestSchema.safeParse(jsonBody);
    if (!parsedJson.success) {
      return NextResponse.json(
        {
          error: dict.adminFlyers.errors.invalidPdfUrl,
          issues: parsedJson.error.flatten(),
        },
        { status: 400 }
      );
    }

    const singleAttempt = Boolean(parsedJson.data.singleAttempt);
    const reusedGeminiFile =
      singleAttempt && parsedJson.data.geminiFile
        ? parsedJson.data.geminiFile
        : null;
    const ai = createGeminiClient(apiKey);
    const admin = "storagePath" in parsedJson.data ? createAdminClient() : null;
    const storagePathToClean =
      "storagePath" in parsedJson.data ? parsedJson.data.storagePath : null;
    let geminiFileName: string | null = reusedGeminiFile?.name ?? null;
    let activeGeminiFile: GeminiFileRef | null = reusedGeminiFile;
    let keepStorageForRetry = false;
    let keepGeminiFileForRetry = false;
    let selectedModel: string | null = null;
    let nextModel: string | null = null;
    let remainingModelsCount = 0;

    try {
      if (singleAttempt) {
        const candidates = await resolveTaskCascadeCandidates("parse_flyer", {
          skipModels: parsedJson.data.skipModels,
          fallbackOffset: parsedJson.data.fallbackOffset,
        });
        if (candidates.length === 0) {
          return NextResponse.json(
            { error: dict.adminFlyers.errors.aiOverloaded, retryable: false },
            { status: 503 }
          );
        }
        selectedModel = candidates[0];
        nextModel = candidates[1] ?? null;
        remainingModelsCount = Math.max(0, candidates.length - 1);
      }

      if (!activeGeminiFile) {
        let pdfBytes: Uint8Array;

        if ("storagePath" in parsedJson.data) {
          if (!admin) {
            return NextResponse.json(
              { error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
              { status: 503 }
            );
          }

          const { data: blob, error: downloadError } = await admin.storage
            .from(FLYER_UPLOADS_BUCKET)
            .download(parsedJson.data.storagePath);

          if (downloadError || !blob) {
            console.error(
              "[parse-flyer] Failed to download PDF from storage:",
              downloadError
            );
            return NextResponse.json(
              { error: dict.adminFlyers.errors.uploadStorageFailed },
              { status: 400 }
            );
          }

          const downloaded = new Uint8Array(await blob.arrayBuffer());
          if (
            downloaded.byteLength === 0 ||
            downloaded.byteLength > MAX_PDF_UPLOAD_BYTES
          ) {
            return NextResponse.json(
              { error: dict.adminFlyers.errors.pdfTooLarge },
              { status: 400 }
            );
          }

          if (!hasPdfMagicBytes(downloaded)) {
            return NextResponse.json(
              { error: dict.adminFlyers.errors.invalidPdfFile },
              { status: 400 }
            );
          }

          pdfBytes = downloaded;
        } else {
          const fetched = await fetchRemotePdfSafely(
            parsedJson.data.pdfUrl,
            MAX_PDF_UPLOAD_BYTES
          );
          if (!fetched.ok) {
            return NextResponse.json(
              {
                error: mapRemotePdfError(fetched.code, dict),
                code: fetched.code,
              },
              { status: 400 }
            );
          }
          pdfBytes = fetched.bytes;
        }

        const uploadedBlob = new Blob(
          [
            pdfBytes.buffer.slice(
              pdfBytes.byteOffset,
              pdfBytes.byteOffset + pdfBytes.byteLength
            ) as ArrayBuffer,
          ],
          { type: "application/pdf" }
        );

        const uploaded = await ai.files.upload({
          file: uploadedBlob,
          config: {
            mimeType: "application/pdf",
            displayName: `${parsedJson.data.store}-flyer.pdf`,
          },
        });

        if (!uploaded.name) {
          throw new Error("Gemini Files API upload returned no file name.");
        }
        geminiFileName = uploaded.name;

        const activeFile =
          uploaded.state === "ACTIVE" && uploaded.uri
            ? {
                uri: uploaded.uri,
                mimeType: uploaded.mimeType ?? "application/pdf",
              }
            : await waitForGeminiFileActive(ai, uploaded.name);

        activeGeminiFile = {
          name: uploaded.name,
          uri: activeFile.uri,
          mimeType: activeFile.mimeType,
        };
      }

      const elapsedMs = Date.now() - requestStartedAt;
      const filePart = createPartFromUri(
        activeGeminiFile.uri,
        activeGeminiFile.mimeType
      );
      const contents = [
        {
          role: "user" as const,
          parts: [
            filePart,
            { text: buildFlyerPrompt(parsedJson.data.store, true) },
          ],
        },
      ];
      const config = {
        temperature: 0.1,
        responseMimeType: "application/json",
        responseJsonSchema: FLYER_RESPONSE_JSON_SCHEMA,
        thinkingConfig: {
          thinkingBudget: 0,
        },
      };

      const { response, model } =
        singleAttempt && selectedModel
          ? await generateContentSingleModel(ai, {
              task: "parse_flyer",
              model: selectedModel,
              contents,
              config,
              timeoutMs: Math.max(15_000, 56_000 - elapsedMs),
            })
          : await generateContentWithFallback(ai, {
              task: "parse_flyer",
              contents,
              config,
              primaryTimeoutMs: 25_000,
              fallbackTimeoutMs: 22_000,
              lastFallbackTimeoutMs: 22_000,
              totalBudgetMs: Math.max(18_000, 55_000 - elapsedMs),
            });

      await logAiUsage({
        userId: auth.userId,
        action: "parse_flyer",
        model,
        usageMetadata: response.usageMetadata,
      });

      const elapsedSec = Math.max(
        1,
        Math.round((Date.now() - requestStartedAt) / 1000)
      );
      const validation = validateAndRespondDeals(response.text, {
        model,
        nextModel: singleAttempt ? nextModel : null,
        elapsedSec,
        geminiFile: singleAttempt ? activeGeminiFile : null,
      });
      if (singleAttempt && !validation.ok && nextModel) {
        keepStorageForRetry = true;
        keepGeminiFileForRetry = Boolean(activeGeminiFile);
      }
      return validation.response;
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      if (singleAttempt && selectedModel) {
        const elapsedSec = Math.max(
          1,
          Math.round((Date.now() - requestStartedAt) / 1000)
        );
        const classified = classifyParseError(err, dict);
        console.warn(
          `[parse-flyer] Model "${selectedModel}" failed after ${elapsedSec}s (${classified.failureCode}, reusedFile=${Boolean(reusedGeminiFile)}): ${reason}; nextModel=${nextModel ?? "none"}`
        );
        keepStorageForRetry = Boolean(nextModel);
        keepGeminiFileForRetry = Boolean(nextModel && activeGeminiFile);
        return NextResponse.json(
          {
            error: classified.message,
            retryable: Boolean(nextModel),
            failedModel: selectedModel,
            nextModel,
            remainingModelsCount,
            failureCode: classified.failureCode,
            elapsedSec,
            ...(keepGeminiFileForRetry && activeGeminiFile
              ? { geminiFile: activeGeminiFile }
              : {}),
          },
          { status: classified.status }
        );
      }

      console.error("[parse-flyer] Gemini PDF extraction failed:", err);
      const classified = classifyParseError(err, dict);
      return NextResponse.json(
        { error: classified.message },
        { status: classified.status }
      );
    } finally {
      if (geminiFileName && !keepGeminiFileForRetry) {
        await ai.files.delete({ name: geminiFileName }).catch((cleanupErr) => {
          console.error(
            "[parse-flyer] Failed to delete Gemini uploaded file:",
            cleanupErr
          );
        });
      }
      if (storagePathToClean && admin && !keepStorageForRetry) {
        await admin.storage
          .from(FLYER_UPLOADS_BUCKET)
          .remove([storagePathToClean])
          .catch((storageErr) => {
            console.error(
              "[parse-flyer] Failed to delete temporary Storage PDF:",
              storageErr
            );
          });
      }
    }
  }

  // Mode C: Existing multipart/form-data fallback for small images/PDF (<= 4 MB total)
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form data." },
      { status: 400 }
    );
  }

  const parsedStore = StoreSlugSchema.safeParse(formData.get("store"));
  if (!parsedStore.success) {
    return NextResponse.json(
      { error: "Invalid store. Expected 'biedronka' or 'lidl'." },
      { status: 400 }
    );
  }

  const files = formData
    .getAll("files")
    .filter((entry): entry is File => entry instanceof File);

  const fileValidation = validateFlyerFiles(files);
  if (!fileValidation.ok) {
    return NextResponse.json(
      {
        error: `Invalid flyer upload (${fileValidation.code}).`,
        code: fileValidation.code,
        fileName: fileValidation.fileName,
      },
      { status: 400 }
    );
  }

  const singleAttempt = formData.get("singleAttempt") === "true";
  const skipModels = parseFormSkipModels(formData.get("skipModels"));
  const fallbackOffset = parseFormFallbackOffset(
    formData.get("fallbackOffset")
  );

  const inlineParts = await Promise.all(
    files.map(async (file) => ({
      inlineData: {
        mimeType: file.type,
        data: Buffer.from(await file.arrayBuffer()).toString("base64"),
      },
    }))
  );

  let selectedModel: string | null = null;
  let nextModel: string | null = null;
  let remainingModelsCount = 0;

  try {
    if (singleAttempt) {
      const candidates = await resolveTaskCascadeCandidates("parse_flyer", {
        skipModels,
        fallbackOffset,
      });
      if (candidates.length === 0) {
        return NextResponse.json(
          { error: dict.adminFlyers.errors.aiOverloaded, retryable: false },
          { status: 503 }
        );
      }
      selectedModel = candidates[0];
      nextModel = candidates[1] ?? null;
      remainingModelsCount = Math.max(0, candidates.length - 1);
    }

    const ai = createGeminiClient(apiKey);
    const elapsedMs = Date.now() - requestStartedAt;
    const contents = [
      {
        role: "user" as const,
        parts: [
          { text: buildFlyerPrompt(parsedStore.data, false) },
          ...inlineParts,
        ],
      },
    ];
    const config = {
      temperature: 0.1,
      responseMimeType: "application/json",
      responseJsonSchema: FLYER_RESPONSE_JSON_SCHEMA,
      thinkingConfig: {
        thinkingBudget: 0,
      },
    };

    const { response, model } =
      singleAttempt && selectedModel
        ? await generateContentSingleModel(ai, {
            task: "parse_flyer",
            model: selectedModel,
            contents,
            config,
            timeoutMs: Math.max(15_000, 56_000 - elapsedMs),
          })
        : await generateContentWithFallback(ai, {
            task: "parse_flyer",
            contents,
            config,
            primaryTimeoutMs: 22_000,
            fallbackTimeoutMs: 18_000,
            lastFallbackTimeoutMs: 18_000,
            totalBudgetMs: Math.max(18_000, 55_000 - elapsedMs),
          });

    await logAiUsage({
      userId: auth.userId,
      action: "parse_flyer",
      model,
      usageMetadata: response.usageMetadata,
    });

    const elapsedSec = Math.max(
      1,
      Math.round((Date.now() - requestStartedAt) / 1000)
    );
    const validation = validateAndRespondDeals(response.text, {
      model,
      nextModel: singleAttempt ? nextModel : null,
      elapsedSec,
    });
    return validation.response;
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    if (singleAttempt && selectedModel) {
      const elapsedSec = Math.max(
        1,
        Math.round((Date.now() - requestStartedAt) / 1000)
      );
      const classified = classifyParseError(err, dict);
      console.warn(
        `[parse-flyer] Model "${selectedModel}" failed after ${elapsedSec}s (${classified.failureCode}): ${reason}; nextModel=${nextModel ?? "none"}`
      );
      return NextResponse.json(
        {
          error: classified.message,
          retryable: Boolean(nextModel),
          failedModel: selectedModel,
          nextModel,
          remainingModelsCount,
          failureCode: classified.failureCode,
          elapsedSec,
        },
        { status: classified.status }
      );
    }

    console.error("[parse-flyer] Gemini extraction failed:", err);
    const classified = classifyParseError(err, dict);
    return NextResponse.json(
      { error: classified.message },
      { status: classified.status }
    );
  }
}
