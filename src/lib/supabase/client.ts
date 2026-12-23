import { GAME_CURRENCY } from "@/lib/config";

export function formatCredits(amount: number): string {
  const safeAmount = Number.isFinite(amount)
    ? Math.max(0, Math.trunc(amount))
    : 0;

  const formatted = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0
  }).format(safeAmount);

  return `${formatted} ${GAME_CURRENCY}`;
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return /^[a-z0-9_]{3,20}$/.test(
    normalizeUsername(username)
  );
}
