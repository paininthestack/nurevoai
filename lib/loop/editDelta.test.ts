import { describe, it, expect } from "vitest";
import { editDelta } from "./editDelta";

describe("editDelta", () => {
  it("returns 0 for identical strings", () => {
    expect(editDelta("hello world", "hello world")).toBe(0);
  });

  it("returns 0 for two empty strings", () => {
    expect(editDelta("", "")).toBe(0);
  });

  it("returns 1 when one string is empty", () => {
    expect(editDelta("hello world", "")).toBe(1);
    expect(editDelta("", "hello world")).toBe(1);
  });

  it("returns 1 for completely different words", () => {
    const delta = editDelta("apple banana cherry", "dog elephant frog");
    expect(delta).toBe(1);
  });

  it("returns a low value for minor edits", () => {
    const draft = "I built a product that helps teams collaborate better";
    const shipped = "I built a product that helps teams work together better";
    const delta = editDelta(draft, shipped);
    expect(delta).toBeGreaterThan(0);
    expect(delta).toBeLessThan(0.3);
  });

  it("returns a high value for major rewrites", () => {
    const draft = "Excited to announce our new feature that changes everything in the space";
    const shipped = "We shipped something last week. Here is what we learned.";
    const delta = editDelta(draft, shipped);
    expect(delta).toBeGreaterThan(0.6);
  });

  it("is case-insensitive", () => {
    expect(editDelta("Hello World", "hello world")).toBe(0);
  });

  it("ignores punctuation differences", () => {
    const delta = editDelta("hello, world!", "hello world");
    expect(delta).toBe(0);
  });

  it("clamps to 1 even if dist > maxLen somehow", () => {
    const delta = editDelta("a", "b c d e f");
    expect(delta).toBeLessThanOrEqual(1);
    expect(delta).toBeGreaterThanOrEqual(0);
  });
});
