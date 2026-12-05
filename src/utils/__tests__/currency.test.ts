import { describe, expect, it } from "vitest";
import { formatAmountNumber, formatMoney, formatUsd } from "../currency";

describe("currency utilities", () => {
  it("formats whole and decimal numbers with es-VE separators", () => {
    expect(formatAmountNumber(1250)).toBe("1.250,00");
    expect(formatAmountNumber(1250.5)).toBe("1.250,50");
    expect(formatAmountNumber(0)).toBe("0,00");
    expect(formatAmountNumber(-45.75)).toBe("-45,75");
  });

  it("formats USD amounts with and without currency code", () => {
    expect(formatUsd(1250)).toBe("$ 1.250,00");
    expect(formatUsd(1250, { withCode: true })).toBe("$ 1.250,00 USD");
    expect(formatUsd(-10.5, { withCode: true })).toBe("$ -10,50 USD");
  });

  it("formats multi-currency values consistently", () => {
    expect(formatMoney(100, "USD")).toBe("$ 100,00");
    expect(formatMoney(100, "usd")).toBe("$ 100,00");
    expect(formatMoney(45000, "VES")).toBe("45.000,00 VES");
    expect(formatMoney(120000.5, "COP")).toBe("120.000,50 COP");
  });
});
