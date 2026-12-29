import { cookies } from "next/headers";
import { LANGUAGE_COOKIE_NAME, normalizeLocale, type Locale } from "./index";

/**
 * Reads the persisted UI/AI locale cookie ('pl' | 'ua') on the server.
 */
export async function getServerLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  return normalizeLocale(cookieStore.get(LANGUAGE_COOKIE_NAME)?.value);
}
