import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { AiUsageLogRow, Database } from "@/types/database";

export const UsagePeriodSchema = z.enum(["today", "7d", "30d", "all"]);
export const UsageSortSchema = z.enum([
  "tokens_desc",
  "tokens_asc",
  "requests_desc",
  "recent",
]);

export type UsagePeriod = z.infer<typeof UsagePeriodSchema>;
export type UsageSort = z.infer<typeof UsageSortSchema>;

export type QuotaMetric = {
  used: number;
  limit: number;
  remaining: number;
  percent: number;
};

export type AdminUsageUserRow = {
  user_id: string;
  email: string;
  requests_count: number;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  last_active_at: string | null;
};

export type AdminUsageReport = {
  period: UsagePeriod;
  sort: UsageSort;
  generatedAt: string;
  quota: {
    requests: QuotaMetric;
    tokens: QuotaMetric;
  };
  periodTotals: {
    requestsCount: number;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  usersCount: number;
  users: AdminUsageUserRow[];
};

const DEFAULT_FREE_DAILY_REQUEST_LIMIT = 250;
const DEFAULT_FREE_DAILY_TOKEN_LIMIT = 1_000_000;
const MAX_USER_PAGES = 10;
const USERS_PER_PAGE = 200;

function parsePositiveIntEnv(
  raw: string | undefined,
  fallback: number
): number {
  if (!raw) return fallback;
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.floor(parsed);
}

function buildQuotaMetric(used: number, limit: number): QuotaMetric {
  const safeLimit = Math.max(1, limit);
  const remaining = Math.max(0, safeLimit - used);
  const percent = Math.min(100, Math.round((used / safeLimit) * 1000) / 10);
  return { used, limit: safeLimit, remaining, percent };
}

/**
 * Computes the UTC ISO timestamp corresponding to 00:00:00 today in Europe/Warsaw.
 */
function getWarsawDayStartUtcIso(): string {
  const now = new Date();
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = Number(dateParts.find((p) => p.type === "year")?.value);
  const month = Number(dateParts.find((p) => p.type === "month")?.value);
  const day = Number(dateParts.find((p) => p.type === "day")?.value);

  const utcMidnight = Date.UTC(year, month - 1, day, 0, 0, 0);
  const tzParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Warsaw",
    timeZoneName: "shortOffset",
  }).formatToParts(new Date(utcMidnight));

  const offsetText =
    tzParts.find((p) => p.type === "timeZoneName")?.value ?? "GMT+1";
  const match = offsetText.match(/GMT([+-]\d{1,2})(?::(\d{2}))?/i);
  const offsetHours = match ? Number(match[1]) : 1;
  const offsetMinutes = match && match[2] ? Number(match[2]) : 0;
  const sign = offsetHours < 0 ? -1 : 1;
  const totalOffsetMs =
    (Math.abs(offsetHours) * 60 + offsetMinutes) * 60 * 1000 * sign;

  return new Date(utcMidnight - totalOffsetMs).toISOString();
}

function getPeriodCutoffIso(period: UsagePeriod): string | null {
  switch (period) {
    case "today":
      return getWarsawDayStartUtcIso();
    case "7d":
      return new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    case "30d":
      return new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    case "all":
      return null;
  }
}

async function fetchLogsSince(
  admin: SupabaseClient<Database>,
  cutoffIso: string | null
): Promise<
  Pick<
    AiUsageLogRow,
    "user_id" | "input_tokens" | "output_tokens" | "total_tokens" | "created_at"
  >[]
> {
  const rows: Pick<
    AiUsageLogRow,
    "user_id" | "input_tokens" | "output_tokens" | "total_tokens" | "created_at"
  >[] = [];

  const pageSize = 1000;
  for (let offset = 0; offset < 10_000; offset += pageSize) {
    let query = admin
      .from("ai_usage_logs")
      .select("user_id, input_tokens, output_tokens, total_tokens, created_at")
      .order("created_at", { ascending: false })
      .range(offset, offset + pageSize - 1);

    if (cutoffIso) {
      query = query.gte("created_at", cutoffIso);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(`Failed to query ai_usage_logs: ${error.message}`);
    }

    if (!data || data.length === 0) {
      break;
    }

    rows.push(...data);
    if (data.length < pageSize) {
      break;
    }
  }

  return rows;
}

async function listAllAuthUsers(admin: SupabaseClient<Database>) {
  const allUsers: {
    id: string;
    email?: string;
    last_sign_in_at?: string;
    created_at: string;
  }[] = [];

  for (let page = 1; page <= MAX_USER_PAGES; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: USERS_PER_PAGE,
    });
    if (error) {
      throw new Error(`Failed to list users: ${error.message}`);
    }

    const batch = data?.users ?? [];
    for (const user of batch) {
      allUsers.push({
        id: user.id,
        email: user.email,
        last_sign_in_at: user.last_sign_in_at,
        created_at: user.created_at,
      });
    }

    if (batch.length < USERS_PER_PAGE) {
      break;
    }
  }

  return allUsers;
}

function sortUserRows(
  rows: AdminUsageUserRow[],
  sort: UsageSort
): AdminUsageUserRow[] {
  const sorted = [...rows];
  sorted.sort((a, b) => {
    switch (sort) {
      case "tokens_asc":
        if (a.total_tokens !== b.total_tokens) {
          return a.total_tokens - b.total_tokens;
        }
        return a.email.localeCompare(b.email);
      case "requests_desc":
        if (b.requests_count !== a.requests_count) {
          return b.requests_count - a.requests_count;
        }
        return b.total_tokens - a.total_tokens;
      case "recent": {
        const aTime = a.last_active_at ? Date.parse(a.last_active_at) : 0;
        const bTime = b.last_active_at ? Date.parse(b.last_active_at) : 0;
        if (bTime !== aTime) {
          return bTime - aTime;
        }
        return b.total_tokens - a.total_tokens;
      }
      case "tokens_desc":
      default:
        if (b.total_tokens !== a.total_tokens) {
          return b.total_tokens - a.total_tokens;
        }
        return b.requests_count - a.requests_count;
    }
  });
  return sorted;
}

export async function getAdminUsageReport(
  admin: SupabaseClient<Database>,
  options: { period: UsagePeriod; sort: UsageSort }
): Promise<AdminUsageReport> {
  const requestLimit = parsePositiveIntEnv(
    process.env.GEMINI_FREE_DAILY_REQUEST_LIMIT,
    DEFAULT_FREE_DAILY_REQUEST_LIMIT
  );
  const tokenLimit = parsePositiveIntEnv(
    process.env.GEMINI_FREE_DAILY_TOKEN_LIMIT,
    DEFAULT_FREE_DAILY_TOKEN_LIMIT
  );

  const todayStartIso = getWarsawDayStartUtcIso();
  const periodCutoffIso = getPeriodCutoffIso(options.period);

  const [todayLogs, periodLogs, authUsers] = await Promise.all([
    fetchLogsSince(admin, todayStartIso),
    options.period === "today"
      ? Promise.resolve(null)
      : fetchLogsSince(admin, periodCutoffIso),
    listAllAuthUsers(admin),
  ]);

  const effectivePeriodLogs = periodLogs ?? todayLogs;

  const todayRequestsUsed = todayLogs.length;
  const todayTokensUsed = todayLogs.reduce(
    (sum, row) => sum + (row.total_tokens || 0),
    0
  );

  let periodInputTokens = 0;
  let periodOutputTokens = 0;
  let periodTotalTokens = 0;

  const aggByUser = new Map<
    string,
    {
      requests_count: number;
      input_tokens: number;
      output_tokens: number;
      total_tokens: number;
      last_active_at: string | null;
    }
  >();

  for (const log of effectivePeriodLogs) {
    periodInputTokens += log.input_tokens || 0;
    periodOutputTokens += log.output_tokens || 0;
    periodTotalTokens += log.total_tokens || 0;

    if (!log.user_id) {
      continue;
    }

    const existing = aggByUser.get(log.user_id) ?? {
      requests_count: 0,
      input_tokens: 0,
      output_tokens: 0,
      total_tokens: 0,
      last_active_at: null,
    };

    existing.requests_count += 1;
    existing.input_tokens += log.input_tokens || 0;
    existing.output_tokens += log.output_tokens || 0;
    existing.total_tokens += log.total_tokens || 0;
    if (
      !existing.last_active_at ||
      log.created_at > existing.last_active_at
    ) {
      existing.last_active_at = log.created_at;
    }

    aggByUser.set(log.user_id, existing);
  }

  const joinedUsers: AdminUsageUserRow[] = authUsers.map((user) => {
    const agg = aggByUser.get(user.id);
    return {
      user_id: user.id,
      email: user.email ?? user.id,
      requests_count: agg?.requests_count ?? 0,
      input_tokens: agg?.input_tokens ?? 0,
      output_tokens: agg?.output_tokens ?? 0,
      total_tokens: agg?.total_tokens ?? 0,
      last_active_at:
        agg?.last_active_at ?? user.last_sign_in_at ?? user.created_at ?? null,
    };
  });

  const sortedUsers = sortUserRows(joinedUsers, options.sort);

  return {
    period: options.period,
    sort: options.sort,
    generatedAt: new Date().toISOString(),
    quota: {
      requests: buildQuotaMetric(todayRequestsUsed, requestLimit),
      tokens: buildQuotaMetric(todayTokensUsed, tokenLimit),
    },
    periodTotals: {
      requestsCount: effectivePeriodLogs.length,
      inputTokens: periodInputTokens,
      outputTokens: periodOutputTokens,
      totalTokens: periodTotalTokens,
    },
    usersCount: sortedUsers.length,
    users: sortedUsers,
  };
}
