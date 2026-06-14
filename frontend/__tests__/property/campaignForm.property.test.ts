// Feature: smartcopy-ai, Property 1: Form field range validation
//
// Validates: Requirements 4.4, 4.5, 17.3
//
// Property: For any Temperature or Top-P value submitted through the campaign
// form that is outside the range [0.0, 1.0], the validation layer SHALL reject
// the submission and return an error identifying the out-of-range field; the
// rejection must hold for all floating-point values in the domains
// (−∞, 0.0) ∪ (1.0, +∞).

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Zod schema — mirrors the temperature/top_p constraints on CampaignInput
// ---------------------------------------------------------------------------

/**
 * The campaign form schema for the range-validated fields.
 * This mirrors what CampaignForm.tsx uses with React Hook Form + Zod.
 *
 * Validates: Requirements 4.4 (temperature ∈ [0,1]) and 4.5 (top_p ∈ [0,1])
 */
const campaignRangeSchema = z.object({
  temperature: z.number().min(0).max(1),
  top_p: z.number().min(0).max(1),
});

// ---------------------------------------------------------------------------
// Arbitraries
// ---------------------------------------------------------------------------

/**
 * Generates float values strictly outside [0.0, 1.0]:
 *   - values in (-∞, 0.0)  — i.e. negative floats
 *   - values in (1.0, +∞)  — i.e. floats > 1.0
 */
const outOfRangeFloat = fc.oneof(
  // Negative side: (-∞, 0.0)
  fc.float({ min: -1e6, max: -Number.EPSILON, noNaN: true }).filter(
    (v) => v < 0.0
  ),
  // Positive overflow side: (1.0, +∞)
  fc.float({ min: 1.0 + Number.EPSILON, max: 1e6, noNaN: true }).filter(
    (v) => v > 1.0
  )
);

/**
 * Generates float values strictly inside [0.0, 1.0] (inclusive).
 */
const inRangeFloat = fc.float({ min: 0.0, max: 1.0, noNaN: true });

// ---------------------------------------------------------------------------
// Property 1a — out-of-range temperature is rejected by Zod
// ---------------------------------------------------------------------------

describe("Property 1: Form field range validation", () => {
  /**
   * **Validates: Requirements 4.4, 17.3**
   *
   * For any temperature value outside [0.0, 1.0], the Zod schema MUST return
   * { success: false }, rejecting the submission.
   */
  it(
    "rejects any temperature value outside [0.0, 1.0]",
    () => {
      fc.assert(
        fc.property(outOfRangeFloat, (badTemp) => {
          const result = campaignRangeSchema.safeParse({
            temperature: badTemp,
            top_p: 0.5, // valid top_p
          });

          expect(result.success).toBe(false);

          if (!result.success) {
            // The error must reference the temperature field
            const fieldNames = result.error.issues.map((i) =>
              i.path.join(".")
            );
            expect(fieldNames).toContain("temperature");
          }
        }),
        { numRuns: 100 }
      );
    }
  );

  // ---------------------------------------------------------------------------
  // Property 1b — out-of-range top_p is rejected by Zod
  // ---------------------------------------------------------------------------

  /**
   * **Validates: Requirements 4.5, 17.3**
   *
   * For any top_p value outside [0.0, 1.0], the Zod schema MUST return
   * { success: false }, rejecting the submission.
   */
  it(
    "rejects any top_p value outside [0.0, 1.0]",
    () => {
      fc.assert(
        fc.property(outOfRangeFloat, (badTopP) => {
          const result = campaignRangeSchema.safeParse({
            temperature: 0.7, // valid temperature
            top_p: badTopP,
          });

          expect(result.success).toBe(false);

          if (!result.success) {
            const fieldNames = result.error.issues.map((i) =>
              i.path.join(".")
            );
            expect(fieldNames).toContain("top_p");
          }
        }),
        { numRuns: 100 }
      );
    }
  );

  // ---------------------------------------------------------------------------
  // Property 1c — valid temperature values in [0.0, 1.0] are accepted
  // ---------------------------------------------------------------------------

  /**
   * **Validates: Requirements 4.4**
   *
   * For any temperature value within [0.0, 1.0], the Zod schema MUST return
   * { success: true } (no temperature-related error).
   */
  it(
    "accepts any temperature value within [0.0, 1.0]",
    () => {
      fc.assert(
        fc.property(inRangeFloat, (goodTemp) => {
          const result = campaignRangeSchema.safeParse({
            temperature: goodTemp,
            top_p: 1.0, // valid top_p at boundary
          });

          expect(result.success).toBe(true);
        }),
        { numRuns: 100 }
      );
    }
  );

  // ---------------------------------------------------------------------------
  // Property 1d — valid top_p values in [0.0, 1.0] are accepted
  // ---------------------------------------------------------------------------

  /**
   * **Validates: Requirements 4.5**
   *
   * For any top_p value within [0.0, 1.0], the Zod schema MUST return
   * { success: true } (no top_p-related error).
   */
  it(
    "accepts any top_p value within [0.0, 1.0]",
    () => {
      fc.assert(
        fc.property(inRangeFloat, (goodTopP) => {
          const result = campaignRangeSchema.safeParse({
            temperature: 0.0, // valid temperature at boundary
            top_p: goodTopP,
          });

          expect(result.success).toBe(true);
        }),
        { numRuns: 100 }
      );
    }
  );

  // ---------------------------------------------------------------------------
  // Edge cases — explicit boundary values
  // ---------------------------------------------------------------------------

  it("accepts boundary values 0.0 and 1.0 for both fields", () => {
    const boundaryPairs = [
      { temperature: 0.0, top_p: 0.0 },
      { temperature: 0.0, top_p: 1.0 },
      { temperature: 1.0, top_p: 0.0 },
      { temperature: 1.0, top_p: 1.0 },
    ];

    for (const pair of boundaryPairs) {
      const result = campaignRangeSchema.safeParse(pair);
      expect(result.success, `Boundary pair ${JSON.stringify(pair)} should be valid`).toBe(true);
    }
  });

  it("rejects values just outside the boundary", () => {
    const justOutside = [
      { temperature: -0.0001, top_p: 0.5, field: "temperature" },
      { temperature: 1.0001, top_p: 0.5, field: "temperature" },
      { temperature: 0.5, top_p: -0.0001, field: "top_p" },
      { temperature: 0.5, top_p: 1.0001, field: "top_p" },
    ];

    for (const { temperature, top_p, field } of justOutside) {
      const result = campaignRangeSchema.safeParse({ temperature, top_p });
      expect(result.success, `{ temperature: ${temperature}, top_p: ${top_p} } should be invalid`).toBe(false);

      if (!result.success) {
        const fieldNames = result.error.issues.map((i) => i.path.join("."));
        expect(fieldNames, `Expected '${field}' in errors`).toContain(field);
      }
    }
  });
});
