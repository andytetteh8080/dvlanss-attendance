"use client";

import { useMemo, useState } from "react";
import {
  Search, ShieldCheck, AlertTriangle, Download, RefreshCw,
  Filter, Wifi, Info, Clock, User, Settings, CalendarDays,
  CheckCircle2, XCircle, Eye, X,
} from "lucide-react";
import { downloadCsv } from "../../utils/export";
import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";
import { Dropdown } from "@/components/dropdown";

const C = {
  primaryDark: "#0f172a",
  primary: "#16a34a",
  outerGreen: "#475569",
  surface: "#f8fafc",
  surface2: "#f1f5f9",
  border: "#e2e8f0",
  red: "#dc2626",
  amber: "#d97706",
  amberBg: "#fffbeb",
  amberBorder: "#fde68a",
};

type AuditLevel = "Info" | "Warning" | "Critical";
type AuditType = "Auth" | "Attendance" | "Data" | "Settings";
type AuditStatus = "Success" | "Blocked";

type AuditLog = {
  id: string;
  datePart: string;
  timePart: string;
  actor: string;
  action: string;
  type: AuditType;
  level: AuditLevel;
  ip: string;
  status: AuditStatus;
  detail?: string;
};

type AuditRow = {
  _id?: string;
  id?: string;
  timestamp: number | string;
  actor?: string;
  action?: string;
  type?: AuditType;
  level?: AuditLevel;
  ipAddress?: string;
  status?: AuditStatus;
  detail?: string;
};

function normalizeActor(actor: string): string {
  const trimmed = actor.trim();
  if (!trimmed) return "System";
  const lower = trimmed.toLowerCase();
  if (lower === "system") return "System";
  if (lower === "security") return "Security";
  if (/^(user_|usr_|clerk_)/i.test(trimmed)) return "Admin";
  if (trimmed.length > 24 && /^[a-z0-9_-]+$/i.test(trimmed)) return "Admin";
  return trimmed;
}

function cleanIp(value: string | undefined): string {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return "—";
  const normalized = trimmed.replace(/^::ffff:/i, "");
  if (normalized.toLowerCase() === "unknown") return "—";
  return normalized;
}

const LEVEL_CFG = {
  Info:     { color: C.primary,  bg: "#ecfdf5", border: "rgba(22,163,74,0.2)",  icon: Info },
  Warning:  { color: C.amber,    bg: C.amberBg, border: C.amberBorder,           icon: AlertTriangle },
  Critical: { color: C.red,      bg: "#fef2f2", border: "rgba(220,38,38,0.2)",  icon: XCircle },
};

const TYPE_CFG = {
  Auth:       { color: "#7c3aed",    bg: "#f5f3ff",  icon: ShieldCheck },
  Attendance: { color: C.primary,    bg: "#ecfdf5",  icon: CalendarDays },
  Data:       { color: C.outerGreen, bg: C.surface2, icon: Filter },
  Settings:   { color: C.amber,      bg: C.amberBg,  icon: Settings },
};

const TYPE_OPTS: { value: AuditType | "All"; label: string }[] = [
  { value: "All",        label: "All Types"  },
  { value: "Auth",       label: "Auth"       },
  { value: "Attendance", label: "Attendance" },
  { value: "Data",       label: "Data"       },
  { value: "Settings",   label: "Settings"   },
];

const LEVEL_OPTS: { value: AuditLevel | "All"; label: string }[] = [
  { value: "All",      label: "All Levels" },
  { value: "Info",     label: "Info"       },
  { value: "Warning",  label: "Warning"    },
  { value: "Critical", label: "Critical"   },
];

function DetailModal({ log, onClose }: { log: AuditLog; onClose: () => void }) {
  const lvl = LEVEL_CFG[log.level];
  const typ = TYPE_CFG[log.type];
  const LvlIcon = lvl.icon;
  const TypIcon = typ.icon;
  const isBlocked = log.status === "Blocked";

  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(15,23,42,0.5)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center" }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: "#fff", borderRadius: 18, padding: 28, width: 440, boxShadow: "0 20px 60px rgba(0,0,0,0.15)", display: "flex", flexDirection: "column", gap: 18, animation: "fadeUp 0.2s ease" }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 15, color: C.primaryDark }}>{log.id}</div>
            <div style={{ fontSize: 11, color: C.outerGreen, marginTop: 2, display: "flex", alignItems: "center", gap: 5 }}>
              <Clock size={10} /> {log.datePart} · {log.timePart}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ border: "none", background: C.surface2, borderRadius: 7, width: 28, height: 28, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            <X size={13} color={C.outerGreen} />
          </button>
        </div>

        <div style={{ background: C.surface, borderRadius: 10, padding: "12px 14px", fontSize: 13, fontWeight: 600, color: C.primaryDark, lineHeight: 1.5 }}>
          {log.action}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 100, fontSize: 11, fontWeight: 600, background: lvl.bg, color: lvl.color, border: `1px solid ${lvl.border}` }}>
            <LvlIcon size={11} /> {log.level}
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 100, fontSize: 11, fontWeight: 600, background: typ.bg, color: typ.color, border: `1px solid ${typ.color}22` }}>
            <TypIcon size={11} /> {log.type}
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 100, fontSize: 11, fontWeight: 600, background: isBlocked ? "#fef2f2" : "#ecfdf5", color: isBlocked ? C.red : C.primary, border: `1px solid ${isBlocked ? "rgba(220,38,38,0.2)" : "rgba(22,163,74,0.2)"}` }}>
            {isBlocked ? <XCircle size={11} /> : <CheckCircle2 size={11} />} {log.status}
          </span>
        </div>

        {log.detail && (
          <div style={{ background: C.surface2, borderRadius: 10, padding: "12px 14px", fontSize: 12, color: C.outerGreen, lineHeight: 1.7 }}>
            {log.detail}
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div style={{ background: C.surface, borderRadius: 10, padding: "10px 14px" }}>
            <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: C.outerGreen, marginBottom: 4 }}>Actor</div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, color: C.primaryDark }}>
              <User size={12} color={C.outerGreen} /> {log.actor}
            </div>
          </div>
          <div style={{ background: C.surface, borderRadius: 10, padding: "10px 14px" }}>
            <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: C.outerGreen, marginBottom: 4 }}>IP Address</div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, color: C.primaryDark, fontFamily: "monospace" }}>
              <Wifi size={12} color={C.outerGreen} /> {log.ip}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AuditLogsPage() {
  const { data: rows } = useSWR<AuditRow[]>('/api/audit', fetcher);

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<AuditType | "All">("All");
  const [levelFilter, setLevelFilter] = useState<AuditLevel | "All">("All");
  const [detail, setDetail] = useState<AuditLog | null>(null);

  const logs = useMemo<AuditLog[]>(() =>
    (Array.isArray(rows) ? rows : []).map((r) => {
      const d = new Date(r.timestamp);
      return {
        id: String(r._id ?? r.id ?? ""),
        datePart: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
        timePart: d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
        actor: normalizeActor(r.actor ?? ""),
        action: r.action ?? "—",
        type: r.type ?? "Data",
        level: r.level ?? "Info",
        ip: cleanIp(r.ipAddress),
        status: r.status ?? "Success",
        detail: r.detail,
      };
    }),
    [rows]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) =>
      (!q || log.action.toLowerCase().includes(q) || log.actor.toLowerCase().includes(q) || log.id.toLowerCase().includes(q)) &&
      (typeFilter === "All" || log.type === typeFilter) &&
      (levelFilter === "All" || log.level === levelFilter)
    );
  }, [logs, query, typeFilter, levelFilter]);

  const exportRows = filtered.map((log) => ({
    Id: log.id,
    Date: log.datePart,
    Time: log.timePart,
    Actor: log.actor,
    Action: log.action,
    Type: log.type,
    Level: log.level,
    Status: log.status,
    IP: log.ip,
    Detail: log.detail ?? "",
  }));

  const inp: React.CSSProperties = {
    padding: "8px 12px", borderRadius: 9, border: `1.5px solid ${C.border}`,
    background: "#fff", fontSize: 12, color: C.primaryDark,
    fontFamily: "inherit", outline: "none",
  };
  const lbl10: React.CSSProperties = {
    fontSize: 10, fontWeight: 700, letterSpacing: "0.08em",
    textTransform: "uppercase", color: C.outerGreen,
    display: "block", marginBottom: 5,
  };

  return (
    <>
      <style>{`
        @keyframes fadeUp { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:none; } }
        .aud-row:hover td { background:${C.surface} !important; }
      `}</style>

      {detail && <DetailModal log={detail} onClose={() => setDetail(null)} />}

      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 14 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 6 }}>
              <div style={{ width: 34, height: 34, borderRadius: 9, background: C.surface2, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <ShieldCheck size={16} color={C.primary} />
              </div>
              <h1 style={{ fontSize: 22, fontWeight: 800, color: C.primaryDark, margin: 0, letterSpacing: "-0.03em" }}>Audit Logs</h1>
            </div>
            <p style={{ fontSize: 12, color: C.outerGreen, margin: 0 }}>
              Track sensitive actions, authentication events, and data changes across the system.
            </p>
          </div>
          <div style={{ display: "flex", gap: 9 }}>
            <button
              type="button"
              style={{ display: "flex", alignItems: "center", gap: 7, padding: "9px 15px", borderRadius: 9, cursor: "pointer", border: `1px solid ${C.border}`, background: "#fff", color: C.primaryDark, fontSize: 12, fontWeight: 600 }}
            >
              <RefreshCw size={13} /> Refresh
            </button>
            <button
              type="button"
              onClick={() => downloadCsv(exportRows, `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`)}
              style={{ display: "flex", alignItems: "center", gap: 7, padding: "9px 15px", borderRadius: 9, cursor: "pointer", border: "none", background: C.primary, color: "#fff", fontSize: 12, fontWeight: 700 }}
            >
              <Download size={13} /> Export CSV
            </button>
          </div>
        </div>

        {/* Table card */}
        <div style={{ background: "#fff", borderRadius: 16, border: `1px solid ${C.border}`, overflow: "hidden" }}>

          {/* Filters */}
          <div style={{ padding: "16px 20px", borderBottom: `1px solid ${C.surface2}`, display: "flex", alignItems: "flex-end", flexWrap: "wrap", gap: 14 }}>

            {/* Search */}
            <div style={{ flex: "1 1 220px", minWidth: 200 }}>
              <label style={lbl10}>Search</label>
              <div style={{ position: "relative" }}>
                <Search size={13} color={C.outerGreen} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Action, actor or ID…"
                  style={{ ...inp, paddingLeft: 30, width: "100%", boxSizing: "border-box" }}
                />
              </div>
            </div>

            {/* Type */}
            <div>
              <label style={lbl10}>Type</label>
              <Dropdown
                value={typeFilter}
                options={TYPE_OPTS}
                onChange={(v) => setTypeFilter(v as AuditType | "All")}
                icon={<Filter size={13} />}
                size="sm"
                align="left"
              />
            </div>

            {/* Level */}
            <div>
              <label style={lbl10}>Level</label>
              <Dropdown
                value={levelFilter}
                options={LEVEL_OPTS}
                onChange={(v) => setLevelFilter(v as AuditLevel | "All")}
                icon={<AlertTriangle size={13} />}
                size="sm"
                align="left"
              />
            </div>

            <span style={{ marginLeft: "auto", fontSize: 11, color: C.outerGreen, alignSelf: "flex-end", paddingBottom: 2, whiteSpace: "nowrap" }}>
              {filtered.length} of {logs.length} records
            </span>
          </div>

          {/* Table */}
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ background: C.surface, borderBottom: `1px solid ${C.border}` }}>
                  {["Time", "Actor", "Action", "Type", "Level", "IP Address", "Status", ""].map((h) => (
                    <th key={h} style={{ padding: "10px 14px", textAlign: "left", fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", color: C.outerGreen, whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows === undefined ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", padding: "48px 20px", color: C.outerGreen, fontSize: 13 }}>
                      Loading audit logs…
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", padding: "48px 20px", color: C.outerGreen, fontSize: 13 }}>
                      No audit logs match the current filters.
                    </td>
                  </tr>
                ) : filtered.map((log, i) => {
                  const lvl = LEVEL_CFG[log.level];
                  const typ = TYPE_CFG[log.type];
                  const LvlIcon = lvl.icon;
                  const TypIcon = typ.icon;
                  const isBlocked = log.status === "Blocked";

                  return (
                    <tr key={log.id} className="aud-row" style={{ borderBottom: i < filtered.length - 1 ? `1px solid ${C.surface2}` : "none" }}>

                      {/* Time */}
                      <td style={{ padding: "12px 14px", whiteSpace: "nowrap" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                          <span style={{ fontWeight: 600, color: C.primaryDark, fontSize: 11 }}>{log.datePart}</span>
                          <span style={{ fontSize: 10, color: C.outerGreen, display: "flex", alignItems: "center", gap: 3 }}>
                            <Clock size={9} /> {log.timePart}
                          </span>
                        </div>
                      </td>

                      {/* Actor */}
                      <td style={{ padding: "12px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <div style={{
                            width: 26, height: 26, borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center",
                            background: log.actor === "System" ? C.surface2 : log.actor === "Security" ? "#fef2f2" : "#ecfdf5",
                          }}>
                            <User size={12} color={log.actor === "System" ? C.outerGreen : log.actor === "Security" ? C.red : C.primary} />
                          </div>
                          <span style={{ fontWeight: 600, color: C.primaryDark }}>{log.actor}</span>
                        </div>
                      </td>

                      {/* Action */}
                      <td style={{ padding: "12px 14px", maxWidth: 240 }}>
                        <span style={{ color: C.primaryDark, lineHeight: 1.5 }}>{log.action}</span>
                      </td>

                      {/* Type */}
                      <td style={{ padding: "12px 14px" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 9px", borderRadius: 6, background: typ.bg, color: typ.color, fontSize: 11, fontWeight: 600 }}>
                          <TypIcon size={10} /> {log.type}
                        </span>
                      </td>

                      {/* Level */}
                      <td style={{ padding: "12px 14px" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 100, fontSize: 11, fontWeight: 600, background: lvl.bg, color: lvl.color, border: `1px solid ${lvl.border}` }}>
                          <LvlIcon size={11} /> {log.level}
                        </span>
                      </td>

                      {/* IP */}
                      <td style={{ padding: "12px 14px" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: isBlocked ? C.red : C.outerGreen, fontFamily: "monospace", fontWeight: isBlocked ? 700 : 400 }}>
                          <Wifi size={10} color={isBlocked ? C.red : C.outerGreen} /> {log.ip || "—"}
                        </span>
                      </td>

                      {/* Status */}
                      <td style={{ padding: "12px 14px" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 100, fontSize: 11, fontWeight: 600, background: isBlocked ? "#fef2f2" : "#ecfdf5", color: isBlocked ? C.red : C.primary, border: `1px solid ${isBlocked ? "rgba(220,38,38,0.2)" : "rgba(22,163,74,0.2)"}` }}>
                          {isBlocked ? <XCircle size={11} /> : <CheckCircle2 size={11} />} {log.status}
                        </span>
                      </td>

                      {/* Details */}
                      <td style={{ padding: "12px 14px" }}>
                        <button
                          type="button"
                          onClick={() => setDetail(log)}
                          style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "5px 10px", borderRadius: 7, cursor: "pointer", border: `1px solid ${C.border}`, background: "#fff", color: C.primaryDark, fontSize: 11, fontWeight: 600, whiteSpace: "nowrap" }}
                        >
                          <Eye size={11} color={C.outerGreen} /> View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div style={{ padding: "12px 20px", borderTop: `1px solid ${C.surface2}`, display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldCheck size={12} color={C.outerGreen} />
            <span style={{ fontSize: 11, color: C.outerGreen }}>
              Audit logs are <strong>immutable</strong> — records cannot be edited or deleted. Retained for 12 months.
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
