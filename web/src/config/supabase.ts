/**
 * The only Supabase settings the game reads.
 * Leave either value empty and the scoreboard stays offline.
 * The anon key is public; row level security in web/supabase/schema.sql is the lock.
 */
export const supabaseConfig = {
  url: "https://vgvldoxqxkzdowcwuose.supabase.co",
  anonKey: "sb_publishable_YnfZ2-9HaPye9qPteWk_yg_ruco6seh",
};

export function supabaseConfigured(
  config: { url: string; anonKey: string } = supabaseConfig,
): boolean {
  const url = config.url.trim();
  const key = config.anonKey.trim();
  if (!url || !key) return false;
  if (url.includes("YOUR_PROJECT") || key.includes("YOUR_ANON")) return false;
  return true;
}
