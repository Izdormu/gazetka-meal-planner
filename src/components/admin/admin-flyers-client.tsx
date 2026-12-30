"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { AdminNavTabs } from "@/components/admin/admin-nav-tabs";
import { useLocale } from "@/components/i18n/locale-provider";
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
import { getModelDisplayLabel } from "@/lib/ai/models";
import type { ManagedFlyerSummary } from "@/lib/flyers/lifecycle";
import { FLYER_PDF_SOURCES } from "@/lib/flyers/sources";
import {
  ALLOWED_IMAGE_ACCEPT,
  ALLOWED_PDF_ACCEPT,
  type FlyerFileValidationErrorCode,
  MAX_FLYER_FILES,
  validateFlyerFiles,
  validateWholePdfFile,
} from "@/lib/flyer-upload";
import type { Dictionary } from "@/lib/i18n/types";
import { type ParsedDeal, PublishFlyerRequestSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { FlyerRow, StoreSlug } from "@/types/database";

type ImportMode = "pdfFile" | "pdfUrl" | "images";

function computeDateRangePreset(
  todayIso: string,
  preset: "monWed" | "thuSat" | "monSat"
): { from: string; to: string } {
  const base = new Date(`${todayIso}T00:00:00.000Z`);
  // Convert JS day (0=Sun..6=Sat) to Monday offset (Mon=0..Sun=6)
  const day = base.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(base.getTime());
  monday.setUTCDate(base.getUTCDate() + diffToMonday);

  const fmt = (offsetDays: number) => {
    const d = new Date(monday.getTime());
    d.setUTCDate(monday.getUTCDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };

  if (preset === "monWed") return { from: fmt(0), to: fmt(2) };
  if (preset === "thuSat") return { from: fmt(3), to: fmt(5) };
  return { from: fmt(0), to: fmt(5) };
}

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
  todayIso: string;
  initialFlyers: ManagedFlyerSummary[];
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

function fileErrorMessage(
  code: FlyerFileValidationErrorCode,
  dict: Dictionary
): string {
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
  todayIso,
  initialFlyers,
}: AdminFlyersClientProps) {
  const router = useRouter();
  const { dict } = useLocale();
  const rowCounterRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const isPublishingRef = useRef(false);

  const [store, setStore] = useState<StoreSlug>("biedronka");
  const [sourcesExpanded, setSourcesExpanded] = useState(true);
  const [validFrom, setValidFrom] = useState(defaultValidFrom);
  const [validTo, setValidTo] = useState(defaultValidTo);
  const [importMode, setImportMode] = useState<ImportMode>("pdfFile");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfUrl, setPdfUrl] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<EditableDealRow[]>([]);
  const [flyers, setFlyers] = useState<ManagedFlyerSummary[]>(initialFlyers);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingFlyerId, setDeletingFlyerId] = useState<string | null>(null);
  const [editingFlyerId, setEditingFlyerId] = useState<string | null>(null);
  const [editStore, setEditStore] = useState<StoreSlug>("biedronka");
  const [editValidFrom, setEditValidFrom] = useState("");
  const [editValidTo, setEditValidTo] = useState("");
  const [savingDatesFlyerId, setSavingDatesFlyerId] = useState<string | null>(
    null
  );
  const [editDatesError, setEditDatesError] = useState<string | null>(null);
  const [confirmCleanup, setConfirmCleanup] = useState(false);
  const [isCleaningExpired, setIsCleaningExpired] = useState(false);
  const [listNotice, setListNotice] = useState<string | null>(null);
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [attemptElapsedSec, setAttemptElapsedSec] = useState(0);
  const [parseStatusText, setParseStatusText] = useState<string | null>(null);
  const [parsedWithModel, setParsedWithModel] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [publishResult, setPublishResult] = useState<{
    flyerId: string;
    insertedCount: number;
  } | null>(null);

  function clearUploadInputs() {
    setPdfFile(null);
    setPdfUrl("");
    setFiles([]);
    if (pdfInputRef.current) {
      pdfInputRef.current.value = "";
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function nextRowKey(): string {
    rowCounterRef.current += 1;
    return `deal-row-${rowCounterRef.current}`;
  }

  function applyDatePreset(preset: "monWed" | "thuSat" | "monSat") {
    const range = computeDateRangePreset(todayIso, preset);
    setValidFrom(range.from);
    setValidTo(range.to);
    setErrorMessage(null);
  }

  function handlePdfFileSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    if (!selected) return;

    const validation = validateWholePdfFile(selected);
    if (!validation.ok) {
      setErrorMessage(
        validation.code === "file_too_large"
          ? dict.adminFlyers.errors.pdfTooLarge
          : dict.adminFlyers.errors.invalidPdfFile
      );
      event.target.value = "";
      return;
    }

    setErrorMessage(null);
    setPublishResult(null);
    setPdfFile(selected);
    event.target.value = "";
  }

  function handleFilesSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    if (selected.length === 0) return;

    const merged = [...files, ...selected];
    const validation = validateFlyerFiles(merged);
    if (!validation.ok) {
      setErrorMessage(fileErrorMessage(validation.code, dict));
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

  async function runParseWithAutoFallback(
    buildRequest: (params: {
      skipModels: string[];
      fallbackOffset: number;
      geminiFile: { name: string; uri: string; mimeType: string } | null;
    }) => RequestInit
  ) {
    const MAX_AUTO_ATTEMPTS = 6;
    const skipModels: string[] = [];
    let fallbackOffset = 0;
    let geminiFile: { name: string; uri: string; mimeType: string } | null =
      null;
    let attemptStartedAt = Date.now();
    let timerId: ReturnType<typeof setInterval> | null = null;

    const startAttemptTimer = () => {
      attemptStartedAt = Date.now();
      setAttemptElapsedSec(0);
    };

    setIsParsing(true);
    setParseStatusText(
      `${dict.adminFlyers.runningModelStatusPrefix} 1)...`
    );
    setParsedWithModel(null);
    startAttemptTimer();
    timerId = setInterval(() => {
      setAttemptElapsedSec(
        Math.max(0, Math.floor((Date.now() - attemptStartedAt) / 1000))
      );
    }, 1000);

    try {
      for (let attempt = 1; attempt <= MAX_AUTO_ATTEMPTS; attempt += 1) {
        startAttemptTimer();
        const response: Response = await fetch(
          "/api/parse-flyer",
          buildRequest({ skipModels, fallbackOffset, geminiFile })
        );

        const clientElapsedSec = Math.max(
          1,
          Math.round((Date.now() - attemptStartedAt) / 1000)
        );
        const contentType = response.headers.get("content-type") ?? "";
        const isJson = contentType.includes("application/json");
        type ParseRetryPayload = {
          deals?: ParsedDeal[];
          model?: string;
          error?: string;
          retryable?: boolean;
          failedModel?: string;
          nextModel?: string | null;
          failureCode?:
            | "overloaded"
            | "rate_limited"
            | "not_found"
            | "timeout"
            | "invalid_output"
            | "error";
          elapsedSec?: number;
          geminiFile?: { name: string; uri: string; mimeType: string };
        };
        const payload: ParseRetryPayload | null = isJson
          ? ((await response.json().catch(() => null)) as ParseRetryPayload | null)
          : null;

        if (response.ok && payload?.deals) {
          setRows(
            payload.deals.map((deal) => toEditableRow(deal, nextRowKey()))
          );
          setParsedWithModel(payload.model ?? null);
          setParseStatusText(null);
          clearUploadInputs();
          return;
        }

        if (
          payload?.retryable &&
          payload.failedModel &&
          attempt < MAX_AUTO_ATTEMPTS
        ) {
          if (!skipModels.includes(payload.failedModel)) {
            skipModels.push(payload.failedModel);
          }
          if (payload.geminiFile) {
            geminiFile = payload.geminiFile;
          }
          const nextLabel = payload.nextModel
            ? getModelDisplayLabel(payload.nextModel)
            : "...";
          const reasonCode = payload.failureCode ?? "error";
          const reasonText =
            dict.adminFlyers.retryReasons[reasonCode] ??
            dict.adminFlyers.retryReasons.error;
          const sec = payload.elapsedSec ?? clientElapsedSec;
          setParseStatusText(
            `${dict.adminFlyers.retryingModelPrefix} ${getModelDisplayLabel(payload.failedModel)}: ${reasonText} (${sec} ${dict.adminFlyers.elapsedSecondsUnit}) — ${dict.adminFlyers.retryingSwitchPrefix} ${nextLabel} (${dict.adminFlyers.attemptLabel} ${attempt + 1})...`
          );
          continue;
        }

        if (
          (response.status === 504 ||
            response.status === 408 ||
            (!isJson && response.status >= 500)) &&
          attempt < MAX_AUTO_ATTEMPTS
        ) {
          fallbackOffset += 1;
          setParseStatusText(
            `${dict.adminFlyers.retryingTimeoutNotice} (${clientElapsedSec} ${dict.adminFlyers.elapsedSecondsUnit}, ${dict.adminFlyers.attemptLabel} ${attempt + 1})...`
          );
          continue;
        }

        setErrorMessage(
          payload?.error ||
            (response.status === 504 || response.status === 408
              ? dict.adminFlyers.errors.parseTimeout
              : dict.adminFlyers.errors.parseFailed)
        );
        return;
      }

      setErrorMessage(dict.adminFlyers.errors.aiOverloaded);
    } catch {
      setErrorMessage(dict.adminFlyers.errors.parseFailed);
    } finally {
      if (timerId !== null) {
        clearInterval(timerId);
      }
      setIsParsing(false);
      setAttemptElapsedSec(0);
      setParseStatusText(null);
    }
  }

  async function handleParse() {
    setErrorMessage(null);
    setPublishResult(null);

    if (validTo < validFrom) {
      setErrorMessage(dict.adminFlyers.errors.invalidDateRange);
      return;
    }

    if (importMode === "pdfFile") {
      if (!pdfFile) {
        setErrorMessage(dict.adminFlyers.errors.tooFewFiles);
        return;
      }

      const validation = validateWholePdfFile(pdfFile);
      if (!validation.ok) {
        setErrorMessage(
          validation.code === "file_too_large"
            ? dict.adminFlyers.errors.pdfTooLarge
            : dict.adminFlyers.errors.invalidPdfFile
        );
        return;
      }

      setIsUploadingPdf(true);
      let storagePath: string;
      try {
        const signRes = await fetch("/api/flyers/upload-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: pdfFile.name,
            fileSize: pdfFile.size,
            mimeType: pdfFile.type || "application/pdf",
          }),
        });
        const signPayload = (await signRes.json().catch(() => null)) as {
          bucket?: string;
          storagePath?: string;
          token?: string;
          signedUrl?: string;
          error?: string;
        } | null;

        if (
          !signRes.ok ||
          !signPayload?.bucket ||
          !signPayload.storagePath ||
          !signPayload.token ||
          !signPayload.signedUrl
        ) {
          setErrorMessage(
            signPayload?.error || dict.adminFlyers.errors.uploadStorageFailed
          );
          return;
        }

        const supabase = createClient();
        if (supabase) {
          const { error: uploadError } = await supabase.storage
            .from(signPayload.bucket)
            .uploadToSignedUrl(
              signPayload.storagePath,
              signPayload.token,
              pdfFile,
              { contentType: "application/pdf" }
            );
          if (uploadError) {
            setErrorMessage(dict.adminFlyers.errors.uploadStorageFailed);
            return;
          }
        } else {
          const putRes = await fetch(signPayload.signedUrl, {
            method: "PUT",
            headers: { "Content-Type": "application/pdf" },
            body: pdfFile,
          });
          if (!putRes.ok) {
            setErrorMessage(dict.adminFlyers.errors.uploadStorageFailed);
            return;
          }
        }

        storagePath = signPayload.storagePath;
      } catch {
        setErrorMessage(dict.adminFlyers.errors.uploadStorageFailed);
        return;
      } finally {
        setIsUploadingPdf(false);
      }

      await runParseWithAutoFallback(
        ({ skipModels, fallbackOffset, geminiFile }) => ({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            store,
            storagePath,
            singleAttempt: true,
            skipModels,
            fallbackOffset,
            ...(geminiFile ? { geminiFile } : {}),
          }),
        })
      );
      return;
    }

    if (importMode === "pdfUrl") {
      const trimmedUrl = pdfUrl.trim();
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(trimmedUrl);
      } catch {
        setErrorMessage(dict.adminFlyers.errors.invalidPdfUrl);
        return;
      }
      if (parsedUrl.protocol !== "https:") {
        setErrorMessage(dict.adminFlyers.errors.invalidPdfUrl);
        return;
      }

      await runParseWithAutoFallback(
        ({ skipModels, fallbackOffset, geminiFile }) => ({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            store,
            pdfUrl: trimmedUrl,
            singleAttempt: true,
            skipModels,
            fallbackOffset,
            ...(geminiFile ? { geminiFile } : {}),
          }),
        })
      );
      return;
    }

    // Fallback: small images upload
    const validation = validateFlyerFiles(files);
    if (!validation.ok) {
      setErrorMessage(fileErrorMessage(validation.code, dict));
      return;
    }

    await runParseWithAutoFallback(({ skipModels, fallbackOffset }) => {
      const formData = new FormData();
      formData.set("store", store);
      formData.set("singleAttempt", "true");
      if (skipModels.length > 0) {
        formData.set("skipModels", JSON.stringify(skipModels));
      }
      if (fallbackOffset > 0) {
        formData.set("fallbackOffset", String(fallbackOffset));
      }
      for (const file of files) {
        formData.append("files", file);
      }
      return {
        method: "POST",
        body: formData,
      };
    });
  }

  async function handlePublish() {
    if (isPublishingRef.current) return;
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

    isPublishingRef.current = true;
    setIsPublishing(true);
    try {
      const response = await fetch("/api/flyers/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated.data),
      });

      const payload = (await response.json().catch(() => null)) as {
        flyer?: FlyerRow;
        insertedCount?: number;
        error?: string;
      } | null;

      if (!response.ok || !payload?.flyer) {
        setErrorMessage(
          payload?.error || dict.adminFlyers.errors.publishFailed
        );
        return;
      }

      const insertedCount =
        payload.insertedCount ?? validated.data.deals.length;
      const createdFlyer: ManagedFlyerSummary = {
        id: payload.flyer.id,
        store: payload.flyer.store,
        valid_from: payload.flyer.valid_from,
        valid_to: payload.flyer.valid_to,
        status: payload.flyer.status,
        created_at: payload.flyer.created_at,
        deals_count: insertedCount,
        is_expired: payload.flyer.valid_to < todayIso,
      };

      setFlyers((prev) =>
        [createdFlyer, ...prev].sort((a, b) =>
          b.valid_to.localeCompare(a.valid_to)
        )
      );
      setPublishResult({
        flyerId: payload.flyer.id,
        insertedCount,
      });
      setRows([]);
      setParsedWithModel(null);
      clearUploadInputs();
      router.refresh();
    } catch {
      setErrorMessage(dict.adminFlyers.errors.publishFailed);
    } finally {
      isPublishingRef.current = false;
      setIsPublishing(false);
    }
  }

  async function handleDeleteFlyer(flyerId: string) {
    setErrorMessage(null);
    setListNotice(null);
    setDeletingFlyerId(flyerId);

    try {
      const response = await fetch(`/api/flyers/${flyerId}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => null)) as {
        action?: "deleted" | "archived";
        error?: string;
      } | null;

      if (!response.ok || !payload?.action) {
        setErrorMessage(
          payload?.error || dict.adminFlyers.list.deleteFailed
        );
        return;
      }

      if (payload.action === "deleted") {
        setFlyers((prev) => prev.filter((item) => item.id !== flyerId));
        setListNotice(dict.adminFlyers.list.deletedSuccess);
      } else {
        setFlyers((prev) =>
          prev.map((item) =>
            item.id === flyerId ? { ...item, status: "archived" } : item
          )
        );
        setListNotice(dict.adminFlyers.list.archivedNotice);
      }

      setConfirmDeleteId(null);
      router.refresh();
    } catch {
      setErrorMessage(dict.adminFlyers.list.deleteFailed);
    } finally {
      setDeletingFlyerId(null);
    }
  }

  function startEditingFlyerDates(flyer: ManagedFlyerSummary) {
    setConfirmDeleteId(null);
    setEditDatesError(null);
    setListNotice(null);
    setEditingFlyerId(flyer.id);
    setEditStore(flyer.store);
    setEditValidFrom(flyer.valid_from);
    setEditValidTo(flyer.valid_to);
  }

  function applyEditDatePreset(preset: "monWed" | "thuSat" | "monSat") {
    const range = computeDateRangePreset(todayIso, preset);
    setEditValidFrom(range.from);
    setEditValidTo(range.to);
    setEditDatesError(null);
  }

  async function handleSaveFlyerDates(flyerId: string) {
    setEditDatesError(null);
    setErrorMessage(null);
    setListNotice(null);

    if (!editValidFrom || !editValidTo || editValidTo < editValidFrom) {
      setEditDatesError(dict.adminFlyers.errors.invalidDateRange);
      return;
    }

    setSavingDatesFlyerId(flyerId);
    try {
      const response = await fetch(`/api/flyers/${flyerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          store: editStore,
          valid_from: editValidFrom,
          valid_to: editValidTo,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        flyer?: {
          id: string;
          store: StoreSlug;
          valid_from: string;
          valid_to: string;
          is_expired: boolean;
        };
        error?: string;
      } | null;

      if (!response.ok || !payload?.flyer) {
        setEditDatesError(
          payload?.error || dict.adminFlyers.list.updateDatesFailed
        );
        return;
      }

      const updated = payload.flyer;
      setFlyers((prev) =>
        prev
          .map((item) =>
            item.id === updated.id
              ? {
                  ...item,
                  store: updated.store,
                  valid_from: updated.valid_from,
                  valid_to: updated.valid_to,
                  is_expired: updated.is_expired,
                }
              : item
          )
          .sort((a, b) => b.valid_to.localeCompare(a.valid_to))
      );

      setEditingFlyerId(null);
      setListNotice(dict.adminFlyers.list.datesUpdatedSuccess);
      router.refresh();
    } catch {
      setEditDatesError(dict.adminFlyers.list.updateDatesFailed);
    } finally {
      setSavingDatesFlyerId(null);
    }
  }

  async function handleCleanupExpired() {
    setErrorMessage(null);
    setListNotice(null);
    setIsCleaningExpired(true);

    try {
      const response = await fetch("/api/flyers/cleanup-expired", {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as {
        deletedCount?: number;
        archivedCount?: number;
        deletedIds?: string[];
        archivedIds?: string[];
        error?: string;
      } | null;

      if (!response.ok || !payload) {
        setErrorMessage(
          payload?.error || dict.adminFlyers.list.cleanupFailed
        );
        return;
      }

      const deletedSet = new Set(payload.deletedIds ?? []);
      const archivedSet = new Set(payload.archivedIds ?? []);

      setFlyers((prev) =>
        prev
          .filter((item) => !deletedSet.has(item.id))
          .map((item) =>
            archivedSet.has(item.id) ? { ...item, status: "archived" } : item
          )
      );

      const deletedCount = payload.deletedCount ?? 0;
      const archivedCount = payload.archivedCount ?? 0;

      if (deletedCount === 0 && archivedCount === 0) {
        setListNotice(dict.adminFlyers.list.cleanupNothingToDo);
      } else {
        setListNotice(
          `${dict.adminFlyers.list.cleanupResultPrefix}: ${dict.adminFlyers.list.cleanupDeletedLabel} ${deletedCount}, ${dict.adminFlyers.list.cleanupArchivedLabel} ${archivedCount}.`
        );
      }

      setConfirmCleanup(false);
      router.refresh();
    } catch {
      setErrorMessage(dict.adminFlyers.list.cleanupFailed);
    } finally {
      setIsCleaningExpired(false);
    }
  }

  const actionableExpiredCount = flyers.filter(
    (item) => item.is_expired && item.status !== "archived"
  ).length;
  const expiredTotalCount = flyers.filter((item) => item.is_expired).length;

  function resetForAnotherFlyer() {
    clearUploadInputs();
    setRows([]);
    setParsedWithModel(null);
    setPublishResult(null);
    setErrorMessage(null);
  }

  const isBusy = isUploadingPdf || isParsing || isPublishing;
  const canParse =
    importMode === "pdfFile"
      ? Boolean(pdfFile)
      : importMode === "pdfUrl"
        ? pdfUrl.trim().length > 0
        : files.length > 0;
  const totalSelectedBytes = files.reduce((sum, file) => sum + file.size, 0);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-5 bg-background px-4 py-6 shadow-[0_0_40px_rgba(25,29,26,0.06)]">
      <AdminNavTabs
        adminEmail={adminEmail}
        title={dict.adminFlyers.title}
        subtitle={dict.adminFlyers.subtitle}
      />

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

      {/* Quick Flyer PDF Sources */}
      <Card>
        <CardHeader className="py-3.5 pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <FileText className="h-4 w-4 shrink-0 text-primary" />
                <span>{dict.adminFlyers.quickSources.title}</span>
              </CardTitle>
              <CardDescription className="mt-1 text-xs leading-relaxed">
                {dict.adminFlyers.quickSources.tip}
              </CardDescription>
            </div>
            <Button
              id="admin-quick-sources-toggle"
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={sourcesExpanded}
              onClick={() => setSourcesExpanded((prev) => !prev)}
              className="h-8 shrink-0 gap-1 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <span>
                {sourcesExpanded
                  ? dict.adminFlyers.quickSources.collapseCta
                  : dict.adminFlyers.quickSources.expandCta}
              </span>
              {sourcesExpanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        </CardHeader>

        {sourcesExpanded && (
          <CardContent className="pt-0 pb-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {FLYER_PDF_SOURCES.map((group) => {
                const isSelected = store === group.store;
                return (
                  <div
                    key={group.store}
                    className={cn(
                      "rounded-2xl border p-3 transition-colors",
                      isSelected
                        ? "border-primary/45 bg-accent/35"
                        : "border-border bg-secondary/25"
                    )}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setStore(group.store)}
                        className="flex items-center gap-2 text-left text-xs font-semibold text-foreground hover:text-primary cursor-pointer"
                      >
                        <span
                          className={cn(
                            "h-2 w-2 shrink-0 rounded-full",
                            group.store === "biedronka"
                              ? "bg-[#E1251B]"
                              : "bg-[#0050AA]"
                          )}
                        />
                        <span>{dict.stores[group.store]}</span>
                      </button>
                      {isSelected && (
                        <Badge variant="accent" className="px-2 py-0 text-[10px]">
                          {dict.adminFlyers.quickSources.activeStoreBadge}
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {group.links.map((source) => (
                        <a
                          key={source.id}
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-card px-2.5 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent/50"
                        >
                          <span className="truncate">{source.name}</span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <Badge
                              variant={
                                source.kind === "pdf" ? "accent" : "secondary"
                              }
                              className="px-1.5 py-0 font-mono text-[10px]"
                            >
                              {source.kind === "pdf"
                                ? dict.adminFlyers.quickSources.pdfBadge
                                : dict.adminFlyers.quickSources.officialBadge}
                            </Badge>
                            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground transition-colors group-hover:text-primary" />
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        )}
      </Card>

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

          {/* Quick date preset chips */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {dict.adminFlyers.datePresets.label}:
            </span>
            {(
              [
                { id: "monWed", label: dict.adminFlyers.datePresets.monWed },
                { id: "thuSat", label: dict.adminFlyers.datePresets.thuSat },
                { id: "monSat", label: dict.adminFlyers.datePresets.monSat },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                id={`admin-date-preset-${preset.id}`}
                type="button"
                onClick={() => applyDatePreset(preset.id)}
                className="rounded-full border border-border bg-secondary/60 px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-primary cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Import mode switcher */}
          <div className="grid grid-cols-1 gap-2 rounded-2xl bg-secondary/65 p-1.5 sm:grid-cols-3">
            {(
              [
                {
                  id: "pdfFile" as const,
                  label: dict.adminFlyers.inputModes.pdfFile,
                  icon: FileText,
                },
                {
                  id: "pdfUrl" as const,
                  label: dict.adminFlyers.inputModes.pdfUrl,
                  icon: Link2,
                },
                {
                  id: "images" as const,
                  label: dict.adminFlyers.inputModes.images,
                  icon: ImageIcon,
                },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = importMode === id;
              return (
                <button
                  key={id}
                  id={`admin-import-mode-${id}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setImportMode(id);
                    setErrorMessage(null);
                  }}
                  className={cn(
                    "flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-all cursor-pointer",
                    active
                      ? "bg-card text-primary shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          {/* Mode A: Whole PDF via Supabase Storage */}
          {importMode === "pdfFile" && (
            <div className="space-y-2">
              <Label htmlFor="admin-flyer-pdf">
                {dict.adminFlyers.pdfFileLabel}
              </Label>
              <input
                ref={pdfInputRef}
                id="admin-flyer-pdf"
                type="file"
                accept={ALLOWED_PDF_ACCEPT}
                onChange={handlePdfFileSelected}
                className="sr-only"
              />
              <button
                id="admin-pdf-dropzone"
                type="button"
                onClick={() => pdfInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-secondary/40 px-4 py-6 text-center transition-colors hover:border-primary/50 hover:bg-accent/35 cursor-pointer"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-card text-savings shadow-2xs">
                  <FileText className="h-5 w-5" />
                </span>
                <span className="text-sm font-semibold text-foreground">
                  {dict.adminFlyers.pdfDropTitle}
                </span>
                <span className="text-xs text-muted-foreground">
                  {dict.adminFlyers.pdfDropHint}
                </span>
              </button>

              {pdfFile && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2.5 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-savings" />
                    <span className="truncate font-medium text-foreground">
                      {pdfFile.name}
                    </span>
                    <span className="shrink-0 font-mono text-muted-foreground">
                      {formatBytes(pdfFile.size)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPdfFile(null)}
                    aria-label={`${dict.adminFlyers.removeFileAria}: ${pdfFile.name}`}
                    className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-destructive cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Mode B: Direct HTTPS PDF URL */}
          {importMode === "pdfUrl" && (
            <div className="space-y-2">
              <Label htmlFor="admin-flyer-pdf-url">
                {dict.adminFlyers.pdfUrlLabel}
              </Label>
              <Input
                id="admin-flyer-pdf-url"
                type="url"
                inputMode="url"
                placeholder={dict.adminFlyers.pdfUrlPlaceholder}
                value={pdfUrl}
                onChange={(e) => {
                  setPdfUrl(e.target.value);
                  setErrorMessage(null);
                }}
              />
              <p className="text-xs leading-relaxed text-muted-foreground">
                {dict.adminFlyers.pdfUrlHint}
              </p>
            </div>
          )}

          {/* Mode C: Existing small images fallback */}
          {importMode === "images" && (
            <div className="space-y-2">
              <Label htmlFor="admin-flyer-files">
                {dict.adminFlyers.filesLabel}
              </Label>
              <input
                ref={fileInputRef}
                id="admin-flyer-files"
                type="file"
                accept={ALLOWED_IMAGE_ACCEPT}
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
                          <ImageIcon className="h-4 w-4 shrink-0 text-primary" />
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
          )}

          {/* Actions */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              id="admin-parse-flyer-button"
              type="button"
              size="lg"
              className="flex-1"
              disabled={isBusy || !canParse}
              onClick={handleParse}
            >
              {isUploadingPdf || isParsing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span>
                {isUploadingPdf
                  ? dict.adminFlyers.uploadingPdfCta
                  : isParsing
                    ? `${dict.adminFlyers.parsingCta} (${attemptElapsedSec} ${dict.adminFlyers.elapsedSecondsUnit})`
                    : dict.adminFlyers.parseCta}
              </span>
            </Button>
            <Button
              id="admin-add-manual-row-button"
              type="button"
              variant="outline"
              size="lg"
              disabled={isBusy}
              onClick={addManualRow}
            >
              <Plus className="h-4 w-4" />
              <span>{dict.adminFlyers.addManualRowCta}</span>
            </Button>
          </div>

          {isParsing && parseStatusText && (
            <div
              role="status"
              className="flex items-start justify-between gap-3 rounded-xl border border-primary/25 bg-accent/60 px-3.5 py-2.5 text-xs leading-relaxed text-foreground"
            >
              <div className="flex items-start gap-2.5">
                <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-primary" />
                <span>{parseStatusText}</span>
              </div>
              <span className="shrink-0 font-mono font-semibold text-primary tabular-nums">
                {attemptElapsedSec} {dict.adminFlyers.elapsedSecondsUnit}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Editable preview table */}
      {rows.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>
                  {dict.adminFlyers.previewTitle} ({rows.length}{" "}
                  {dict.adminFlyers.previewCountSuffix})
                </CardTitle>
                {parsedWithModel && (
                  <Badge variant="accent" className="font-mono text-[10px]">
                    {dict.adminFlyers.parsedByModelLabel}:{" "}
                    {getModelDisplayLabel(parsedWithModel)}
                  </Badge>
                )}
              </div>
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
            {/* Mobile stacked editable cards (< md) */}
            <div className="space-y-3 md:hidden">
              {rows.map((row, idx) => (
                <div
                  key={`mobile-${row.key}`}
                  className="space-y-3 rounded-2xl border border-border bg-background p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-muted-foreground">
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeRow(row.key)}
                      aria-label={dict.adminFlyers.removeRowAria}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">
                      {dict.adminFlyers.columns.name}
                    </Label>
                    <Input
                      value={row.name}
                      onChange={(e) =>
                        updateRow(row.key, "name", e.target.value)
                      }
                      className="h-10 rounded-lg text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label className="text-xs">
                        {dict.adminFlyers.columns.category}
                      </Label>
                      <Input
                        value={row.category}
                        onChange={(e) =>
                          updateRow(row.key, "category", e.target.value)
                        }
                        className="h-9 rounded-lg text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">
                        {dict.adminFlyers.columns.weightG}
                      </Label>
                      <Input
                        type="number"
                        min={1}
                        step={1}
                        value={row.package_weight_g}
                        onChange={(e) =>
                          updateRow(row.key, "package_weight_g", e.target.value)
                        }
                        className="h-9 rounded-lg font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label className="text-xs">
                        {dict.adminFlyers.columns.promoPrice}
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.promo_price_pln}
                        onChange={(e) =>
                          updateRow(row.key, "promo_price_pln", e.target.value)
                        }
                        className="h-9 rounded-lg font-mono text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">
                        {dict.adminFlyers.columns.regularPrice}
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder={dict.adminFlyers.regularPricePlaceholder}
                        value={row.regular_price_pln}
                        onChange={(e) =>
                          updateRow(
                            row.key,
                            "regular_price_pln",
                            e.target.value
                          )
                        }
                        className="h-9 rounded-lg font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs">
                      {dict.adminFlyers.columns.condition}
                    </Label>
                    <Input
                      placeholder={dict.adminFlyers.conditionPlaceholder}
                      value={row.promo_condition}
                      onChange={(e) =>
                        updateRow(row.key, "promo_condition", e.target.value)
                      }
                      className="h-9 rounded-lg text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">
                        {dict.adminFlyers.columns.kcal}
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        step="1"
                        value={row.kcal}
                        onChange={(e) =>
                          updateRow(row.key, "kcal", e.target.value)
                        }
                        className="h-9 rounded-lg px-2 font-mono text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">
                        {dict.adminFlyers.columns.protein}
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.1"
                        value={row.protein}
                        onChange={(e) =>
                          updateRow(row.key, "protein", e.target.value)
                        }
                        className="h-9 rounded-lg px-2 font-mono text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">
                        {dict.adminFlyers.columns.fat}
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.1"
                        value={row.fat}
                        onChange={(e) =>
                          updateRow(row.key, "fat", e.target.value)
                        }
                        className="h-9 rounded-lg px-2 font-mono text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] text-muted-foreground">
                        {dict.adminFlyers.columns.carbs}
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.1"
                        value={row.carbs}
                        onChange={(e) =>
                          updateRow(row.key, "carbs", e.target.value)
                        }
                        className="h-9 rounded-lg px-2 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop editable table (>= md) */}
            <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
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

      {/* Existing flyers management list */}
      <Card>
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CalendarRange className="h-4 w-4 text-primary" />
              <span>
                {dict.adminFlyers.list.title} ({flyers.length})
              </span>
            </CardTitle>
            <CardDescription className="mt-1">
              {dict.adminFlyers.list.subtitle}
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {confirmCleanup ? (
              <>
                <Button
                  id="admin-cleanup-confirm-button"
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={isCleaningExpired}
                  onClick={handleCleanupExpired}
                >
                  {isCleaningExpired
                    ? dict.adminFlyers.list.cleaningExpiredCta
                    : dict.adminFlyers.list.confirmCleanupCta}
                </Button>
                <Button
                  id="admin-cleanup-cancel-button"
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isCleaningExpired}
                  onClick={() => setConfirmCleanup(false)}
                >
                  {dict.adminFlyers.list.cancelCta}
                </Button>
              </>
            ) : (
              <Button
                id="admin-cleanup-expired-button"
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  isCleaningExpired ||
                  deletingFlyerId !== null ||
                  actionableExpiredCount === 0
                }
                onClick={() => setConfirmCleanup(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  {dict.adminFlyers.list.cleanupExpiredCta}
                  {expiredTotalCount > 0 ? ` (${expiredTotalCount})` : ""}
                </span>
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {listNotice && (
            <p
              role="status"
              className="rounded-xl bg-accent px-3.5 py-2.5 text-xs leading-relaxed text-accent-foreground"
            >
              {listNotice}
            </p>
          )}

          {flyers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-secondary/40 px-4 py-6 text-center text-sm text-muted-foreground">
              {dict.adminFlyers.list.empty}
            </p>
          ) : (
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {flyers.map((flyer) => {
                const isConfirming = confirmDeleteId === flyer.id;
                const isDeleting = deletingFlyerId === flyer.id;
                const isEditingDates = editingFlyerId === flyer.id;
                const isSavingDates = savingDatesFlyerId === flyer.id;

                return (
                  <li key={flyer.id} className="space-y-3 p-3.5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                            <span
                              className={cn(
                                "h-2 w-2 rounded-full",
                                flyer.store === "biedronka"
                                  ? "bg-[#E1251B]"
                                  : "bg-[#0050AA]"
                              )}
                            />
                            {dict.stores[flyer.store]}
                          </span>

                          {flyer.is_expired ? (
                            <Badge variant="savings">
                              {dict.adminFlyers.list.statusExpired}
                            </Badge>
                          ) : (
                            <Badge variant="accent">
                              {dict.adminFlyers.list.statusActive}
                            </Badge>
                          )}

                          {flyer.status === "archived" && (
                            <Badge variant="secondary">
                              {dict.adminFlyers.list.statusArchived}
                            </Badge>
                          )}

                          {flyer.status === "draft" && (
                            <Badge variant="outline">
                              {dict.adminFlyers.list.statusDraft}
                            </Badge>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span className="font-mono tabular-nums">
                            {flyer.valid_from} – {flyer.valid_to}
                          </span>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            {flyer.deals_count}{" "}
                            {dict.adminFlyers.list.dealsCountSuffix}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {isConfirming ? (
                          <>
                            <Button
                              id={`admin-confirm-delete-${flyer.id}`}
                              type="button"
                              variant="destructive"
                              size="sm"
                              disabled={isDeleting}
                              onClick={() => handleDeleteFlyer(flyer.id)}
                            >
                              {isDeleting
                                ? dict.adminFlyers.list.deletingCta
                                : dict.adminFlyers.list.confirmDeleteCta}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              {dict.adminFlyers.list.cancelCta}
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              id={`admin-edit-dates-${flyer.id}`}
                              type="button"
                              variant={isEditingDates ? "secondary" : "outline"}
                              size="sm"
                              disabled={
                                isDeleting || isCleaningExpired || isSavingDates
                              }
                              onClick={() =>
                                isEditingDates
                                  ? setEditingFlyerId(null)
                                  : startEditingFlyerDates(flyer)
                              }
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>{dict.adminFlyers.list.editDatesCta}</span>
                            </Button>
                            <Button
                              id={`admin-delete-flyer-${flyer.id}`}
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={
                                isDeleting || isCleaningExpired || isSavingDates
                              }
                              onClick={() => {
                                setEditingFlyerId(null);
                                setEditDatesError(null);
                                setConfirmDeleteId(flyer.id);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>{dict.adminFlyers.list.deleteCta}</span>
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {isEditingDates && (
                      <div className="space-y-3 rounded-xl border border-primary/25 bg-secondary/45 p-3">
                        <div className="space-y-1">
                          <Label className="text-xs">
                            {dict.adminFlyers.list.storeShort}
                          </Label>
                          <div className="grid grid-cols-2 gap-2">
                            {(["biedronka", "lidl"] as const).map((slug) => {
                              const active = editStore === slug;
                              return (
                                <button
                                  key={slug}
                                  id={`flyer-edit-store-${flyer.id}-${slug}`}
                                  type="button"
                                  aria-pressed={active}
                                  disabled={isSavingDates}
                                  onClick={() => {
                                    setEditStore(slug);
                                    setEditDatesError(null);
                                  }}
                                  className={cn(
                                    "flex h-9 items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60",
                                    active
                                      ? "border-primary bg-accent text-primary"
                                      : "border-border bg-card text-foreground hover:bg-secondary/60"
                                  )}
                                >
                                  <span
                                    className={cn(
                                      "h-2 w-2 rounded-full",
                                      slug === "biedronka"
                                        ? "bg-[#E1251B]"
                                        : "bg-[#0050AA]"
                                    )}
                                  />
                                  <span>{dict.stores[slug]}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label
                              htmlFor={`flyer-edit-from-${flyer.id}`}
                              className="text-xs"
                            >
                              {dict.adminFlyers.list.validFromShort}
                            </Label>
                            <Input
                              id={`flyer-edit-from-${flyer.id}`}
                              type="date"
                              value={editValidFrom}
                              disabled={isSavingDates}
                              onChange={(e) => {
                                setEditValidFrom(e.target.value);
                                setEditDatesError(null);
                              }}
                              className="h-9 bg-card text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label
                              htmlFor={`flyer-edit-to-${flyer.id}`}
                              className="text-xs"
                            >
                              {dict.adminFlyers.list.validToShort}
                            </Label>
                            <Input
                              id={`flyer-edit-to-${flyer.id}`}
                              type="date"
                              value={editValidTo}
                              disabled={isSavingDates}
                              onChange={(e) => {
                                setEditValidTo(e.target.value);
                                setEditDatesError(null);
                              }}
                              className="h-9 bg-card text-xs"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            {(
                              [
                                ["monWed", dict.adminFlyers.datePresets.monWed],
                                ["thuSat", dict.adminFlyers.datePresets.thuSat],
                                ["monSat", dict.adminFlyers.datePresets.monSat],
                              ] as const
                            ).map(([preset, label]) => (
                              <button
                                key={preset}
                                type="button"
                                disabled={isSavingDates}
                                onClick={() => applyEditDatePreset(preset)}
                                className="rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary cursor-pointer disabled:opacity-60"
                              >
                                {label}
                              </button>
                            ))}
                          </div>

                          <div className="flex items-center gap-2">
                            <Button
                              id={`admin-save-dates-${flyer.id}`}
                              type="button"
                              size="sm"
                              disabled={isSavingDates}
                              onClick={() => void handleSaveFlyerDates(flyer.id)}
                            >
                              {isSavingDates ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Check className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {isSavingDates
                                  ? dict.adminFlyers.list.savingDatesCta
                                  : dict.adminFlyers.list.saveDatesCta}
                              </span>
                            </Button>
                            <Button
                              id={`admin-cancel-dates-${flyer.id}`}
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isSavingDates}
                              onClick={() => {
                                setEditingFlyerId(null);
                                setEditDatesError(null);
                              }}
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>{dict.adminFlyers.list.cancelCta}</span>
                            </Button>
                          </div>
                        </div>

                        {editDatesError && (
                          <p
                            role="alert"
                            className="flex items-center gap-1.5 text-xs font-medium text-destructive"
                          >
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span>{editDatesError}</span>
                          </p>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
