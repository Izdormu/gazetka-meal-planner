export function getSupabaseConfig(): {
  url: string | null;
  anonKey: string | null;
  isConfigured: boolean;
} {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || null;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || null;

  return {
    url,
    anonKey,
    isConfigured: Boolean(url && anonKey),
  };
}
