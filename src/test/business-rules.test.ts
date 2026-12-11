import { describe, expect, it } from "vitest";

import {
  ADMIN_EMAIL,
  PARTNER_PACKAGE_PRICE_ZAR,
  PAYOUT_OPTIONS,
  REFERRAL_TTL_MS,
  commissionForConversionNumber,
  isEligiblePortfolioProject,
} from "@/lib/business-rules";

describe("Altairagency24 business rules", () => {
  it("reserves administrator access for the specified email address", () => {
    expect(ADMIN_EMAIL).toBe("Altairwebs24@gmail.com");
  });

  it("keeps the partner-only website price at R1700", () => {
    expect(PARTNER_PACKAGE_PRICE_ZAR).toBe(1700);
  });

  it("keeps referral links for 60 days", () => {
    expect(REFERRAL_TTL_MS).toBe(60 * 24 * 60 * 60 * 1000);
  });

  it("pays R50 for each of the first five conversions", () => {
    expect([1, 2, 3, 4, 5].map(commissionForConversionNumber)).toEqual([50, 50, 50, 50, 50]);
  });

  it("pays R100 for the sixth and later conversions", () => {
    expect([6, 7].map(commissionForConversionNumber)).toEqual([100, 100]);
  });

  it("keeps the three source payout methods", () => {
    expect(PAYOUT_OPTIONS).toEqual(["Bank transfer", "Cash send", "E-wallet"]);
  });

  it("rejects excluded portfolio names and hosting domains", () => {
    expect(isEligiblePortfolioProject("Bricksway", "https://example.com")).toBe(false);
    expect(isEligiblePortfolioProject("Example", "https://site.lovable.app")).toBe(false);
    expect(isEligiblePortfolioProject("Hotboxx", "https://hotboxx.co.za")).toBe(true);
  });
});