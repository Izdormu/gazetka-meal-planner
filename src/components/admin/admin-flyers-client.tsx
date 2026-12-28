"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ALLOWED_FLYER_ACCEPT,
  type FlyerFileValidationErrorCode,
  MAX_FLYER_FILES,
  validateFlyerFiles,
} from "@/lib/flyer-upload";
import { getDictionary } from "@/lib/i18n";
import { type ParsedDeal, PublishFlyerRequestSchema } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import type { StoreSlug } from "@/types/database";

const dict = getDictionary("pl");

type EditableDealRow = {
  key: string;
  name: string;
  category: string;
  package_weight_g: string;
  promo_price_pln: string;
  regular_price_pln: string;
  promo_condition: string;
  kcal: string;
  protein: string;
  fat: string;
  carbs: string;
};

interface AdminFlyersClientProps {
  adminEmail: string;
  defaultValidFrom: string;
  defaultValidTo: string;
}

function toEditableRow(deal: ParsedDeal, key: string): EditableDealRow {
  return {
    key,
    name: deal.name,
    category: deal.category,
    package_weight_g: String(deal.package_weight_g),
    promo_price_pln: String(deal.promo_price_pln),
    regular_price_pln:
      deal.regular_price_pln === null ? "" : String(deal.regular_price_pln),
    promo_condition: deal.promo_condition ?? "",
    kcal: String(deal.macros_per_100g.kcal),
    protein: String(deal.macros_per_100g.protein),
    fat: String(deal.macros_per_100g.fat),
    carbs: String(deal.macros_per_100g.carbs),
  };
}

function createEmptyRow(key: string): EditableDealRow {
  return {
    key,
    name: "",
    category: "",
    package_weight_g: "500",
    promo_price_pln: "",
    regular_price_pln: "",
    promo_condition: "",
    kcal: "0",
    protein: "0",
    fat: "0",
    carbs: "0",
  };
}

function parseLocaleNumber(value: string): number {
  const normalized = value.trim().replace(",", ".");
  if (normalized === "") {
    return Number.NaN;
  }
  return Number(normalized);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fileErrorMessage(code: FlyerFileValidationErrorCode): string {
  switch (code) {
    case "too_few":
      return dict.adminFlyers.errors.tooFewFiles;
    case "too_many":
      return dict.adminFlyers.errors.tooManyFiles;
    case "invalid_type":
      return dict.adminFlyers.errors.invalidFileType;
    case "file_too_large":
      return dict.adminFlyers.errors.fileTooLarge;
    case "total_too_large":
      return dict.adminFlyers.errors.totalTooLarge;
  }
}

export function AdminFlyersClient({
  adminEmail,
  defaultValidFrom,
  defaultValidTo,
}: AdminFlyersClientProps) {
  const rowCounterRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [store, setStore] = useState<StoreSlug>("biedronka");
  const [validFrom, setValidFrom] = useState(defaultValidFrom);
  const [validTo, setValidTo] = useState(defaultValidTo);
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<EditableDealRow[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [publishResult, setPublishResult] = useState<{
    flyerId: string;
    insertedCount: number;
  } | null>(null);

  function nextRowKey(): string {
    rowCounterRef.current += 1;
    return `deal-row-${rowCounterRef.current}`;
  }

  function handleFilesSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    if (selected.length === 0) return;

    const merged = [...files, ...selected];
    const validation = validateFlyerFiles(merged);
    if (!validation.ok) {
      setErrorMessage(fileErrorMessage(validation.code));
      event.target.value = "";
      return;
    }

    setErrorMessage(null);
    setPublishResult(null);
    setFiles(merged);
    event.target.value = "";
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setErrorMessage(null);
  }

  function updateRow(
    key: string,
    field: keyof Omit<EditableDealRow, "key">,
    value: string
  ) {
    setRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, [field]: value } : row))
    );
    setErrorMessage(null);
    setPublishResult(null);
  }

  function removeRow(key: string) {
    setRows((prev) => prev.filter((row) => row.key !== key));
  }

  function addManualRow() {
    setRows((prev) => [...prev, createEmptyRow(nextRowKey())]);
    setErrorMessage(null);
    setPublishResult(null);
  }

  async function handleParse() {
    setErrorMessage(null);
    setPublishResult(null);

    if (validTo < validFrom) {
      setErrorMessage(dict.adminFlyers.errors.invalidDateRange);
      return;
    }

    const validation = validateFlyerFiles(files);
    if (!validation.ok) {
      setErrorMessage(fileErrorMessage(validation.code));
      return;
    }

    const formData = new FormData();
    formData.set("store", store);
    for (const file of files) {
      formData.append("files", file);
    }

    setIsParsing(true);
    try {
      const response = await fetch("/api/parse-flyer", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as {
        deals?: ParsedDeal[];
        error?: string;
      } | null;

      if (!response.ok || !payload?.deals) {
        setErrorMessage(payload?.error || dict.adminFlyers.errors.parseFailed);
        return;
      }

      setRows(payload.deals.map((deal) => toEditableRow(deal, nextRowKey())));
    } catch {
      setErrorMessage(dict.adminFlyers.errors.parseFailed);
    } finally {
      setIsParsing(false);
    }
  }

  async function handlePublish() {
    setErrorMessage(null);
    setPublishResult(null);

    if (validTo < validFrom) {
      setErrorMessage(dict.adminFlyers.errors.invalidDateRange);
      return;
    }

    const dealsPayload = rows.map((row) => ({
      name: row.name.trim(),
      category: row.category.trim(),
      package_weight_g: Math.round(parseLocaleNumber(row.package_weight_g)),
      promo_price_pln: parseLocaleNumber(row.promo_price_pln),
      regular_price_pln:
        row.regular_price_pln.trim() === ""
          ? null
          : parseLocaleNumber(row.regular_price_pln),
      promo_condition:
        row.promo_condition.trim() === "" ? null : row.promo_condition.trim(),
      macros_per_100g: {
        kcal: parseLocaleNumber(row.kcal),
        protein: parseLocaleNumber(row.protein),
        fat: parseLocaleNumber(row.fat),
        carbs: parseLocaleNumber(row.carbs),
      },
    }));

    const validated = PublishFlyerRequestSchema.safeParse({
      store,
      valid_from: validFrom,
      valid_to: validTo,
      deals: dealsPayload,
    });

    if (!validated.success) {
      setErrorMessage(dict.adminFlyers.errors.validationFailed);
      return;
    }

    setIsPublishing(true);
    try {
      const response = await fetch("/api/flyers/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated.data),
      });

      const payload = (await response.json().catch(() => null)) as {
        flyer?: { id: string };
        insertedCount?: number;
        error?: string;
      } | null;

      if (!response.ok || !payload?.flyer) {
        setErrorMessage(
          payload?.error || dict.adminFlyers.errors.publishFailed
        );
        return;
      }

      setPublishResult({
        flyerId: payload.flyer.id,
        insertedCount: payload.insertedCount ?? validated.data.deals.length,
      });
    } catch {
      setErrorMessage(dict.adminFlyers.errors.publishFailed);
    } finally {
      setIsPublishing(false);
    }
  }

  function resetForAnotherFlyer() {
    setFiles([]);
    setRows([]);
    setPublishResult(null);
    setErrorMessage(null);
  }

  const totalSelectedBytes = files.reduce((sum, file) => sum + file.size, 0);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-5 bg-background px-4 py-6 shadow-[0_0_40px_rgba(25,29,26,0.06)]">
      {/* Top header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link
              id="admin-back-to-plan"
              href="/plan"
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{dict.adminFlyers.backToApp}</span>
            </Link>
            <Badge variant="accent">{dict.adminFlyers.eyebrow}</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {dict.adminFlyers.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {dict.adminFlyers.subtitle}
          </p>
        </div>

        <Badge variant="outline" className="py-1 font-mono text-xs">
          {dict.adminFlyers.signedInAs}: {adminEmail}
        </Badge>
      </header>

      {/* Error alert */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Success alert */}
      {publishResult && (
        <Card className="border-primary/35 bg-accent/55">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {dict.adminFlyers.publishSuccessTitle} (
                  {publishResult.insertedCount}{" "}
                  {dict.adminFlyers.previewCountSuffix})
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {dict.adminFlyers.publishSuccessDescription} ID:{" "}
                  <span className="font-mono text-foreground">
                    {publishResult.flyerId}
                  </span>
                </p>
              </div>
            </div>
            <Button
              id="admin-publish-another-button"
              type="button"
              variant="outline"
              size="sm"
              onClick={resetForAnotherFlyer}
            >
              {dict.adminFlyers.publishAnotherCta}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Upload card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>{dict.adminFlyers.uploadCardTitle}</CardTitle>
          <CardDescription>
            {dict.adminFlyers.uploadCardDescription}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {/* Store selector */}
            <div className="space-y-1.5">
              <Label>{dict.adminFlyers.storeLabel}</Label>
              <div className="grid grid-cols-2 gap-2">
                {(["biedronka", "lidl"] as const).map((slug) => {
                  const active = store === slug;
                  return (
                    <button
                      key={slug}
                      id={`admin-store-${slug}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStore(slug)}
                      className={cn(
                        "flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors cursor-pointer",
                        active
                          ? "border-primary bg-accent text-primary"
                          : "border-border bg-card text-foreground hover:bg-secondary/60"
                      )}
                    >
                      <span
                        className={cn(
                          "h-2 w-2 rounded-full",
                          slug === "biedronka" ? "bg-[#E1251B]" : "bg-[#0050AA]"
                        )}
                      />
                      <span>{dict.stores[slug]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Valid from */}
            <div className="space-y-1.5">
              <Label htmlFor="admin-valid-from">
                {dict.adminFlyers.validFromLabel}
              </Label>
              <Input
                id="admin-valid-from"
                type="date"
                value={validFrom}
                onChange={(e) => {
                  setValidFrom(e.target.value);
                  setErrorMessage(null);
                }}
              />
            </div>

            {/* Valid to */}
            <div className="space-y-1.5">
              <Label htmlFor="admin-valid-to">
                {dict.adminFlyers.validToLabel}
              </Label>
              <Input
                id="admin-valid-to"
                type="date"
                value={validTo}
                onChange={(e) => {
                  setValidTo(e.target.value);
                  setErrorMessage(null);
                }}
              />
            </div>
          </div>

          {/* File picker */}
          <div className="space-y-2">
            <Label htmlFor="admin-flyer-files">
              {dict.adminFlyers.filesLabel}
            </Label>
            <input
              ref={fileInputRef}
              id="admin-flyer-files"
              type="file"
              accept={ALLOWED_FLYER_ACCEPT}
              multiple
              onChange={handleFilesSelected}
              className="sr-only"
            />
            <button
              id="admin-file-dropzone"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-secondary/40 px-4 py-6 text-center transition-colors hover:border-primary/50 hover:bg-accent/35 cursor-pointer"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-card text-primary shadow-2xs">
                <Upload className="h-5 w-5" />
              </span>
              <span className="text-sm font-semibold text-foreground">
                {dict.adminFlyers.filesDropTitle}
              </span>
              <span className="text-xs text-muted-foreground">
                {dict.adminFlyers.filesDropHint}
              </span>
            </button>

            {files.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {files.length} / {MAX_FLYER_FILES}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatBytes(totalSelectedBytes)}
                  </span>
                </div>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {files.map((file, index) => (
                    <li
                      key={`${file.name}-${file.size}-${index}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {file.type === "application/pdf" ? (
                          <FileText className="h-4 w-4 shrink-0 text-savings" />
                        ) : (
                          <ImageIcon className="h-4 w-4 shrink-0 text-primary" />
                        )}
                        <span className="truncate font-medium text-foreground">
                          {file.name}
                        </span>
                        <span className="shrink-0 font-mono text-muted-foreground">
                          {formatBytes(file.size)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFile(index)}
                        aria-label={`${dict.adminFlyers.removeFileAria}: ${file.name}`}
                        className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-destructive cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              id="admin-parse-flyer-button"
              type="button"
              size="lg"
              className="flex-1"
              disabled={isParsing || isPublishing || files.length === 0}
              onClick={handleParse}
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {isParsing
                  ? dict.adminFlyers.parsingCta
                  : dict.adminFlyers.parseCta}
              </span>
            </Button>
            <Button
              id="admin-add-manual-row-button"
              type="button"
              variant="outline"
              size="lg"
              disabled={isParsing || isPublishing}
              onClick={addManualRow}
            >
              <Plus className="h-4 w-4" />
              <span>{dict.adminFlyers.addManualRowCta}</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Editable preview table */}
      {rows.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle>
                {dict.adminFlyers.previewTitle} ({rows.length}{" "}
                {dict.adminFlyers.previewCountSuffix})
              </CardTitle>
              <CardDescription className="mt-1">
                {dict.adminFlyers.disclaimer}
              </CardDescription>
            </div>
            <Button
              id="admin-add-row-inline-button"
              type="button"
              variant="secondary"
              size="sm"
              onClick={addManualRow}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{dict.adminFlyers.addManualRowCta}</span>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                <thead className="bg-secondary/70 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-2.5 py-2.5">
                      {dict.adminFlyers.columns.name}
                    </th>
                    <th className="px-2.5 py-2.5">
                      {dict.adminFlyers.columns.category}
                    </th>
                    <th className="w-24 px-2 py-2.5">
                      {dict.adminFlyers.columns.weightG}
                    </th>
                    <th className="w-24 px-2 py-2.5">
                      {dict.adminFlyers.columns.promoPrice}
                    </th>
                    <th className="w-24 px-2 py-2.5">
                      {dict.adminFlyers.columns.regularPrice}
                    </th>
                    <th className="w-36 px-2 py-2.5">
                      {dict.adminFlyers.columns.condition}
                    </th>
                    <th className="w-16 px-1.5 py-2.5">
                      {dict.adminFlyers.columns.kcal}
                    </th>
                    <th className="w-16 px-1.5 py-2.5">
                      {dict.adminFlyers.columns.protein}
                    </th>
                    <th className="w-16 px-1.5 py-2.5">
                      {dict.adminFlyers.columns.fat}
                    </th>
                    <th className="w-16 px-1.5 py-2.5">
                      {dict.adminFlyers.columns.carbs}
                    </th>
                    <th className="w-10 px-2 py-2.5 text-center">
                      {dict.adminFlyers.columns.actions}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {rows.map((row) => (
                    <tr key={row.key} className="align-middle">
                      <td className="px-2 py-2">
                        <Input
                          value={row.name}
                          onChange={(e) =>
                            updateRow(row.key, "name", e.target.value)
                          }
                          aria-label={dict.adminFlyers.columns.name}
                          className="h-9 min-w-[160px] rounded-lg px-2.5 text-xs"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <Input
                          value={row.category}
                          onChange={(e) =>
                            updateRow(row.key, "category", e.target.value)
                          }
                          aria-label={dict.adminFlyers.columns.category}
                          className="h-9 min-w-[120px] rounded-lg px-2.5 text-xs"
                        />
                      </td>
                      <td className="px-1.5 py-2">
                        <Input
                          type="number"
                          min={1}
                          step={1}
                          value={row.package_weight_g}
                          onChange={(e) =>
                            updateRow(
                              row.key,
                              "package_weight_g",
                              e.target.value
                            )
                          }
                          aria-label={dict.adminFlyers.columns.weightG}
                          className="h-9 rounded-lg px-2 font-mono text-xs"
                        />
                      </td>
                      <td className="px-1.5 py-2">
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={row.promo_price_pln}
                          onChange={(e) =>
                            updateRow(
                              row.key,
                              "promo_price_pln",
                              e.target.value
                            )
                          }
                          aria-label={dict.adminFlyers.columns.promoPrice}
                          className="h-9 rounded-lg px-2 font-mono text-xs"
                        />
                      </td>
                      <td className="px-1.5 py-2">
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder={
                            dict.adminFlyers.regularPricePlaceholder
                          }
                          value={row.regular_price_pln}
                          onChange={(e) =>
                            updateRow(
                              row.key,
                              "regular_price_pln",
                              e.target.value
                            )
                          }
                          aria-label={dict.adminFlyers.columns.regularPrice}
                          className="h-9 rounded-lg px-2 font-mono text-xs"
                        />
                      </td>
                      <td className="px-1.5 py-2">
                        <Input
                          placeholder={dict.adminFlyers.conditionPlaceholder}
                          value={row.promo_condition}
                          onChange={(e) =>
                            updateRow(
                              row.key,
                              "promo_condition",
                              e.target.value
                            )
                          }
                          aria-label={dict.adminFlyers.columns.condition}
                          className="h-9 rounded-lg px-2 text-xs"
                        />
                      </td>
                      <td className="px-1 py-2">
                        <Input
                          type="number"
                          min={0}
                          step="1"
                          value={row.kcal}
                          onChange={(e) =>
                            updateRow(row.key, "kcal", e.target.value)
                          }
                          aria-label={dict.adminFlyers.columns.kcal}
                          className="h-9 rounded-lg px-1.5 font-mono text-xs"
                        />
                      </td>
                      <td className="px-1 py-2">
                        <Input
                          type="number"
                          min={0}
                          step="0.1"
                          value={row.protein}
                          onChange={(e) =>
                            updateRow(row.key, "protein", e.target.value)
                          }
                          aria-label={dict.adminFlyers.columns.protein}
                          className="h-9 rounded-lg px-1.5 font-mono text-xs"
                        />
                      </td>
                      <td className="px-1 py-2">
                        <Input
                          type="number"
                          min={0}
                          step="0.1"
                          value={row.fat}
                          onChange={(e) =>
                            updateRow(row.key, "fat", e.target.value)
                          }
                          aria-label={dict.adminFlyers.columns.fat}
                          className="h-9 rounded-lg px-1.5 font-mono text-xs"
                        />
                      </td>
                      <td className="px-1 py-2">
                        <Input
                          type="number"
                          min={0}
                          step="0.1"
                          value={row.carbs}
                          onChange={(e) =>
                            updateRow(row.key, "carbs", e.target.value)
                          }
                          aria-label={dict.adminFlyers.columns.carbs}
                          className="h-9 rounded-lg px-1.5 font-mono text-xs"
                        />
                      </td>
                      <td className="px-1.5 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => removeRow(row.key)}
                          aria-label={dict.adminFlyers.removeRowAria}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-3 rounded-xl bg-savings-soft/55 px-3.5 py-3 text-xs text-foreground sm:flex-row sm:items-center sm:justify-between">
              <p className="leading-relaxed text-muted-foreground">
                {dict.adminFlyers.disclaimer}
              </p>
              <Button
                id="admin-publish-flyer-button"
                type="button"
                size="lg"
                className="shrink-0"
                disabled={isPublishing || isParsing}
                onClick={handlePublish}
              >
                <Send className="h-4 w-4" />
                <span>
                  {isPublishing
                    ? dict.adminFlyers.publishingCta
                    : dict.adminFlyers.publishCta}
                </span>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
