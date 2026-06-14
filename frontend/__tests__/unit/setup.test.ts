/**
 * Smoke test to verify the vitest + @testing-library/react setup is working.
 */
import { describe, it, expect } from "vitest";

describe("Project setup", () => {
  it("vitest is configured correctly", () => {
    expect(true).toBe(true);
  });

  it("fast-check is importable", async () => {
    const fc = await import("fast-check");
    expect(fc).toBeDefined();
    expect(typeof fc.property).toBe("function");
  });

  it("zod is importable", async () => {
    const { z } = await import("zod");
    const schema = z.string().min(1);
    expect(schema.safeParse("hello").success).toBe(true);
    expect(schema.safeParse("").success).toBe(false);
  });
});
