export const GAME_NAME = "LIFE SIMULATOR MMO";

export const GAME_VERSION = "0.0.1";

export const GAME_CURRENCY = "LSC";

export const GAME_DESCRIPTION =
  "An online modern life simulation game.";

export interface SupabasePublicConfig {
  url: string;
  publishableKey: string;
}

export function getSupabasePublicConfig():
  | SupabasePublicConfig
  | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();

  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !publishableKey) {
    return null;
  }

  return {
    url,
    publishableKey
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabasePublicConfig() !== null;
}
