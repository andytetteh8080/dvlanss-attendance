"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  ShieldCheck,
  AlertTriangle,
  Download,
  Filter,
  Info,
  Clock,
  User,
  Settings,
  CalendarDays,
  CheckCircle2,
  XCircle,
  Eye,
  X,
  Database,
  List,
  Smartphone,
  Monitor,
  Tablet,
} from "lucide-react";
import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";
import { formatTime12h } from "@/lib/timeUtils";
import { downloadCsv, downloadXlsx } from "../../utils/export";
import { Dropdown } from "@/components/dropdown";
import { C } from "@/lib/colors";

type AuditLevel = "Info" | "Warning" | "Critical";
type AuditType = "Auth" | "Attendance" | "Data" | "Settings";
type AuditStatus = "Success" | "Blocked";

type AuditLog = {
  id: string;
  datePart: string;
  timePart: string;
  actor: string;
  action: string;
  target: string | null;
  type: AuditType;
  level: AuditLevel;
  status: AuditStatus;
  device: string;
  detail: string;
};

type AuditRow = {
  _id?: string;
  id?: string;
  timestamp: number | string;
  actor?: string;
  action?: string;
  target?: string | null;
  type?: AuditType;
  level?: AuditLevel;
  status?: AuditStatus;
  device?: string;
  detail?: string;
  details?: string;
};

function normalizeActor(actor: string): string {
  const t = actor.trim();
  if (!t) return "System";
  const l = t.toLowerCase();
  if (l === "system") return "System";
  if (l === "security") return "Security";
  if (/^(user_|usr_|clerk_)/i.test(t)) return "Admin";
  if (t.length > 24 && /^[a-z0-9_-]+$/i.test(t)) return "Admin";
  return t;
}

function parseDevice(raw: string | undefined): {
  label: string;
  icon: "mobile" | "tablet" | "desktop";
} {
  if (!raw || raw === "—") return { label: "Unknown", icon: "desktop" };
  const s = raw.toLowerCase();
  const isMobile =
    /mobile|android(?!.*tablet)|iphone|ipod|blackberry|windows phone/.test(s);
  const isTablet = /ipad|tablet|kindle|playbook/.test(s);

  let os = "";
  if (s.includes("windows")) os = "Windows";
  else if (s.includes("mac os")) os = "macOS";
  else if (s.includes("android")) os = "Android";
  else if (s.includes("iphone")) os = "iPhone";
  else if (s.includes("ipad")) os = "iPad";
  else if (s.includes("linux")) os = "Linux";

  let browser = "";
  if (s.includes("edg/") || s.includes("edge/")) browser = "Edge";
  else if (s.includes("opr/") || s.includes("opera")) browser = "Opera";
  else if (s.includes("chrome") && !s.includes("chromium")) browser = "Chrome";
  else if (s.includes("firefox")) browser = "Firefox";
  else if (s.includes("safari") && !s.includes("chrome")) browser = "Safari";
  else if (s.includes("chromium")) browser = "Chromium";

  let model = "";
  if (s.includes("iphone")) {
    const match = raw.match(/iPhone; CPU iPhone OS ([\d_]+)/);
    if (match) model = `iPhone (iOS ${match[1].replace(/_/g, ".")})`;
  } else if (s.includes("android")) {
    const match = raw.match(/Android [\d.]+; ([^;)]+)/);
    if (match && !match[1].includes("Build")) model = match[1].trim();
  }

  const parts = [browser, model || os].filter(Boolean);
  return {
    label: parts.length ? parts.join(" · ") : raw.slice(0, 28),
    icon: isTablet ? "tablet" : isMobile ? "mobile" : "desktop",
  };
}

function DeviceIcon({
  type,
  size = 10,
}: {
  type: "mobile" | "tablet" | "desktop";
  size?: number;
}) {
  if (type === "mobile") return <Smartphone size={size} color={C.outerGreen} />;
  if (type === "tablet") return <Tablet size={size} color={C.outerGreen} />;
  return <Monitor size={size} color={C.outerGreen} />;
}

const LEVEL_CFG: Record<
  string,
  { color: string; bg: string; border: string; icon: React.ElementType }
> = {
  Info: {
    color: C.primary,
    bg: "#ecfdf5",
    border: "rgba(22,163,74,0.2)",
    icon: Info,
  },
  Warning: {
    color: C.amber,
    bg: C.amberBg,
    border: C.amberBorder,
    icon: AlertTriangle,
  },
  Critical: {
    color: C.red,
    bg: "#fef2f2",
    border: "rgba(220,38,38,0.2)",
    icon: XCircle,
  },
};

const TYPE_CFG: Record<
  string,
  { color: string; bg: string; icon: React.ElementType }
> = {
  Auth: { color: "#7c3aed", bg: "#f5f3ff", icon: ShieldCheck },
  Attendance: { color: "#0891b2", bg: "#ecfeff", icon: CalendarDays },
  Data: { color: C.primary, bg: "#ecfdf5", icon: Database },
  Settings: { color: C.amber, bg: C.amberBg, icon: Settings },
};

const TYPE_OPTS = [
  { value: "All" as const, label: "All Types", icon: List },
  { value: "Auth" as const, label: "Auth", icon: ShieldCheck },
  { value: "Attendance" as const, label: "Attendance", icon: CalendarDays },
  { value: "Data" as const, label: "Data", icon: Database },
  { value: "Settings" as const, label: "Settings", icon: Settings },
];
const LEVEL_OPTS = [
  { value: "All" as const, label: "All Levels", icon: ShieldCheck },
  { value: "Info" as const, label: "Info", icon: Info },
  { value: "Warning" as const, label: "Warning", icon: AlertTriangle },
  { value: "Critical" as const, label: "Critical", icon: XCircle },
];
const STATUS_OPTS = [
  { value: "All" as const, label: "All Statuses", icon: Filter },
  { value: "Success" as const, label: "Success", icon: CheckCircle2 },
  { value: "Blocked" as const, label: "Blocked", icon: XCircle },
];

function DetailModal({ log, onClose }: { log: AuditLog; onClose: () => void }) {
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, []);

  const lvl = LEVEL_CFG[log.level] || LEVEL_CFG.Info;
  const typ = TYPE_CFG[log.type] || TYPE_CFG.Data;
  const LvlIcon = lvl.icon;
  const TypIcon = typ.icon;
  const isBlocked = log.status === "Blocked";
  const dev = parseDevice(log.device);

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(15,23,42,0.5)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#fff",
          borderRadius: 18,
          padding: 28,
          width: "100%",
          maxWidth: 460,
          boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
          display: "flex",
          flexDirection: "column",
          gap: 18,
          maxHeight: "calc(100vh - 32px)",
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          animation: "fadeUp 0.2s ease",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <div>
            <div
              style={{
                fontWeight: 800,
                fontSize: 13,
                color: C.primaryDark,
                fontFamily: "monospace",
              }}
            >
              {log.id}
            </div>
            <div
              style={{
                fontSize: 11,
                color: C.outerGreen,
                marginTop: 3,
                display: "flex",
                alignItems: "center",
                gap: 5,
              }}
            >
              <Clock size={10} /> {log.datePart} · {log.timePart}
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
            background: C.surface,
            borderRadius: 10,
            padding: "12px 14px",
            fontSize: 13,
            fontWeight: 600,
            color: C.primaryDark,
            lineHeight: 1.5,
          }}
        >
          {log.action}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "4px 10px",
              borderRadius: 100,
              fontSize: 11,
              fontWeight: 600,
              background: lvl.bg,
              color: lvl.color,
              border: `1px solid ${lvl.border}`,
            }}
          >
            <LvlIcon size={11} /> {log.level}
          </span>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "4px 10px",
              borderRadius: 100,
              fontSize: 11,
              fontWeight: 600,
              background: typ.bg,
              color: typ.color,
              border: `1px solid ${typ.color}22`,
            }}
          >
            <TypIcon size={11} /> {log.type}
          </span>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "4px 10px",
              borderRadius: 100,
              fontSize: 11,
              fontWeight: 600,
              background: isBlocked ? "#fef2f2" : "#ecfdf5",
              color: isBlocked ? C.red : C.primary,
              border: `1px solid ${isBlocked ? "rgba(220,38,38,0.2)" : "rgba(22,163,74,0.2)"}`,
            }}
          >
            {isBlocked ? <XCircle size={11} /> : <CheckCircle2 size={11} />}{" "}
            {log.status}
          </span>
        </div>

        {log.detail && (
          <div
            style={{
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 10,
              padding: "14px",
            }}
          >
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: C.outerGreen,
                marginBottom: 8,
              }}
            >
              Detailed Description
            </div>
            <div
              style={{
                fontSize: 12,
                color: C.primaryDark,
                lineHeight: 1.6,
                fontWeight: 500,
              }}
            >
              {log.detail.replace(/::ffff:/g, "")}
            </div>
          </div>
        )}

        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
        >
          <div
            style={{
              background: C.surface,
              borderRadius: 10,
              padding: "12px 14px",
              border: `1px solid ${C.border}`,
            }}
          >
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: C.outerGreen,
                marginBottom: 6,
              }}
            >
              Actor
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: 12,
                fontWeight: 600,
                color: C.primaryDark,
              }}
            >
              <div
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  background: C.surface2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <User size={12} color={C.primary} />
              </div>
              {log.actor}
            </div>
          </div>
          <div
            style={{
              background: C.surface,
              borderRadius: 10,
              padding: "12px 14px",
              border: `1px solid ${C.border}`,
            }}
          >
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: C.outerGreen,
                marginBottom: 6,
              }}
            >
              Source Device
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: 12,
                fontWeight: 600,
                color: C.primaryDark,
              }}
            >
              <div
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  background: C.surface2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <DeviceIcon type={dev.icon} size={12} />
              </div>
              <span
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {dev.label}
              </span>
            </div>
          </div>
          {log.target && (
            <div
              style={{
                background: C.surface,
                borderRadius: 10,
                padding: "12px 14px",
                gridColumn: "1/-1",
                border: `1px solid ${C.border}`,
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  color: C.outerGreen,
                  marginBottom: 6,
                }}
              >
                Affected Resource (Target)
              </div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: C.primaryDark,
                  fontFamily: "monospace",
                }}
              >
                {log.target}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function HistoryLogsPage() {
  const { data: res } = useSWR<
    { data: AuditRow[]; total: number } | AuditRow[]
  >("/api/audit?limit=500", fetcher);

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<AuditType | "All">("All");
  const [levelFilter, setLevelFilter] = useState<AuditLevel | "All">("All");
  const [statusFilter, setStatusFilter] = useState<AuditStatus | "All">("All");
  const [detail, setDetail] = useState<AuditLog | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "info" | "warning";
    text: string;
  } | null>(null);

  const notify = (
    text: string,
    type: "success" | "info" | "warning" = "info",
  ) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3000);
  };

  const rawRows: AuditRow[] = useMemo(() => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    return Array.isArray(res.data) ? res.data : [];
  }, [res]);

  const logs = useMemo<AuditLog[]>(
    () =>
      rawRows.map((r) => {
        const d = new Date(r.timestamp);
        return {
          id: String(r._id ?? r.id ?? ""),
          datePart: d.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          timePart: formatTime12h(
            d.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            }),
          ),
          actor: normalizeActor(r.actor ?? ""),
          action: r.action ?? "—",
          target: r.target ?? null,
          type: r.type ?? "Data",
          level: r.level ?? "Info",
          status: r.status ?? "Success",
          device: r.device ?? "—",
          detail: r.detail ?? r.details ?? "",
        };
      }),
    [rawRows],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter(
      (log) =>
        (!q ||
          log.action.toLowerCase().includes(q) ||
          log.actor.toLowerCase().includes(q) ||
          log.id.toLowerCase().includes(q) ||
          log.device.toLowerCase().includes(q)) &&
        (typeFilter === "All" || log.type === typeFilter) &&
        (levelFilter === "All" || log.level === levelFilter) &&
        (statusFilter === "All" || log.status === statusFilter),
    );
  }, [logs, query, typeFilter, levelFilter, statusFilter]);

  const exportRows = filtered.map((log) => ({
    Id: log.id,
    Date: log.datePart,
    Time: log.timePart,
    Actor: log.actor,
    Action: log.action,
    Target: log.target ?? "",
    Type: log.type,
    Level: log.level,
    Status: log.status,
    Device: log.device,
    Detail: log.detail,
  }));

  const anyFilterActive =
    typeFilter !== "All" ||
    levelFilter !== "All" ||
    statusFilter !== "All" ||
    !!query;

  const inp: React.CSSProperties = {
    padding: "8px 12px",
    borderRadius: 9,
    border: `1.5px solid ${C.border}`,
    background: "#fff",
    fontSize: 12,
    color: "#000",
    fontFamily: "inherit",
    outline: "none",
  };
  const lbl10: React.CSSProperties = {
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: C.outerGreen,
    display: "block",
    marginBottom: 5,
  };

  return (
    <>
      <style>{`
        @keyframes fadeUp { from { opacity:0; transform:translateY(10px) } to { opacity:1; transform:none } }
        .aud-row:hover td { background:${C.surface} !important; cursor:pointer; }
      `}</style>

      {detail && <DetailModal log={detail} onClose={() => setDetail(null)} />}

      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        {}
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 14,
          }}
        >
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 9,
                marginBottom: 6,
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  background: C.surface2,
                  border: `1px solid ${C.border}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ShieldCheck size={16} color={C.primary} />
              </div>
              <h1
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: C.primaryDark,
                  margin: 0,
                  letterSpacing: "-0.03em",
                }}
              >
                History Logs
              </h1>
            </div>
            <p style={{ fontSize: 12, color: C.outerGreen, margin: 0 }}>
              Track sensitive actions, authentication events, and data changes
              across the system.
            </p>
          </div>
          <div style={{ display: "flex", gap: 9 }}>
            <button
              type="button"
              onClick={() => {
                downloadCsv(
                  exportRows,
                  `history-logs-${new Date().toISOString().slice(0, 10)}.csv`,
                );
                notify("History logs exported as CSV.", "success");
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                padding: "9px 15px",
                borderRadius: 9,
                cursor: "pointer",
                border: `1px solid ${C.border}`,
                background: "#fff",
                color: C.primaryDark,
                fontSize: 12,
                fontWeight: 600,
                fontFamily: "inherit",
              }}
            >
              <Download size={13} /> CSV
            </button>
            <button
              type="button"
              onClick={() => {
                downloadXlsx(
                  exportRows,
                  `history-logs-${new Date().toISOString().slice(0, 10)}.xlsx`,
                  "History Logs",
                );
                notify("History logs exported as Excel.", "success");
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                padding: "9px 15px",
                borderRadius: 9,
                cursor: "pointer",
                border: "none",
                background: C.primary,
                color: "#fff",
                fontSize: 12,
                fontWeight: 700,
                fontFamily: "inherit",
              }}
            >
              <Download size={13} /> Excel
            </button>
          </div>
        </div>

        {}
        <div
          style={{
            background: "#fff",
            borderRadius: 16,
            border: `1px solid ${C.border}`,
            overflow: "hidden",
          }}
        >
          {}
          <div
            style={{
              padding: "16px 20px",
              borderBottom: `1px solid ${C.surface2}`,
              display: "flex",
              alignItems: "flex-end",
              flexWrap: "wrap",
              gap: 14,
            }}
          >
            <div style={{ flex: "1 1 220px", minWidth: 200 }}>
              <label style={lbl10}>Search</label>
              <div style={{ position: "relative" }}>
                <Search
                  size={13}
                  color={C.outerGreen}
                  style={{
                    position: "absolute",
                    left: 10,
                    top: "50%",
                    transform: "translateY(-50%)",
                    pointerEvents: "none",
                  }}
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Action, actor, device or ID…"
                  style={{
                    ...inp,
                    paddingLeft: 30,
                    width: "100%",
                    boxSizing: "border-box",
                  }}
                />
              </div>
            </div>
            <div>
              <label style={lbl10}>Type</label>
              <Dropdown
                value={typeFilter}
                options={TYPE_OPTS.map((o) => ({
                  ...o,
                  icon: <o.icon size={13} />,
                }))}
                onChange={setTypeFilter}
                icon={<List size={13} />}
                size="sm"
                align="left"
              />
            </div>
            <div>
              <label style={lbl10}>Level</label>
              <Dropdown
                value={levelFilter}
                options={LEVEL_OPTS.map((o) => ({
                  ...o,
                  icon: <o.icon size={13} />,
                }))}
                onChange={setLevelFilter}
                icon={<ShieldCheck size={13} />}
                size="sm"
                align="left"
              />
            </div>
            <div>
              <label style={lbl10}>Status</label>
              <Dropdown
                value={statusFilter}
                options={STATUS_OPTS.map((o) => ({
                  ...o,
                  icon: <o.icon size={13} />,
                }))}
                onChange={setStatusFilter}
                icon={<Filter size={13} />}
                size="sm"
                align="left"
              />
            </div>
            {anyFilterActive && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setTypeFilter("All");
                  setLevelFilter("All");
                  setStatusFilter("All");
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "7px 12px",
                  borderRadius: 8,
                  border: `1px solid ${C.border}`,
                  background: C.surface2,
                  color: C.outerGreen,
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                  alignSelf: "flex-end",
                  fontFamily: "inherit",
                }}
              >
                <X size={11} /> Clear
              </button>
            )}
            <span
              style={{
                marginLeft: "auto",
                fontSize: 11,
                color: C.outerGreen,
                alignSelf: "flex-end",
                paddingBottom: 2,
                whiteSpace: "nowrap",
              }}
            >
              {filtered.length} of {logs.length} records
            </span>
          </div>

          {}
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: 12,
              }}
            >
              <thead>
                <tr
                  style={{
                    background: C.surface,
                    borderBottom: `1px solid ${C.border}`,
                  }}
                >
                  {[
                    "Time",
                    "Actor",
                    "Action",
                    "Type",
                    "Level",
                    "Device",
                    "Status",
                    "",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "10px 14px",
                        textAlign: "left",
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: "0.10em",
                        textTransform: "uppercase",
                        color: C.outerGreen,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rawRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      style={{
                        textAlign: "center",
                        padding: "48px 20px",
                        color: C.outerGreen,
                        fontSize: 13,
                      }}
                    >
                      {res === undefined
                        ? "Loading audit logs…"
                        : "No audit logs found."}
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      style={{
                        textAlign: "center",
                        padding: "48px 20px",
                        color: C.outerGreen,
                        fontSize: 13,
                      }}
                    >
                      No records match the current filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((log, i) => {
                    const lvl = LEVEL_CFG[log.level] || LEVEL_CFG.Info;
                    const typ = TYPE_CFG[log.type] || TYPE_CFG.Data;
                    const LvlIcon = lvl.icon;
                    const TypIcon = typ.icon;
                    const isBlocked = log.status === "Blocked";
                    const dev = parseDevice(log.device);

                    return (
                      <tr
                        key={log.id}
                        className="aud-row"
                        onClick={() => setDetail(log)}
                        style={{
                          borderBottom:
                            i < filtered.length - 1
                              ? `1px solid ${C.surface2}`
                              : "none",
                        }}
                      >
                        <td
                          style={{ padding: "12px 14px", whiteSpace: "nowrap" }}
                        >
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 1,
                            }}
                          >
                            <span
                              style={{
                                fontWeight: 600,
                                color: C.primaryDark,
                                fontSize: 11,
                              }}
                            >
                              {log.datePart}
                            </span>
                            <span
                              style={{
                                fontSize: 10,
                                color: C.outerGreen,
                                display: "flex",
                                alignItems: "center",
                                gap: 3,
                              }}
                            >
                              <Clock size={9} /> {log.timePart}
                            </span>
                          </div>
                        </td>

                        <td style={{ padding: "12px 14px" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <div
                              style={{
                                width: 26,
                                height: 26,
                                borderRadius: 7,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                background:
                                  log.actor === "System"
                                    ? C.surface2
                                    : log.actor === "Security"
                                      ? "#fef2f2"
                                      : "#ecfdf5",
                              }}
                            >
                              <User
                                size={12}
                                color={
                                  log.actor === "System"
                                    ? C.outerGreen
                                    : log.actor === "Security"
                                      ? C.red
                                      : C.primary
                                }
                              />
                            </div>
                            <span
                              style={{ fontWeight: 600, color: C.primaryDark }}
                            >
                              {log.actor}
                            </span>
                          </div>
                        </td>

                        <td style={{ padding: "12px 14px", maxWidth: 240 }}>
                          <span
                            style={{ color: C.primaryDark, lineHeight: 1.5 }}
                          >
                            {log.action}
                          </span>
                        </td>

                        <td style={{ padding: "12px 14px" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              padding: "3px 9px",
                              borderRadius: 6,
                              background: typ.bg,
                              color: typ.color,
                              fontSize: 11,
                              fontWeight: 600,
                            }}
                          >
                            <TypIcon size={10} /> {log.type}
                          </span>
                        </td>

                        <td style={{ padding: "12px 14px" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              padding: "4px 10px",
                              borderRadius: 100,
                              fontSize: 11,
                              fontWeight: 600,
                              background: lvl.bg,
                              color: lvl.color,
                              border: `1px solid ${lvl.border}`,
                            }}
                          >
                            <LvlIcon size={11} /> {log.level}
                          </span>
                        </td>

                        <td style={{ padding: "12px 14px" }}>
                          <span
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 5,
                              fontSize: 11,
                              color: C.outerGreen,
                              maxWidth: 160,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            <DeviceIcon type={dev.icon} size={10} /> {dev.label}
                          </span>
                        </td>

                        <td style={{ padding: "12px 14px" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              padding: "4px 10px",
                              borderRadius: 100,
                              fontSize: 11,
                              fontWeight: 600,
                              background: isBlocked ? "#fef2f2" : "#ecfdf5",
                              color: isBlocked ? C.red : C.primary,
                              border: `1px solid ${isBlocked ? "rgba(220,38,38,0.2)" : "rgba(22,163,74,0.2)"}`,
                            }}
                          >
                            {isBlocked ? (
                              <XCircle size={11} />
                            ) : (
                              <CheckCircle2 size={11} />
                            )}{" "}
                            {log.status}
                          </span>
                        </td>

                        <td style={{ padding: "12px 14px" }}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDetail(log);
                            }}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              padding: "5px 10px",
                              borderRadius: 7,
                              cursor: "pointer",
                              border: `1px solid ${C.border}`,
                              background: "#fff",
                              color: C.primaryDark,
                              fontSize: 11,
                              fontWeight: 600,
                              whiteSpace: "nowrap",
                            }}
                          >
                            <Eye size={11} color={C.outerGreen} /> View
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {}
          <div
            style={{
              padding: "12px 20px",
              borderTop: `1px solid ${C.surface2}`,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <ShieldCheck size={12} color={C.outerGreen} />
            <span style={{ fontSize: 11, color: C.outerGreen }}>
              Audit logs are <strong>immutable</strong> — records cannot be
              edited or deleted. Retained for 12 months.
            </span>
          </div>
        </div>
      </div>

      {}
      {toast && (
        <div
          style={{
            position: "fixed",
            bottom: 24,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 10000,
            background:
              toast.type === "success"
                ? C.primary
                : toast.type === "warning"
                  ? C.red
                  : C.primaryDark,
            color: "#fff",
            padding: "10px 20px",
            borderRadius: 12,
            fontSize: 13,
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            gap: 8,
            boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
            animation: "toastFadeUp 0.3s cubic-bezier(.16,1,.3,1)",
          }}
        >
          {toast.type === "success" && <CheckCircle2 size={16} />}
          {toast.type === "warning" && <AlertTriangle size={16} />}
          {toast.text}
        </div>
      )}

      <style>{`
        @keyframes toastFadeUp {
          from { opacity: 0; transform: translate(-50%, 20px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
        @keyframes fadeUp { from { opacity:0; transform:translateY(10px) } to { opacity:1; transform:none } }
        .aud-row:hover td { background:${C.surface} !important; cursor:pointer; }
      `}</style>
    </>
  );
}
