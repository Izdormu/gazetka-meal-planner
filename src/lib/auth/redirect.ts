const CONTROL_CHAR_REGEX = /[\u0000-\u001f\u007f]/;
const DUMMY_ORIGIN = "http://localhost";

/**
 * Ensures an internal redirect target stays on the same origin and rejects
 * protocol-relative URLs, backslashes, and ASCII control characters.
 */
export function sanitizeNextPath(
  next: string | null | undefined,
  fallback = "/plan"
): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return fallback;
  }

  if (next.includes("\\") || CONTROL_CHAR_REGEX.test(next)) {
    return fallback;
  }

  try {
    const resolved = new URL(next, DUMMY_ORIGIN);
    if (resolved.origin !== DUMMY_ORIGIN) {
      return fallback;
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return fallback;
  }
}
