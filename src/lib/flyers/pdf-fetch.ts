import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { MAX_PDF_UPLOAD_BYTES } from "@/lib/flyer-upload";

const PDF_MAGIC_BYTES = [0x25, 0x50, 0x44, 0x46, 0x2d] as const; // "%PDF-"
const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 25_000;

export type RemotePdfFetchErrorCode =
  | "invalid_url"
  | "unsafe_url"
  | "html_returned"
  | "not_pdf"
  | "too_large"
  | "fetch_failed";

export type RemotePdfFetchResult =
  | { ok: true; bytes: Uint8Array; fileName: string }
  | { ok: false; code: RemotePdfFetchErrorCode; status?: number };

export function hasPdfMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < PDF_MAGIC_BYTES.length) {
    return false;
  }
  return PDF_MAGIC_BYTES.every((expected, idx) => bytes[idx] === expected);
}

function looksLikeHtml(bytes: Uint8Array): boolean {
  const head = Buffer.from(bytes.subarray(0, 256))
    .toString("utf8")
    .trimStart()
    .toLowerCase();
  return head.startsWith("<!doctype") || head.startsWith("<html");
}

function isPrivateIpv4(ip: string): boolean {
  const octets = ip.split(".").map((part) => Number(part));
  if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    return isPrivateIpv4(ip);
  }
  if (version !== 6) {
    return true;
  }

  const normalized = ip.toLowerCase();
  if (normalized === "::" || normalized === "::1") return true;
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
  if (
    normalized.startsWith("fe8") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb")
  ) {
    return true;
  }
  if (normalized.startsWith("ff")) return true;

  const mappedPrefix = "::ffff:";
  if (normalized.startsWith(mappedPrefix)) {
    const rest = normalized.slice(mappedPrefix.length);
    if (isIP(rest) === 4) {
      return isPrivateIpv4(rest);
    }
    return true;
  }

  return false;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/\.$/, "");
  if (!lower || lower === "localhost") return true;
  if (
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }
  return false;
}

async function assertSafePublicHttpsUrl(
  rawUrl: string
): Promise<{ ok: true; url: URL } | { ok: false; code: "invalid_url" | "unsafe_url" }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, code: "invalid_url" };
  }

  if (parsed.protocol !== "https:") {
    return { ok: false, code: "invalid_url" };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, code: "unsafe_url" };
  }

  const rawHost = parsed.hostname.replace(/^\[|\]$/g, "");
  if (isBlockedHostname(rawHost)) {
    return { ok: false, code: "unsafe_url" };
  }

  if (isIP(rawHost) !== 0) {
    return isPrivateOrReservedIp(rawHost)
      ? { ok: false, code: "unsafe_url" }
      : { ok: true, url: parsed };
  }

  try {
    const records = await lookup(rawHost, { all: true, verbatim: true });
    if (!records || records.length === 0) {
      return { ok: false, code: "unsafe_url" };
    }
    for (const record of records) {
      if (isPrivateOrReservedIp(record.address)) {
        return { ok: false, code: "unsafe_url" };
      }
    }
  } catch {
    return { ok: false, code: "unsafe_url" };
  }

  return { ok: true, url: parsed };
}

function inferPdfFileName(url: URL): string {
  const base = url.pathname.split("/").filter(Boolean).pop() ?? "flyer.pdf";
  return base.toLowerCase().endsWith(".pdf") ? base : `${base}.pdf`;
}

/**
 * Downloads a remote HTTPS PDF with basic SSRF protection (blocks non-HTTPS,
 * private/loopback/link-local IPs across DNS records and redirects), strict
 * byte limit enforcement, Content-Type verification, and %PDF- magic-byte check.
 */
export async function fetchRemotePdfSafely(
  rawUrl: string,
  maxBytes: number = MAX_PDF_UPLOAD_BYTES
): Promise<RemotePdfFetchResult> {
  let currentUrl = rawUrl.trim();
  let response: Response | null = null;
  let finalUrl: URL | null = null;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const check = await assertSafePublicHttpsUrl(currentUrl);
    if (!check.ok) {
      return check;
    }

    finalUrl = check.url;

    try {
      response = await fetch(check.url.toString(), {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          Accept: "application/pdf,*/*;q=0.8",
        },
      });
    } catch {
      return { ok: false, code: "fetch_failed" };
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || hop === MAX_REDIRECTS) {
        return { ok: false, code: "fetch_failed", status: response.status };
      }
      try {
        currentUrl = new URL(location, check.url).toString();
      } catch {
        return { ok: false, code: "invalid_url" };
      }
      continue;
    }

    break;
  }

  if (!response || !finalUrl) {
    return { ok: false, code: "fetch_failed" };
  }

  if (!response.ok) {
    return { ok: false, code: "fetch_failed", status: response.status };
  }

  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (
    contentType.includes("text/html") ||
    contentType.includes("application/xhtml+xml")
  ) {
    return { ok: false, code: "html_returned" };
  }

  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredSize = Number(contentLengthHeader);
    if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
      return { ok: false, code: "too_large" };
    }
  }

  let bytes: Uint8Array;
  if (response.body) {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;

        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => undefined);
          return { ok: false, code: "too_large" };
        }
        chunks.push(value);
      }
    } catch {
      return { ok: false, code: "fetch_failed" };
    }

    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    bytes = merged;
  } else {
    try {
      const buf = new Uint8Array(await response.arrayBuffer());
      if (buf.byteLength > maxBytes) {
        return { ok: false, code: "too_large" };
      }
      bytes = buf;
    } catch {
      return { ok: false, code: "fetch_failed" };
    }
  }

  if (!hasPdfMagicBytes(bytes)) {
    if (looksLikeHtml(bytes)) {
      return { ok: false, code: "html_returned" };
    }
    return { ok: false, code: "not_pdf" };
  }

  return {
    ok: true,
    bytes,
    fileName: inferPdfFileName(finalUrl),
  };
}
