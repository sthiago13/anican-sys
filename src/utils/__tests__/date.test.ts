import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  calculateAge,
  formatDate,
  formatLocalDate,
  normalizeDateInput,
} from "../date";

describe("utils/date", () => {
  describe("formatLocalDate", () => {
    it("formats a Date object as YYYY-MM-DD in local time", () => {
      const date = new Date(2026, 2, 5, 14, 30, 0);
      expect(formatLocalDate(date)).toBe("2026-03-05");
    });

    it("pads single-digit months and days with leading zeros", () => {
      const date = new Date(2025, 0, 9);
      expect(formatLocalDate(date)).toBe("2025-01-09");
    });
  });

  describe("formatDate", () => {
    it("returns em-dash for empty string", () => {
      expect(formatDate("")).toBe("—");
    });

    it("formats a YYYY-MM-DD date string using es-VE locale", () => {
      const formatted = formatDate("2026-05-15");
      expect(formatted).toContain("2026");
      expect(formatted).toContain("15");
    });
  });

  describe("normalizeDateInput", () => {
    it("returns null for null input", () => {
      expect(normalizeDateInput(null)).toBeNull();
    });

    it("returns null for invalid date string", () => {
      expect(normalizeDateInput("not-a-date")).toBeNull();
    });

    it("parses YYYY-MM-DD strings to 12:00:00 local time", () => {
      const result = normalizeDateInput("2026-07-19");
      expect(result).toBeInstanceOf(Date);
      expect(result?.getFullYear()).toBe(2026);
      expect(result?.getMonth()).toBe(6);
      expect(result?.getDate()).toBe(19);
      expect(result?.getHours()).toBe(12);
    });

    it("preserves UTC calendar day for UTC midnight Dates", () => {
      const utcMidnight = new Date(Date.UTC(2026, 11, 2, 0, 0, 0));
      const normalized = normalizeDateInput(utcMidnight);
      expect(normalized?.getFullYear()).toBe(2026);
      expect(normalized?.getMonth()).toBe(11);
      expect(normalized?.getDate()).toBe(2);
      expect(normalized?.getHours()).toBe(12);
    });

    it("normalizes local Date objects to 12:00:00 local time", () => {
      const localDate = new Date(2026, 3, 10, 0, 0, 0);
      const normalized = normalizeDateInput(localDate);
      expect(normalized?.getFullYear()).toBe(2026);
      expect(normalized?.getMonth()).toBe(3);
      expect(normalized?.getDate()).toBe(10);
      expect(normalized?.getHours()).toBe(12);
    });
  });

  describe("calculateAge", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0)); // 2026-06-15
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("returns null when birth date is missing or invalid", () => {
      expect(calculateAge(null)).toBeNull();
      expect(calculateAge(undefined)).toBeNull();
      expect(calculateAge("")).toBeNull();
      expect(calculateAge("invalid")).toBeNull();
    });

    it("calculates exact age when birthday already occurred this year", () => {
      expect(calculateAge("2016-01-10")).toBe(10);
      expect(calculateAge("2016-06-15")).toBe(10);
    });

    it("subtracts 1 year when birthday has not occurred yet this year", () => {
      expect(calculateAge("2016-06-16")).toBe(9);
      expect(calculateAge("2016-12-01")).toBe(9);
    });

    it("handles ISO timestamps by stripping time part", () => {
      expect(calculateAge("2020-05-01T00:00:00Z")).toBe(6);
    });

    it("clamps negative ages for future dates to 0", () => {
      expect(calculateAge("2030-01-01")).toBe(0);
    });
  });
});
