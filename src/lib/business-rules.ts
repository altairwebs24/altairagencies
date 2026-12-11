export const BRAND_NAME = "ALTAIRAGENCY24";
export const ADMIN_EMAIL = "Altairwebs24@gmail.com";
export const PARTNER_PACKAGE_PRICE_ZAR = 1700;
export const REFERRAL_STORAGE_KEY = "a24_ref";
export const REFERRAL_TTL_MS = 60 * 24 * 60 * 60 * 1000;
export const REFERRAL_CODE_PATTERN = /^[A-Za-z0-9]{4,16}$/;
export const PAYOUT_OPTIONS = ["Bank transfer", "Cash send", "E-wallet"] as const;

const EXCLUDED_PROJECT_NAMES = ["bricksway", "plutofxkid", "floor2frames solutions"];

export function commissionForConversionNumber(sequence: number): number {
  return sequence <= 5 ? 50 : 100;
}

export function isEligiblePortfolioProject(name: string, value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }

  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  if (host.endsWith("lovable.app") || host.endsWith("lovable.dev")) return false;

  const normalizedName = name.toLowerCase();
  return !EXCLUDED_PROJECT_NAMES.some(
    (excluded) =>
      normalizedName.includes(excluded) || host.includes(excluded.replace(/\s/g, "")),
  );
}

export function formatZar(value: number): string {
  return `R${Number(value || 0).toLocaleString("en-ZA")}`;
}

export function projectInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}