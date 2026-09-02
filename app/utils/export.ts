import * as XLSX from "xlsx";

type ExportValue = string | number | boolean | null | undefined;
type ExportRow = Record<string, ExportValue>;

const normalizeValue = (value: ExportValue) => {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  return value;
};

const toCsv = (rows: ExportRow[]) => {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const escape = (value: ExportValue) => {
    const text = String(normalizeValue(value));
    if (/["\n,]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };
  const headerLine = headers.join(",");
  const lines = rows.map((row) => headers.map((h) => escape(row[h])).join(","));
  return [headerLine, ...lines].join("\n");
};

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const downloadCsv = (rows: ExportRow[], filename: string) => {
  const csv = toCsv(rows);
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  downloadBlob(blob, filename);
};

export const downloadXlsx = (rows: ExportRow[], filename: string, sheetName = "Sheet1") => {
  const worksheet = XLSX.utils.json_to_sheet(rows.map((row) => {
    const normalized: Record<string, ExportValue> = {};
    Object.entries(row).forEach(([k, v]) => {
      normalized[k] = normalizeValue(v);
    });
    return normalized;
  }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  const buffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  downloadBlob(blob, filename);
};

export const downloadMultiSheetXlsx = (sheets: { name: string; data: ExportRow[] }[], filename: string) => {
  const workbook = XLSX.utils.book_new();
  sheets.forEach((s) => {
    const worksheet = XLSX.utils.json_to_sheet(s.data.map((row) => {
      const normalized: Record<string, ExportValue> = {};
      Object.entries(row).forEach(([k, v]) => {
        normalized[k] = normalizeValue(v);
      });
      return normalized;
    }));
    XLSX.utils.book_append_sheet(workbook, worksheet, s.name);
  });
  const buffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  downloadBlob(blob, filename);
};
