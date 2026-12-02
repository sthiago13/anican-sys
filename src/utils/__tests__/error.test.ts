import { describe, expect, it } from "vitest";
import { getErrorMessage } from "../error";

describe("utils/error", () => {
  it("extracts message from Error instances", () => {
    expect(getErrorMessage(new Error("Fallo de conexión"), "Fallback")).toBe(
      "Fallo de conexión",
    );
  });

  it("returns fallback when Error has empty message", () => {
    expect(getErrorMessage(new Error(""), "Fallback")).toBe("Fallback");
  });

  it("extracts message from plain Supabase-like error objects", () => {
    expect(
      getErrorMessage({ message: "duplicate key value", code: "23505" }, "Fallback"),
    ).toBe("duplicate key value");
  });

  it("returns fallback when object message is blank or non-string", () => {
    expect(getErrorMessage({ message: "   " }, "Fallback")).toBe("Fallback");
    expect(getErrorMessage({ message: 123 }, "Fallback")).toBe("Fallback");
  });

  it("returns fallback for null, undefined, or primitive errors", () => {
    expect(getErrorMessage(null, "Fallback")).toBe("Fallback");
    expect(getErrorMessage(undefined, "Fallback")).toBe("Fallback");
    expect(getErrorMessage("raw string", "Fallback")).toBe("Fallback");
  });
});
