import type { CellObject, Row, Sheet } from "write-excel-file/browser";

export type CellPrimitive = string | number | boolean | null | undefined;

export interface ColumnDefinition<T> {
  header: string;
  accessor: (item: T) => CellPrimitive;
}

export interface MultiSheetDefinition {
  name: string;
  rows: CellPrimitive[][];
  boldRowIndices?: number[];
}

function toExcelCell(val: CellPrimitive, bold = false): CellObject {
  const fontWeight = bold ? ("bold" as const) : undefined;
  if (val === null || val === undefined) {
    return { value: "", type: String, fontWeight };
  }
  if (typeof val === "number") {
    return Number.isFinite(val)
      ? { value: val, type: Number, fontWeight }
      : { value: "", type: String, fontWeight };
  }
  if (typeof val === "boolean") {
    return { value: val, type: Boolean, fontWeight };
  }
  return { value: String(val), type: String, fontWeight };
}

function computeColumnWidths(
  rows: CellPrimitive[][],
  padding = 2,
  maxWidth = 40,
): { width: number }[] {
  if (rows.length === 0) return [];
  const colCount = Math.max(...rows.map((r) => r.length), 0);
  const widths: { width: number }[] = [];

  for (let c = 0; c < colCount; c++) {
    let maxLen = 0;
    for (const row of rows) {
      const val = row[c];
      if (val !== undefined && val !== null) {
        const len = String(val).length;
        if (len > maxLen) maxLen = len;
      }
    }
    widths.push({ width: Math.min(Math.max(maxLen + padding, 12), maxWidth) });
  }

  return widths;
}

/**
 * Exporta un arreglo de objetos a un archivo Excel (.xlsx) mapeando sus columnas.
 */
export async function exportToExcel<T>(
  data: T[],
  columns: ColumnDefinition<T>[],
  filename: string,
  sheetName = "Datos",
): Promise<void> {
  if (data.length === 0) return;

  const { default: writeXlsxFile } = await import("write-excel-file/browser");

  const headers: CellPrimitive[] = columns.map((col) => col.header);
  const rawRows: CellPrimitive[][] = data.map((item) =>
    columns.map((col) => col.accessor(item) ?? ""),
  );

  const sheetData: Row[] = [
    headers.map((h) => toExcelCell(h, true)),
    ...rawRows.map((row) => row.map((cell) => toExcelCell(cell, false))),
  ];

  const columnsConfig = computeColumnWidths([headers, ...rawRows], 2, 40);

  await writeXlsxFile(sheetData, {
    sheet: sheetName,
    columns: columnsConfig,
  }).toFile(`${filename}.xlsx`);
}

/**
 * Exporta múltiples hojas a un único archivo Excel (.xlsx) con anchos automáticos y tipos seguros.
 */
export async function exportMultiSheetToExcel(
  sheets: MultiSheetDefinition[],
  filename: string,
): Promise<void> {
  if (sheets.length === 0) return;

  const { default: writeXlsxFile } = await import("write-excel-file/browser");

  const formattedSheets: Sheet<Blob>[] = sheets.map((s) => {
    const boldSet = new Set(s.boldRowIndices ?? [0]);
    const data: Row[] = s.rows.map((row, rowIndex) =>
      row.map((cell) => toExcelCell(cell, boldSet.has(rowIndex))),
    );
    return {
      sheet: s.name,
      data,
      columns: computeColumnWidths(s.rows, 4, 55),
    };
  });

  await writeXlsxFile(formattedSheets).toFile(`${filename}.xlsx`);
}

/**
 * Exporta un arreglo de objetos a un archivo CSV con codificación UTF-8 con BOM (para compatibilidad perfecta en Excel).
 */
export function exportToCSV<T>(
  data: T[],
  columns: ColumnDefinition<T>[],
  filename: string,
): void {
  if (data.length === 0) return;

  const sanitizeCsvText = (val: CellPrimitive): string => {
    const raw = String(val ?? "");
    const neutralized =
      typeof val === "string" && /^[=@]/.test(raw.trimStart()) ? `'${raw}` : raw;
    return `"${neutralized.replace(/"/g, '""')}"`;
  };

  const headers = columns.map((col) => sanitizeCsvText(col.header));
  const rows = data.map((item) =>
    columns.map((col) => sanitizeCsvText(col.accessor(item))),
  );

  const csvLines = [headers.join(","), ...rows.map((r) => r.join(","))];
  const csvContent = csvLines.join("\n");

  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
