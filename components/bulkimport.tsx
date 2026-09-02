"use client";

import { useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertCircle,
  X,
  Download,
} from "lucide-react";
import { C } from "@/lib/colors";

type ParsedRow = {
  name: string;
  email: string;
  phone: string;
  gender: string;
  departmentName: string;
  stationName: string;
};

type ImportResult = {
  row: number;
  name: string;
  staffId?: string;
  error?: string;
};

type Props = {
  onClose: () => void;
  onDone: () => void;
};

function toTitleCase(s: string) {
  if (!s) return "";
  return s
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function normalise(headers: string[], row: Record<string, string>): ParsedRow {
  const get = (...keys: string[]) => {
    for (const k of keys) {
      const match = headers.find((h) =>
        h
          .toLowerCase()
          .replace(/[^a-z]/g, "")
          .includes(k),
      );
      if (match && row[match]) return row[match].toString().trim();
    }
    return "";
  };
  return {
    // Accept both "Full Name" and "Name", and normalise to Title Case
    name: toTitleCase(get("fullname", "name")),
    email: get("email", "mail"),
    phone: get("phone", "number"),
    gender: toTitleCase(get("gender", "sex")),
    departmentName: get("department", "departmentname"),
    stationName: get("station", "stationname"),
  };
}

export function BulkImportModal({ onClose, onDone }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<ParsedRow[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [parseError, setParseError] = useState("");
  const [results, setResults] = useState<ImportResult[] | null>(null);
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState<{
    succeeded: number;
    failed: number;
  } | null>(null);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, []);

  function handleFile(file: File) {
    setParseError("");
    setParsed(null);
    setResults(null);
    setSummary(null);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rawRows = XLSX.utils.sheet_to_json<Record<string, string>>(ws, {
          defval: "",
        });

        if (rawRows.length === 0) {
          setParseError("The file appears to be empty.");
          return;
        }

        const headers = Object.keys(rawRows[0]);
        const rows = rawRows
          .map((r) => normalise(headers, r))
          .filter((r) => r.name || r.email);

        if (rows.length === 0) {
          setParseError("Could not find any valid rows. Check column headers.");
          return;
        }
        setParsed(rows);
      } catch {
        setParseError(
          "Could not read the file. Make sure it is a valid .xlsx or .csv.",
        );
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  async function handleImport() {
    if (!parsed) return;
    setImporting(true);
    try {
      const res = await fetch("/api/employees/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employees: parsed }),
      });
      const data = await res.json();
      setResults(data.results);
      setSummary({ succeeded: data.succeeded, failed: data.failed });
    } catch {
      setParseError("Import request failed. Please try again.");
    } finally {
      setImporting(false);
    }
  }

  function downloadTemplate() {
    const ws = XLSX.utils.aoa_to_sheet([
      ["Full Name", "Email", "Phone", "Department", "Station", "Gender"],
      [
        "Andrews Tetteh",
        "andy@dvla.gov.gh",
        "0244000001",
        "Information Technology",
        "DVLA-HQ",
        "Male",
      ],
      [
        "Ama Owusu",
        "ama@dvla.gov.gh",
        "0244000002",
        "Human Resource",
        "ACHIMOTA",
        "Female",
      ],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Employees");
    XLSX.writeFile(wb, "dvla-import-template.xlsx");
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1200,
        background: "rgba(15,23,42,0.55)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#fff",
          borderRadius: 20,
          width: "100%",
          maxWidth: 560,
          maxHeight: "calc(100vh - 32px)",
          overflowY: "auto",
          boxShadow: "0 24px 80px rgba(0,0,0,0.18)",
          animation: "fadeUp 0.22s ease",
          WebkitOverflowScrolling: "touch",
        }}
      >
        <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}`}</style>

        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "20px 24px",
            borderBottom: `1px solid ${C.border}`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                background: "#ecfdf5",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <FileSpreadsheet size={16} color={C.primary} />
            </div>
            <div>
              <div
                style={{ fontWeight: 700, fontSize: 14, color: C.primaryDark }}
              >
                Bulk Import Employees
              </div>
              <div style={{ fontSize: 11, color: C.outerGreen }}>
                Upload Excel or CSV file
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              border: "none",
              background: C.surface2,
              borderRadius: 7,
              width: 28,
              height: 28,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <X size={13} color={C.outerGreen} />
          </button>
        </div>

        <div
          style={{
            padding: "20px 24px",
            display: "flex",
            flexDirection: "column",
            gap: 16,
          }}
        >
          {/* Template download */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              background: "#fffbeb",
              border: "1px solid #fde68a",
              borderRadius: 10,
              padding: "10px 14px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <AlertCircle size={13} color="#d97706" />
              <span style={{ fontSize: 12, color: "#92400e" }}>
                Required columns (aliases supported):{" "}
                <strong>Full Name, Email, Phone, Dep, Station, Gender</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={downloadTemplate}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                padding: "5px 10px",
                borderRadius: 7,
                border: "1px solid #d97706",
                background: "#fff",
                color: "#92400e",
                fontSize: 11,
                fontWeight: 600,
                cursor: "pointer",
                whiteSpace: "nowrap",
                fontFamily: "inherit",
              }}
            >
              <Download size={11} /> Template
            </button>
          </div>

          {/* Upload zone */}
          {!parsed && !results && (
            <div
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              onClick={() => fileRef.current?.click()}
              style={{
                border: `2px dashed ${parseError ? "#dc2626" : C.border}`,
                borderRadius: 14,
                padding: "36px 20px",
                textAlign: "center",
                cursor: "pointer",
                background: C.surface,
                transition: "border 0.15s, background 0.15s",
              }}
            >
              <Upload
                size={28}
                color={C.outerGreen}
                style={{ margin: "0 auto 10px" }}
              />
              <div
                style={{
                  fontWeight: 600,
                  color: C.primaryDark,
                  fontSize: 14,
                  marginBottom: 4,
                }}
              >
                {fileName ? fileName : "Drop your file here or click to browse"}
              </div>
              <p style={{ fontSize: 12, color: C.outerGreen, margin: 0 }}>
                Supports .xlsx and .csv (Google Sheets export)
              </p>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                style={{ display: "none" }}
                onChange={(e) => {
                  if (e.target.files?.[0]) handleFile(e.target.files[0]);
                }}
              />
            </div>
          )}

          {parseError && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                background: "#fef2f2",
                borderRadius: 9,
                padding: "10px 14px",
                border: "1px solid rgba(220,38,38,0.2)",
              }}
            >
              <XCircle size={13} color="#dc2626" />
              <span style={{ fontSize: 12, color: "#dc2626" }}>
                {parseError}
              </span>
            </div>
          )}

          {/* Preview */}
          {parsed && !results && (
            <>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <CheckCircle2 size={14} color={C.primary} />
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: C.primaryDark,
                    }}
                  >
                    {parsed.length} employees ready to import
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setParsed(null);
                    setFileName("");
                  }}
                  style={{
                    fontSize: 11,
                    color: C.outerGreen,
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  Change file
                </button>
              </div>

              {/* Preview table */}
              <div
                style={{
                  overflowX: "auto",
                  borderRadius: 10,
                  border: `1px solid ${C.border}`,
                  maxHeight: 240,
                }}
              >
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: 11,
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        background: C.surface,
                        position: "sticky",
                        top: 0,
                      }}
                    >
                      {[
                        "#",
                        "Full Name",
                        "Email",
                        "Department",
                        "Station",
                        "Gender",
                      ].map((h) => (
                          <th
                            key={h}
                            style={{
                              padding: "8px 12px",
                              textAlign: "left",
                              fontWeight: 700,
                              color: C.outerGreen,
                              textTransform: "uppercase",
                              fontSize: 10,
                              letterSpacing: "0.08em",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {h}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.slice(0, 100).map((row, i) => (
                      <tr
                        key={i}
                        style={{ borderTop: `1px solid ${C.surface2}` }}
                      >
                        <td
                          style={{ padding: "7px 12px", color: C.outerGreen }}
                        >
                          {i + 1}
                        </td>
                        <td
                          style={{
                            padding: "7px 12px",
                            fontWeight: 600,
                            color: C.primaryDark,
                          }}
                        >
                          {row.name || (
                            <span style={{ color: "#dc2626" }}>Missing</span>
                          )}
                        </td>
                        <td
                          style={{ padding: "7px 12px", color: C.outerGreen }}
                        >
                          {row.email || (
                            <span style={{ color: "#dc2626" }}>Missing</span>
                          )}
                        </td>
                        <td
                          style={{ padding: "7px 12px", color: C.primaryDark }}
                        >
                          {row.departmentName || (
                            <span style={{ color: "#d97706" }}>—</span>
                          )}
                        </td>
                        <td
                          style={{ padding: "7px 12px", color: C.primaryDark }}
                        >
                          {row.stationName || (
                            <span style={{ color: "#d97706" }}>—</span>
                          )}
                        </td>
                        <td
                          style={{ padding: "7px 12px", color: C.primaryDark }}
                        >
                          {row.gender || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsed.length > 100 && (
                  <div
                    style={{
                      padding: "8px 12px",
                      textAlign: "center",
                      fontSize: 11,
                      color: C.outerGreen,
                      borderTop: `1px solid ${C.border}`,
                    }}
                  >
                    …and {parsed.length - 100} more rows
                  </div>
                )}
              </div>

              {/* Import button */}
              <button
                type="button"
                onClick={handleImport}
                disabled={importing}
                style={{
                  width: "100%",
                  padding: "13px",
                  borderRadius: 11,
                  border: "none",
                  background: importing ? "#86efac" : C.primary,
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: importing ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  fontFamily: "inherit",
                }}
              >
                {importing ? (
                  <>
                    <Loader2
                      size={15}
                      style={{ animation: "spin 1s linear infinite" }}
                    />{" "}
                    Importing…
                  </>
                ) : (
                  `Import ${parsed.length} Employees`
                )}
              </button>
              <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            </>
          )}

          {/* Results */}
          {results && summary && (
            <>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 10,
                }}
              >
                <div
                  style={{
                    background: "#ecfdf5",
                    borderRadius: 10,
                    padding: "14px 16px",
                    border: "1px solid rgba(22,163,74,0.2)",
                  }}
                >
                  <div
                    style={{ fontSize: 24, fontWeight: 800, color: C.primary }}
                  >
                    {summary.succeeded}
                  </div>
                  <div
                    style={{ fontSize: 12, color: "#065f46", fontWeight: 600 }}
                  >
                    Successfully imported
                  </div>
                </div>
                <div
                  style={{
                    background: summary.failed > 0 ? "#fef2f2" : C.surface2,
                    borderRadius: 10,
                    padding: "14px 16px",
                    border: "1px solid rgba(220,38,38,0.15)",
                  }}
                >
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 800,
                      color: summary.failed > 0 ? "#dc2626" : C.outerGreen,
                    }}
                  >
                    {summary.failed}
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: summary.failed > 0 ? "#7f1d1d" : C.outerGreen,
                      fontWeight: 600,
                    }}
                  >
                    Failed / Skipped
                  </div>
                </div>
              </div>

              {summary.failed > 0 && (
                <div
                  style={{
                    overflowX: "auto",
                    borderRadius: 10,
                    border: `1px solid ${C.border}`,
                    maxHeight: 180,
                  }}
                >
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      fontSize: 11,
                    }}
                  >
                    <thead>
                      <tr style={{ background: C.surface }}>
                        {["Row", "Name", "Reason"].map((h) => (
                          <th
                            key={h}
                            style={{
                              padding: "7px 12px",
                              textAlign: "left",
                              fontWeight: 700,
                              color: C.outerGreen,
                              fontSize: 10,
                              textTransform: "uppercase",
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {results
                        .filter((r) => r.error)
                        .map((r, i) => (
                          <tr
                            key={i}
                            style={{ borderTop: `1px solid ${C.surface2}` }}
                          >
                            <td
                              style={{
                                padding: "6px 12px",
                                color: C.outerGreen,
                              }}
                            >
                              {r.row}
                            </td>
                            <td
                              style={{
                                padding: "6px 12px",
                                fontWeight: 600,
                                color: C.primaryDark,
                              }}
                            >
                              {r.name}
                            </td>
                            <td
                              style={{ padding: "6px 12px", color: "#dc2626" }}
                            >
                              {r.error}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}

              <button
                type="button"
                onClick={onDone}
                style={{
                  width: "100%",
                  padding: "13px",
                  borderRadius: 11,
                  border: "none",
                  background: C.primary,
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                Done
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
