import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { requireAdminUser } from "@/lib/auth/admin";
import { validateFlyerFiles } from "@/lib/flyer-upload";
import { ParsedFlyerResponseSchema, StoreSlugSchema } from "@/lib/schemas";

const GEMINI_VISION_MODEL = "gemini-2.5-flash";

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

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY is not configured." },
      { status: 503 }
    );
  }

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

  const storeLabel = parsedStore.data === "biedronka" ? "Biedronka" : "Lidl";
  const prompt = [
    `You are a structured grocery flyer parser for the Polish retail store ${storeLabel}.`,
    "Extract all edible food and drink promotional deals visible in the attached flyer image(s) or PDF.",
    "Skip non-food items (cleaning supplies, clothes, tools, cosmetics, toys, pet food, flowers).",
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

  const inlineParts = await Promise.all(
    files.map(async (file) => ({
      inlineData: {
        mimeType: file.type,
        data: Buffer.from(await file.arrayBuffer()).toString("base64"),
      },
    }))
  );

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: GEMINI_VISION_MODEL,
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }, ...inlineParts],
        },
      ],
      config: {
        temperature: 0.1,
        responseMimeType: "application/json",
        responseJsonSchema: FLYER_RESPONSE_JSON_SCHEMA,
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      return NextResponse.json(
        { error: "Gemini returned an empty response." },
        { status: 422 }
      );
    }

    let decoded: unknown;
    try {
      decoded = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: "Gemini returned invalid JSON." },
        { status: 422 }
      );
    }

    const validated = ParsedFlyerResponseSchema.safeParse(decoded);
    if (!validated.success) {
      return NextResponse.json(
        {
          error: "Parsed flyer output failed Zod validation.",
          issues: validated.error.flatten(),
        },
        { status: 422 }
      );
    }

    return NextResponse.json({ deals: validated.data.deals });
  } catch (err) {
    console.error("[parse-flyer] Gemini extraction failed:", err);
    return NextResponse.json(
      { error: "Failed to parse flyer with Gemini Vision." },
      { status: 500 }
    );
  }
}
