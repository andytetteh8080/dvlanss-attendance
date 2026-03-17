"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  QrCode, ShieldCheck, KeyRound, Fingerprint, Hash, Download,
  Printer, RefreshCw, Copy, CheckCircle2, AlertTriangle, Info,
  Lock, Zap, Database, Search, X, ChevronDown,
} from "lucide-react";
import useSWR, { mutate } from "swr";
import { C } from "../../../lib/tokens";
import { avatarColor } from "../../../lib/avatar";
import { getBaseUrl } from "../../../lib/baseUrl";

// ─── Types ────────────────────────────────────────────────────────────────────

type QRMode = "uuid" | "encrypted" | "signed";

type Employee = {
  id: string;
  staffId: string;
  name: string;
  avatar: string;
  departmentName: string;
  qrToken?: string;
};

const fetcher = (url: string) => fetch(url).then(r => r.json());

// ─── Constants ────────────────────────────────────────────────────────────────

const FONT = "'DM Sans', sans-serif";

const labelStyle: React.CSSProperties = {
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const MODES: Array<{
  key: QRMode;
  label: string;
  icon: React.ElementType;
  tagline: string;
  badge: string;
  badgeColor: string;
  badgeBg: string;
  points: string[];
}> = [
    {
      key: "uuid",
      label: "Secure UUID",
      icon: Hash,
      tagline: "Best for fully internal, trusted networks.",
      badge: "Low complexity",
      badgeBg: C.surface2,
      badgeColor: C.outerGreen,
      points: [
        "Random, non-guessable UUID stored with the employee record.",
        "UUID is looked up in the database on every scan.",
        "Ideal when scans happen only on your internal network.",
      ],
    },
    {
      key: "encrypted",
      label: "Encrypted Token",
      icon: Lock,
      tagline: "Strong protection — recommended for most deployments.",
      badge: "Recommended",
      badgeBg: "#ecfdf5",
      badgeColor: C.primary,
      points: [
        "Encrypt employeeId + expiry + nonce with a secret key on your backend.",
        "QR contains only the encrypted blob — decrypt and validate on each scan.",
        "Protects against token sharing when combined with short expiry + IP checks.",
      ],
    },
    {
      key: "signed",
      label: "Signed JWT",
      icon: Fingerprint,
      tagline: "High performance — no DB lookup needed on scan.",
      badge: "Advanced",
      badgeBg: "#fffbeb",
      badgeColor: "#d97706",
      points: [
        "Sign payload with employeeId + iat + exp using HMAC-SHA256 or RS256.",
        "Scanner validates signature and expiry without a database round-trip.",
        "Good balance of performance and security — no personal data exposed.",
      ],
    },
  ];

const CHECKLIST = (mode: QRMode): Array<{ icon: React.ElementType; label: string; ok: boolean }> => [
  { icon: Lock, label: "Token expiry enforced", ok: true },
  { icon: Database, label: "DB lookup on scan", ok: mode !== "signed" },
  { icon: Zap, label: "Offline verification", ok: mode === "signed" },
  { icon: AlertTriangle, label: "Revocable tokens", ok: mode !== "signed" },
];

// ─── Regenerate Confirm Modal ─────────────────────────────────────────────────

type RegenModalProps = {
  employeeName: string;
  onClose: () => void;
  onConfirm: () => void;
};

function RegenModal({ employeeName, onClose, onConfirm }: RegenModalProps) {
  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 1000,
        background: "rgba(15,23,42,0.5)", backdropFilter: "blur(4px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily: FONT,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#fff", borderRadius: 18, padding: 28, width: 340,
          boxShadow: "0 20px 60px rgba(0,0,0,0.15)", textAlign: "center",
          animation: "fadeUp 0.2s ease",
        }}
      >
        <div style={{
          width: 44, height: 44, borderRadius: 12,
          background: "#fffbeb", border: "1px solid #fde68a",
          display: "flex", alignItems: "center", justifyContent: "center",
          margin: "0 auto 14px",
        }}>
          <RefreshCw size={18} color="#d97706" />
        </div>
        <div style={{ fontWeight: 800, fontSize: 14, color: C.primaryDark, marginBottom: 8 }}>
          Regenerate Token?
        </div>
        <div style={{ fontSize: 12, color: C.outerGreen, marginBottom: 6, lineHeight: 1.6 }}>
          This will revoke the current QR code for{" "}
          <strong style={{ color: C.primaryDark }}>{employeeName}</strong>.
        </div>
        <div style={{ fontSize: 12, color: C.outerGreen, marginBottom: 22, lineHeight: 1.6 }}>
          Any <strong>printed tags</strong> with the old QR will stop working immediately.
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              flex: 1, padding: "9px", borderRadius: 9,
              border: `1px solid ${C.border}`, background: "#fff",
              color: C.primaryDark, fontSize: 12, fontWeight: 600,
              cursor: "pointer", fontFamily: FONT,
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            style={{
              flex: 1, padding: "9px", borderRadius: 9, border: "none",
              background: "#d97706", color: "#fff",
              fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: FONT,
            }}
          >
            Regenerate
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Employee Picker ──────────────────────────────────────────────────────────

type EmployeePickerProps = {
  employees: Employee[];
  selected: Employee | null;
  onSelect: (emp: Employee) => void;
};

function EmployeePicker({ employees, selected, onSelect }: EmployeePickerProps) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return employees.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.staffId.toLowerCase().includes(q) ||
        e.departmentName.toLowerCase().includes(q)
    );
  }, [employees, search]);

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{
          width: "100%", display: "flex", alignItems: "center", gap: 10,
          padding: "9px 12px", borderRadius: 10,
          border: `1.5px solid ${open ? C.primary : C.border}`,
          background: "#fff", cursor: "pointer", textAlign: "left",
          transition: "border-color 0.15s", fontFamily: FONT,
        }}
      >
        {selected ? (
          <>
            <div style={{
              width: 28, height: 28, borderRadius: 7, flexShrink: 0,
              background: avatarColor(selected.staffId), color: "#fff",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 10, fontWeight: 700,
            }}>
              {selected.avatar}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: C.primaryDark, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {selected.name}
              </div>
              <div style={{ fontSize: 10, color: C.outerGreen, marginTop: 1 }}>
                {selected.staffId} · {selected.departmentName}
              </div>
            </div>
          </>
        ) : (
          <span style={{ fontSize: 12, color: C.outerGreen, flex: 1 }}>Select an employee…</span>
        )}
        <ChevronDown
          size={13}
          color={C.outerGreen}
          style={{ flexShrink: 0, transform: open ? "rotate(180deg)" : "none", transition: "transform 0.15s" }}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <div style={{
          position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0, zIndex: 50,
          background: "#fff", borderRadius: 12, border: `1.5px solid ${C.border}`,
          boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
          animation: "fadeUp 0.15s ease", overflow: "hidden", fontFamily: FONT,
        }}>
          <div style={{ padding: "9px 12px", borderBottom: `1px solid ${C.surface2}`, display: "flex", alignItems: "center", gap: 8 }}>
            <Search size={13} color={C.outerGreen} />
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, ID or department…"
              style={{
                flex: 1, border: "none", outline: "none",
                fontSize: 12, color: C.primaryDark,
                background: "none", fontFamily: FONT,
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                style={{ border: "none", background: "none", cursor: "pointer", display: "flex" }}
              >
                <X size={12} color={C.outerGreen} />
              </button>
            )}
          </div>

          <div style={{ maxHeight: 200, overflowY: "auto" }}>
            {filtered.length === 0 ? (
              <div style={{ padding: "18px", textAlign: "center", fontSize: 12, color: C.outerGreen }}>
                No employees found.
              </div>
            ) : filtered.map((emp) => {
              const isSelected = selected?.id === emp.id;
              return (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => { onSelect(emp); setOpen(false); setSearch(""); }}
                  style={{
                    width: "100%", display: "flex", alignItems: "center", gap: 10,
                    padding: "9px 12px", border: "none", textAlign: "left",
                    cursor: "pointer", fontFamily: FONT,
                    background: isSelected ? "#ecfdf5" : "transparent",
                    transition: "background 0.1s",
                  }}
                  onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = C.surface; }}
                  onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = isSelected ? "#ecfdf5" : "transparent"; }}
                >
                  <div style={{
                    width: 28, height: 28, borderRadius: 7, flexShrink: 0,
                    background: avatarColor(emp.staffId), color: "#fff",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 10, fontWeight: 700,
                  }}>
                    {emp.avatar}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: C.primaryDark, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {emp.name}
                    </div>
                    <div style={{ fontSize: 10, color: C.outerGreen, marginTop: 1 }}>
                      {emp.staffId} · {emp.departmentName}
                    </div>
                  </div>
                  {isSelected && <CheckCircle2 size={13} color={C.primary} />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function QrManagementPage() {
  const [mode, setMode] = useState<QRMode | null>(null);
  // null = nothing explicitly selected yet; the picker shows placeholder
  const [selectedEmp, setSelectedEmp] = useState<Employee | null>(null);
  const [copied, setCopied] = useState(false);
  const [showRegen, setShowRegen] = useState(false);
  const [regenSuccess, setRegenSuccess] = useState(false);
  const [regenError, setRegenError] = useState<string | null>(null);
  const qrRef = useRef<HTMLDivElement>(null);

  // ─── Data ──────────────────────────────────────────────────────────────────
  const { data: settings } = useSWR('/api/settings', fetcher);
  const { data: employeesRaw, mutate: mutateEmployees } = useSWR('/api/employees', fetcher);

  const employees = useMemo(() => (Array.isArray(employeesRaw) ? employeesRaw : []), [employeesRaw]);

  // Explicit selection only — no silent fallback to employees[0]
  const employee = selectedEmp;

  // ─── Mode ──────────────────────────────────────────────────────────────────
  const storedMode = useMemo<QRMode | null>(() => {
    const v = (Array.isArray(settings) ? settings : []).find((s: { key: string; value: string }) => s.key === "qr_strategy")?.value;
    if (v === "uuid" || v === "encrypted" || v === "signed") return v;
    return null;
  }, [settings]);

  const activeMode: QRMode = mode ?? storedMode ?? "encrypted";
  const activeModeConfig = MODES.find((m) => m.key === activeMode)!;

  async function selectMode(key: QRMode) {
    setMode(key);
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: 'qr_strategy', value: key })
      });
      mutate('/api/settings'); // refresh settings
    } catch (e) {
      console.error("Failed to update qr_strategy setting", e);
    }
  }

  async function copyText(value: string): Promise<boolean> {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch { }
    try {
      const input = document.createElement("textarea");
      input.value = value;
      input.style.position = "fixed";
      input.style.opacity = "0";
      input.style.pointerEvents = "none";
      document.body.appendChild(input);
      input.focus();
      input.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(input);
      return ok;
    } catch {
      return false;
    }
  }

  // ─── QR ────────────────────────────────────────────────────────────────────
  const qrUrl = employee?.qrToken ? `${getBaseUrl()}/checkin/${employee.qrToken}` : "";
  const hasToken = !!qrUrl;

  // ─── Handlers ──────────────────────────────────────────────────────────────
  async function handleCopy() {
    if (!qrUrl) return;
    const ok = await copyText(qrUrl);
    if (!ok) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleRegen() {
    if (!employee) return;
    setRegenError(null);
    try {
      const res = await fetch(`/api/employees/${employee.id}/regenerate-qr`, {
        method: "POST"
      });
      if (!res.ok) throw new Error("Failed to regenerate token");
      await mutateEmployees(); // reload employees to get the new token

      // We also need to update the locally selected employee to reflect the new state,
      // but reloading employeesRaw is better. To make sure the local selection is correct:

      setShowRegen(false);
      setRegenSuccess(true);
      setTimeout(() => setRegenSuccess(false), 3000);
    } catch (err) {
      setShowRegen(false);
      setRegenError(err instanceof Error ? err.message : "Failed to regenerate token.");
      setTimeout(() => setRegenError(null), 4000);
    }
  }

  function handleDownload() {
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas || !employee) return;
    const url = canvas.toDataURL("image/png").replace("image/png", "image/octet-stream");
    const a = document.createElement("a");
    a.href = url;
    a.download = `qr - ${employee.staffId} - ${activeMode}.png`;
    a.click();
  }

  function handlePrint() {
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas || !employee) return;
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`
      < !DOCTYPE html > <html><head><title>QR — ${employee.name}</title>
        <style>
          body {margin:0; display:flex; flex-direction:column; align-items:center;
               justify-content:center; min-height:100vh; gap:12px; font-family:sans-serif; }
          h2   {font - size:14px; margin:0; }
          p    {font - size:11px; color:#666; margin:0; font-family:monospace; }
        </style></head>
        <body>
          <h2>${employee.name} (${employee.staffId})</h2>
          <img src="${canvas.toDataURL("image/png")}" width="200" height="200" />
          <p>${qrUrl}</p>
        </body></html>
    `);
    win.document.close();
    setTimeout(() => { win.print(); win.close(); }, 250);
  }

  // ─── Render ────────────────────────────────────────────────────────────────
  const btnBase: React.CSSProperties = {
    display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
    padding: "8px 12px", borderRadius: 9, cursor: "pointer",
    fontSize: 12, fontWeight: 600, border: `1px solid ${C.border}`,
    fontFamily: FONT,
  };

  return (
    <>
      <style>{`
        @keyframes fadeUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
      `}</style>

      {showRegen && employee && (
        <RegenModal
          employeeName={employee.name}
          onClose={() => setShowRegen(false)}
          onConfirm={() => { void handleRegen(); }}
        />
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 22, fontFamily: FONT }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <div style={{
              width: 34, height: 34, borderRadius: 9,
              background: C.surface2, border: `1px solid ${C.border} `,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <QrCode size={16} color={C.primary} />
            </div>
            <div>
              <h1 style={{ fontSize: 22, fontWeight: 800, color: C.primaryDark, margin: 0, letterSpacing: "-0.03em", lineHeight: 1.1 }}>
                QR Code Management
              </h1>
              <p style={{ fontSize: 12, color: C.outerGreen, margin: "4px 0 0", lineHeight: 1.4 }}>
                Configure payload strategy, preview and manage employee QR tags.
              </p>
            </div>
          </div>
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 6, background: "#ecfdf5", border: "1px solid #a7f3d0", borderRadius: 100, padding: "4px 10px", ...labelStyle, color: C.primary }}>
              <ShieldCheck size={10} /> No raw PII in QR
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 6, background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 100, padding: "4px 10px", ...labelStyle, color: "#d97706" }}>
              <KeyRound size={10} /> Token signing ready
            </span>
          </div>
        </div>

        {/* Main grid */}
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 300px", gap: 14, alignItems: "start" }}>

          {/* Left: strategy */}
          <div style={{ background: "#fff", borderRadius: 16, border: `1px solid ${C.border} `, overflow: "hidden" }}>
            <div style={{ padding: "14px 16px", borderBottom: `1px solid ${C.surface2} ` }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: C.primaryDark }}>QR Payload Strategy</div>
              <div style={{ fontSize: 12, color: C.outerGreen, marginTop: 2, lineHeight: 1.4 }}>
                Employee details stay in your database — only a token is embedded in the QR.
              </div>
            </div>

            <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 12 }}>

              {/* Mode cards */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
                {MODES.map((m) => {
                  const Icon = m.icon;
                  const isActive = activeMode === m.key;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => selectMode(m.key)}
                      style={{
                        display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8,
                        padding: "11px", borderRadius: 10, cursor: "pointer", textAlign: "left",
                        border: `2px solid ${isActive ? C.primary : C.border} `,
                        background: isActive ? "#ecfdf5" : "#fff",
                        transition: "all 0.15s", fontFamily: FONT,
                      }}
                    >
                      <div style={{
                        width: 28, height: 28, borderRadius: 7,
                        background: isActive ? C.primary : C.surface2,
                        display: "flex", alignItems: "center", justifyContent: "center",
                      }}>
                        <Icon size={14} color={isActive ? "#fff" : C.outerGreen} strokeWidth={2} />
                      </div>
                      <div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: C.primaryDark, lineHeight: 1.2 }}>{m.label}</div>
                        <div style={{ fontSize: 10, color: C.outerGreen, marginTop: 3, lineHeight: 1.4 }}>{m.tagline}</div>
                      </div>
                      <span style={{
                        ...labelStyle,
                        padding: "2px 8px", borderRadius: 100,
                        background: isActive ? "rgba(22,163,74,0.1)" : m.badgeBg,
                        color: isActive ? C.primary : m.badgeColor,
                        border: `1px solid ${isActive ? "rgba(22,163,74,0.25)" : "transparent"} `,
                      }}>
                        {m.badge}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active mode detail */}
              <div style={{ background: C.surface, borderRadius: 10, border: `1px solid ${C.border} `, padding: "12px 14px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                  {(() => { const Icon = activeModeConfig.icon; return <Icon size={13} color={C.primary} />; })()}
                  <span style={{ fontSize: 13, fontWeight: 700, color: C.primaryDark }}>{activeModeConfig.label}</span>
                  <span style={{ marginLeft: "auto", ...labelStyle, padding: "2px 8px", borderRadius: 100, background: activeModeConfig.badgeBg, color: activeModeConfig.badgeColor }}>
                    {activeModeConfig.badge}
                  </span>
                </div>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                  {activeModeConfig.points.map((point, i) => (
                    <li key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                      <CheckCircle2 size={12} color={C.primary} style={{ flexShrink: 0, marginTop: 2 }} />
                      <span style={{ fontSize: 12, color: C.primaryDark, lineHeight: 1.6 }}>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Security checklist */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
                {CHECKLIST(activeMode).map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} style={{
                      display: "flex", alignItems: "center", gap: 7,
                      padding: "8px 10px", borderRadius: 8,
                      background: item.ok ? "#ecfdf5" : C.surface2,
                      border: `1px solid ${item.ok ? "rgba(22,163,74,0.2)" : C.border} `,
                    }}>
                      <Icon size={11} color={item.ok ? C.primary : C.outerGreen} />
                      <span style={{ fontSize: 11, fontWeight: 500, color: item.ok ? C.primaryDark : C.outerGreen }}>
                        {item.label}
                      </span>
                      {item.ok
                        ? <CheckCircle2 size={11} color={C.primary} style={{ marginLeft: "auto" }} />
                        : <span style={{ marginLeft: "auto", ...labelStyle, color: C.outerGreen }}>N/A</span>}
                    </div>
                  );
                })}
              </div>

              {/* Integration note */}
              <div style={{ borderRadius: 10, padding: "10px 12px", border: "1.5px dashed #86efac", background: "#f0fdf4", display: "flex", gap: 9 }}>
                <Info size={13} color={C.primary} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: C.primaryDark, marginBottom: 3 }}>Backend Integration Note</div>
                  <p style={{ fontSize: 11, color: C.outerGreen, margin: 0, lineHeight: 1.6 }}>
                    When a new employee is created, generate a secure token and store it alongside the record.
                    The QR must contain <strong style={{ color: C.primaryDark }}>only that token</strong> — never name, email, or phone directly.
                  </p>
                </div>
              </div>

            </div>
          </div>

          {/* Right: QR preview */}
          <div style={{ background: "#fff", borderRadius: 16, border: `1px solid ${C.border} `, overflow: "hidden" }}>
            <div style={{ padding: "12px 16px", borderBottom: `1px solid ${C.surface2} ` }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: C.primaryDark }}>Employee QR Preview</div>
              <div style={{ fontSize: 11, color: C.outerGreen, marginTop: 2, lineHeight: 1.4 }}>
                Select any employee to view or regenerate their QR.
              </div>
            </div>

            <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10 }}>

              <EmployeePicker
                employees={employees}
                selected={employee}
                onSelect={setSelectedEmp}
              />

              {/* QR graphic */}
              <div style={{
                display: "flex", flexDirection: "column", alignItems: "center", gap: 10,
                padding: "14px 12px", borderRadius: 12,
                background: C.surface, border: `1px solid ${C.border} `,
              }}>
                {employee && (
                  <div style={{ display: "flex", alignItems: "center", gap: 7, padding: "5px 12px", borderRadius: 100, background: C.primaryDark }}>
                    <div style={{
                      width: 20, height: 20, borderRadius: 5,
                      background: avatarColor(employee.staffId), color: "#fff",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 8, fontWeight: 800,
                    }}>
                      {employee.avatar}
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 600, color: "#fff", letterSpacing: "0.01em" }}>
                      {employee.name}
                    </span>
                    <span style={{ fontSize: 10, color: "rgba(255,255,255,0.4)" }}>
                      {employee.staffId}
                    </span>
                  </div>
                )}

                <div
                  ref={qrRef}
                  style={{ background: "#fff", padding: 10, borderRadius: 10, border: `1.5px solid ${C.border} `, boxShadow: "0 2px 10px rgba(0,0,0,0.07)" }}
                >
                  {hasToken ? (
                    <QRCodeCanvas
                      value={qrUrl}
                      size={150}
                      level="H"
                      fgColor={C.primaryDark}
                      bgColor="#ffffff"
                      marginSize={2}
                    />
                  ) : (
                    <div style={{ width: 150, height: 150, display: "flex", alignItems: "center", justifyContent: "center", background: C.surface2, borderRadius: 8 }}>
                      <span style={{ fontSize: 11, color: C.outerGreen, textAlign: "center", lineHeight: 1.5, padding: "0 12px" }}>
                        Select an employee<br />to preview their QR
                      </span>
                    </div>
                  )}
                </div>

                <span style={{ fontSize: 10, color: C.outerGreen, lineHeight: 1 }}>
                  Strategy: <strong style={{ color: C.primaryDark, fontWeight: 700 }}>{activeModeConfig.label}</strong>
                </span>
              </div>

              {/* Success / error toasts */}
              {regenSuccess && (
                <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 8, background: "#ecfdf5", border: "1px solid rgba(22,163,74,0.2)", animation: "fadeUp 0.2s ease" }}>
                  <CheckCircle2 size={12} color={C.primary} />
                  <span style={{ fontSize: 11, fontWeight: 600, color: C.primary }}>Token regenerated — new QR is active.</span>
                </div>
              )}
              {regenError && (
                <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 8, background: "#fef2f2", border: "1px solid rgba(220,38,38,0.2)", animation: "fadeUp 0.2s ease" }}>
                  <AlertTriangle size={12} color="#dc2626" />
                  <span style={{ fontSize: 11, fontWeight: 600, color: "#dc2626" }}>{regenError}</span>
                </div>
              )}

              {/* Token URL */}
              <div style={{ borderRadius: 9, background: C.primaryDark, padding: "9px 12px", display: "flex", alignItems: "center", gap: 8 }}>
                <code style={{ fontSize: 10, color: "#86efac", fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1, lineHeight: 1 }}>
                  {qrUrl || "—"}
                </code>
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!hasToken}
                  title={copied ? "Copied!" : "Copy URL"}
                  style={{
                    background: "none", border: "none", padding: 4, flexShrink: 0,
                    cursor: hasToken ? "pointer" : "default",
                    color: copied ? "#eab308" : "rgba(255,255,255,0.35)",
                    transition: "color 0.2s",
                  }}
                >
                  {copied ? <CheckCircle2 size={13} /> : <Copy size={13} />}
                </button>
              </div>

              {/* Action buttons */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={!hasToken}
                  style={{ ...btnBase, background: "#fff", color: C.primaryDark, opacity: hasToken ? 1 : 0.4, cursor: hasToken ? "pointer" : "not-allowed" }}
                >
                  <Download size={12} /> Download
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  disabled={!hasToken}
                  style={{ ...btnBase, background: "#fff", color: C.primaryDark, opacity: hasToken ? 1 : 0.4, cursor: hasToken ? "pointer" : "not-allowed" }}
                >
                  <Printer size={12} /> Print
                </button>
                <button
                  type="button"
                  onClick={() => setShowRegen(true)}
                  disabled={!hasToken}
                  style={{
                    ...btnBase,
                    gridColumn: "1/-1",
                    border: "1px solid #fde68a",
                    background: "#fffbeb",
                    color: "#d97706",
                    fontWeight: 700,
                    opacity: hasToken ? 1 : 0.4,
                    cursor: hasToken ? "pointer" : "not-allowed",
                  }}
                >
                  <RefreshCw size={12} /> Regenerate Token
                </button>
              </div>

              {/* Warning */}
              <div style={{ display: "flex", gap: 7, padding: "9px 12px", borderRadius: 8, background: "#fffbeb", border: "1px solid #fde68a" }}>
                <AlertTriangle size={12} color="#d97706" style={{ flexShrink: 0, marginTop: 1 }} />
                <span style={{ fontSize: 11, color: "#d97706", lineHeight: 1.5 }}>
                  Regenerating revokes the current token — printed QR tags will stop working immediately.
                </span>
              </div>

            </div>
          </div>
        </div>
      </div>
    </>
  );
}
