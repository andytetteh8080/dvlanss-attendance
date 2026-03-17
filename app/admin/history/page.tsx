"use client";

import { useMemo, useState, useEffect } from "react";
import {
  CalendarDays, Clock, UserCheck, UserX, AlertCircle,
  CheckCircle2, XCircle, Mail, Phone, Download, Shield,
  Wifi, Monitor, Smartphone, Tablet, TrendingUp, ChevronRight,
  Search, SlidersHorizontal, Flame, QrCode, Users, UserPlus,
} from "lucide-react";
import { C } from "../../../lib/tokens";
import { avatarColor } from "../../../lib/avatar";
import { downloadCsv } from "../../utils/export";
import { Dropdown } from "@/components/dropdown";

// ── Import DateRange from your own picker only — never from react-day-picker ──
import { DateRangePicker, type DateRange } from "@/components/datepicker";

import useSWR from "swr";

// ─── Types ────────────────────────────────────────────────────────────────────
type AttendanceStatus = "Present" | "Late" | "Absent";
type LogStatusValue   = AttendanceStatus | "all";

type AttendanceLog = {
  id: string; date: string; checkIn: string;
  status: AttendanceStatus; ipAddress: string; device: string;
};

type ApiStats = {
  totalDays: number; present: number; late: number; absent: number;
  attendanceRate: number; punctualityRate: number;
  avgCheckIn: string | null; avgCheckInMinutes: number | null;
  earliestCheckIn: string | null; latestCheckIn: string | null;
  monthlyBreakdown: { monthKey: string; month: string; count: number; total: number }[];
};

type PersonnelRecord = {
  id: string; staffId: string; name: string; departmentName: string;
  email: string; phone: string; gender: string; startDate: string; endDate: string;
  serviceMonths: number; avatar: string; qrToken: string;
  status: "Active" | "Completed" | "Suspended";
};

type EmployeeListItem = { staffId: string; name: string; departmentName: string; gender: string };
type ApiLogRow = { id?: string; date?: string; checkIn?: string; status?: string; ipAddress?: string; device?: string };

// ─── Dropdown options ─────────────────────────────────────────────────────────
const LOG_STATUS_OPTS: { value: LogStatusValue; label: string }[] = [
  { value: "all",     label: "All Statuses" },
  { value: "Present", label: "Present"      },
  { value: "Late",    label: "Late"         },
  { value: "Absent",  label: "Absent"       },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatDate(raw: string) {
  if (!raw) return "—";
  const d = new Date(raw.includes("T") ? raw : `${raw}T00:00:00`);
  if (isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

const cleanIp = (v?: string) => {
  const t = (v ?? "").trim();
  if (!t) return "—";
  const n = t.replace(/^::ffff:/i, "");
  return n.toLowerCase() === "unknown" ? "—" : n;
};

function parseDevice(ua: string) {
  if (!ua || ua === "unknown") return { browser: "Unknown", os: "Unknown", isMobile: false, isTablet: false };
  let os = "Unknown";
  if (/windows nt 10/i.test(ua)) os = "Windows 10";
  else if (/windows/i.test(ua)) os = "Windows";
  else if (/ipad/i.test(ua)) os = "iPadOS";
  else if (/iphone/i.test(ua)) os = "iOS";
  else if (/mac os x/i.test(ua)) os = "macOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/linux/i.test(ua)) os = "Linux";
  let browser = "Unknown";
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/firefox\//i.test(ua)) browser = "Firefox";
  else if (/chrome\//i.test(ua)) browser = "Chrome";
  else if (/safari\//i.test(ua)) browser = "Safari";
  const isMobile = /iphone|android(?!.*tablet)|mobile/i.test(ua);
  const isTablet = /ipad|tablet/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua));
  return { browser, os, isMobile, isTablet };
}

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed");
  return res.json();
};

function normalizeStatus(status?: string): AttendanceStatus {
  if (status === "Late") return "Late";
  if (status === "Absent") return "Absent";
  return "Present";
}

function DeviceCell({ ua }: { ua: string }) {
  const { browser, os, isMobile, isTablet } = parseDevice(ua);
  const Icon = isTablet ? Tablet : isMobile ? Smartphone : Monitor;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <Icon size={12} color={C.outerGreen} />
      <span style={{ fontSize: 11, color: C.primaryDark, fontWeight: 500 }}>{browser}</span>
      <span style={{ fontSize: 10, color: C.outerGreen }}>· {os}</span>
    </div>
  );
}

function computeMostCommonWindow(logs: AttendanceLog[]): string {
  if (!logs.length) return "—";
  const buckets: Record<string, number> = {};
  logs.forEach(log => {
    if (!log.checkIn) return;
    const match = log.checkIn.match(/^(\d{2}):/);
    if (!match) return;
    const hour = parseInt(match[1], 10);
    const bucket = `${String(hour).padStart(2,"0")}:00–${String(hour+1).padStart(2,"0")}:00`;
    buckets[bucket] = (buckets[bucket] || 0) + 1;
  });
  if (!Object.keys(buckets).length) return "—";
  let max = 0, common = "—";
  for (const [w, c] of Object.entries(buckets)) { if (c > max) { max = c; common = w; } }
  return common;
}

function computeStreaks(logs: AttendanceLog[]): { current: number; longest: number } {
  if (!logs.length) return { current: 0, longest: 0 };
  const sorted = [...logs].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  let longest = 0, temp = 0, current = 0;
  sorted.forEach(log => {
    if (log.status === "Present" || log.status === "Late") {
      temp++; if (temp > longest) longest = temp; current = temp;
    } else { temp = 0; current = 0; }
  });
  return { current, longest };
}

// ─── Style tokens ─────────────────────────────────────────────────────────────
const labelStyle: React.CSSProperties = {
  fontSize: 10, fontWeight: 700, letterSpacing: "0.08em",
  textTransform: "uppercase", color: C.outerGreen, marginBottom: 4, display: "block",
};
const cardStyle: React.CSSProperties = {
  background: "#fff", borderRadius: 16, border: `1px solid ${C.border}`, overflow: "hidden",
  boxShadow: "0 1px 2px rgba(15,23,42,0.04), 0 8px 24px rgba(15,23,42,0.06)",
};
const sectionHeadStyle: React.CSSProperties = {
  padding: "14px 20px", borderBottom: `1px solid ${C.surface2}`,
  display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
};
const inputStyle: React.CSSProperties = {
  padding: "8px 12px", borderRadius: 9, border: `1px solid ${C.border}`,
  background: "#fff", fontSize: 12, color: C.primaryDark, fontFamily: "inherit", outline: "none",
};

const statusConfig = (s: AttendanceStatus) => ({
  Present: { bg: "#E8F5E9", color: C.primary,  border: "#A5D6A7", icon: CheckCircle2, label: "Present" },
  Late:    { bg: "#FFFDE7", color: "#7A5C00",  border: "#facc15", icon: AlertCircle,  label: "Late"    },
  Absent:  { bg: "#FFEBEE", color: C.red,      border: "#EF9A9A", icon: XCircle,      label: "Absent"  },
}[s]);

const serviceStatusConfig = (s: PersonnelRecord["status"]) => ({
  Active:    { bg: "#ecfdf5", color: C.primary,    border: "#bbf7d0" },
  Completed: { bg: C.surface2, color: C.outerGreen, border: C.border  },
  Suspended: { bg: "#fef2f2", color: C.red,         border: "#fecaca" },
}[s]);

// ─── Sub-components ───────────────────────────────────────────────────────────
function StatCard({ label, value, sub, icon: Icon, accent = false, highlight = false }: {
  label: string; value: string | number; sub: string;
  icon: React.ElementType; accent?: boolean; highlight?: boolean;
}) {
  const border    = highlight ? "rgba(220,38,38,0.2)" : accent ? "rgba(22,163,74,0.2)" : C.surface2;
  const iconBg    = highlight ? "#fef2f2" : accent ? "rgba(22,163,74,0.12)" : C.surface2;
  const iconColor = highlight ? C.red : accent ? C.primary : C.primaryDark;
  return (
    <div style={{ background: "#fff", borderRadius: 14, padding: "18px 20px", border: `1px solid ${border}`, display: "flex", flexDirection: "column", gap: 14, boxShadow: "0 1px 2px rgba(15,23,42,0.04)" }}>
      <div style={{ width: 36, height: 36, borderRadius: 10, background: iconBg, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Icon size={17} color={iconColor} strokeWidth={2} />
      </div>
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" as const, color: C.outerGreen, marginBottom: 4 }}>{label}</div>
        <div style={{ fontSize: 26, fontWeight: 700, color: C.primaryDark, lineHeight: 1, marginBottom: 3 }}>{value}</div>
        <div style={{ fontSize: 11, color: C.outerGreen }}>{sub}</div>
      </div>
    </div>
  );
}

function BarRow({ label, value, pct, color }: { label: string; value: string; pct: number; color: string }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
        <span style={{ fontSize: 12, color: C.primaryDark }}>{label}</span>
        <span style={{ fontSize: 12, fontWeight: 600, color }}>{value}</span>
      </div>
      <div style={{ height: 6, background: C.surface2, borderRadius: 100, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${Math.min(pct, 100)}%`, background: color, borderRadius: 100, transition: "width 0.6s cubic-bezier(.16,1,.3,1)" }} />
      </div>
    </div>
  );
}

function MonthBar({ month, count, max }: { month: string; count: number; max: number }) {
  const pct   = max > 0 ? (count / max) * 100 : 0;
  const color = pct >= 80 ? C.primary : pct >= 50 ? "#eab308" : C.red;
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      <span style={{ fontSize: 10, color: C.outerGreen, fontWeight: 500 }}>{count}</span>
      <div style={{ width: 26, height: 80, background: C.surface2, borderRadius: 8, display: "flex", alignItems: "flex-end", padding: 3 }}>
        <div style={{ width: "100%", borderRadius: 6, background: color, height: `${pct}%`, transition: "height 0.6s cubic-bezier(.16,1,.3,1)" }} />
      </div>
      <span style={{ fontSize: 10, fontWeight: 600, color: C.primaryDark }}>{month}</span>
    </div>
  );
}

function StreakRow({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 13px", background: C.surface2, borderRadius: 9 }}>
      <span style={{ fontSize: 12, color: C.primaryDark }}>{label}</span>
      <span style={{ fontSize: 13, fontWeight: 600, color: accent ? C.primary : C.primaryDark }}>{value}</span>
    </div>
  );
}

// ─── Employee Search Panel ────────────────────────────────────────────────────
function EmployeeSearchPanel({ onSelect }: { onSelect: (staffId: string) => void }) {
  const [q, setQ] = useState("");
  const [genderFilter, setGenderFilter] = useState("all");
  const [employees, setEmployees] = useState<EmployeeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true); setError(false);
        const res = await fetch("/api/employees?fields=basic", { cache: "no-store" });
        if (!res.ok) {
          if (res.status === 404 || res.status === 204) {
            if (active) setEmployees([]);
            return;
          }
          throw new Error("failed");
        }
        const data = await res.json();
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.employees)
            ? data.employees
            : data?.error === "No employees"
              ? []
              : [];
        if (active) setEmployees(list);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const results = useMemo(() => {
    const q2 = q.trim().toLowerCase();
    const filteredByGender = genderFilter === "all" ? employees : employees.filter(e => e.gender === genderFilter);
    if (!q2) return filteredByGender;
    return filteredByGender.filter(e =>
      e.name.toLowerCase().includes(q2) ||
      e.staffId.toLowerCase().includes(q2) ||
      (e.departmentName && e.departmentName.toLowerCase().includes(q2))
    );
  }, [q, employees, genderFilter]);

  // ── Empty state — no employees registered yet ──────────────────────────────
  if (!loading && employees.length === 0) {
    return (
      <div style={{ background: "#fff", borderRadius: 16, border: `1px solid ${C.border}`, overflow: "hidden", boxShadow: "0 1px 2px rgba(15,23,42,0.04), 0 8px 24px rgba(15,23,42,0.06)" }}>
        <div style={{ padding: "16px 20px", borderBottom: `1px solid ${C.surface2}`, display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: C.surface2, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Users size={14} color={C.primary} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14, color: C.primaryDark }}>Select Employee</div>
            <div style={{ fontSize: 11, color: C.outerGreen, marginTop: 1 }}>Search by name, ID, or department</div>
          </div>
        </div>
        <div style={{ padding: "48px 20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, textAlign: "center" }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: C.surface2, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <UserPlus size={24} color={C.outerGreen} />
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: C.primaryDark, marginBottom: 6 }}>No employees registered yet</div>
            <div style={{ fontSize: 12, color: C.outerGreen, lineHeight: 1.6, maxWidth: 320 }}>
              Once employees are added to the system, you can search for them here to view their full attendance history.
            </div>
          </div>
          <a
            href="/admin/employees"
            style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "9px 18px", borderRadius: 9, background: C.primary, color: "#fff", fontSize: 12, fontWeight: 700, textDecoration: "none", fontFamily: "inherit" }}
          >
            <UserPlus size={13} /> Add first employee
          </a>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: "#fff", borderRadius: 16, border: `1px solid ${C.border}`, overflow: "hidden", boxShadow: "0 1px 2px rgba(15,23,42,0.04), 0 8px 24px rgba(15,23,42,0.06)" }}>
      <div style={{ padding: "16px 20px", borderBottom: `1px solid ${C.surface2}`, display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 32, height: 32, borderRadius: 8, background: C.surface2, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Users size={14} color={C.primary} />
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, color: C.primaryDark }}>Select Employee</div>
          <div style={{ fontSize: 11, color: C.outerGreen, marginTop: 1 }}>Search by name, ID, or department</div>
        </div>
      </div>

      <div style={{ padding: "14px 20px", borderBottom: `1px solid ${C.surface2}` }}>
        <div style={{ position: "relative" }}>
          <Search size={13} color={C.outerGreen} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
          <input
            autoFocus value={q} onChange={e => setQ(e.target.value)}
            placeholder="Search employees…"
            style={{ ...inputStyle, paddingLeft: 32, width: "100%", boxSizing: "border-box" }}
          />
        </div>

        <div style={{ marginTop: 10 }}>
          <Dropdown<string>
            value={genderFilter}
            options={[{ value: "all", label: "All Genders" }, { value: "male", label: "Male" }, { value: "female", label: "Female" }]}
            onChange={setGenderFilter}
            size="sm"
            fullWidth
          />
        </div>
      </div>

      <div style={{ maxHeight: 340, overflowY: "auto" }}>
        {loading ? (
          <div style={{ padding: "32px 20px", textAlign: "center", color: C.outerGreen, fontSize: 13 }}>Loading employees…</div>
        ) : error ? (
          <div style={{ padding: "32px 20px", textAlign: "center", color: C.red, fontSize: 13 }}>Failed to load employees.</div>
        ) : results.length === 0 ? (
          <div style={{ padding: "32px 20px", textAlign: "center", color: C.outerGreen, fontSize: 13 }}>No employees match your search.</div>
        ) : results.map(emp => (
          <button
            key={emp.staffId} type="button"
            onClick={() => onSelect(emp.staffId)}
            onMouseEnter={e => (e.currentTarget.style.background = C.surface)}
            onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
            style={{ width: "100%", border: "none", background: "transparent", padding: "12px 20px", display: "flex", alignItems: "center", gap: 12, cursor: "pointer", borderBottom: `1px solid ${C.surface2}`, textAlign: "left", fontFamily: "inherit", transition: "background 0.1s" }}
          >
            <div style={{ width: 36, height: 36, borderRadius: 10, flexShrink: 0, background: avatarColor(emp.staffId), color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700 }}>
              {getInitials(emp.name)}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: C.primaryDark }}>{emp.name}</div>
              <div style={{ fontSize: 11, color: C.outerGreen, marginTop: 2 }}>{emp.staffId} · {emp.departmentName}</div>
            </div>
            <ChevronRight size={14} color={C.outerGreen} />
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function PersonnelHistoryPage({ staffId: initialStaffId }: { staffId?: string }) {
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(initialStaffId ?? null);
  const [logDateRange, setLogDateRange] = useState<DateRange | undefined>(undefined);
  const [logStatus, setLogStatus]       = useState<LogStatusValue>("all");
  const [showAllLogs, setShowAllLogs]   = useState(false);

  const { data: historyData, error: historyError, isLoading: historyLoading } = useSWR(
    selectedStaffId ? `/api/history?staffId=${selectedStaffId}` : null,
    fetcher
  );

  const employee: PersonnelRecord | null = historyData?.employee ?? null;
  const logsList: AttendanceLog[] = useMemo(() => (
    (Array.isArray(historyData?.logs) ? (historyData.logs as ApiLogRow[]) : []).map(row => ({
      id:        row.id        ?? "",
      date:      row.date      ?? "",
      checkIn:   row.checkIn   ?? "",
      status:    normalizeStatus(row.status),
      ipAddress: row.ipAddress ?? "",
      device:    row.device    ?? "",
    }))
  ), [historyData]);

  const apiStats: ApiStats | null = historyData?.stats ?? null;
  const fetchError = Boolean(historyError) || Boolean(historyData?.error);

  const streaks           = useMemo(() => computeStreaks(logsList), [logsList]);
  const mostCommonWindow  = useMemo(() => computeMostCommonWindow(logsList), [logsList]);

  const filteredLogs = useMemo(() => logsList.filter(log => {
    const matchStatus = logStatus === "all" || log.status === logStatus;
    let matchDate = true;
    if (logDateRange?.from) {
      // from our own DateRange type — .from is always a Date
      const sel = logDateRange.from.toISOString().slice(0, 10);
      const logD = new Date(log.date).toISOString().slice(0, 10);
      matchDate = sel === logD;
    }
    return matchStatus && matchDate;
  }), [logsList, logStatus, logDateRange]);

  const visibleLogs   = showAllLogs ? filteredLogs : filteredLogs.slice(0, 8);
  const maxMonthCount = useMemo(() => Math.max(...(apiStats?.monthlyBreakdown ?? []).map(m => m.count), 1), [apiStats]);

  const exportRows = logsList.map(log => ({
    Date: log.date, CheckIn: log.checkIn || "—",
    Status: log.status, IP: cleanIp(log.ipAddress), Device: log.device,
  }));

  const resetToSearch = () => {
    setSelectedStaffId(null);
    setLogDateRange(undefined);
    setLogStatus("all");
    setShowAllLogs(false);
  };

  // ── No employee selected ───────────────────────────────────────────────────
  if (!selectedStaffId) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 6 }}>
            <div style={{ width: 34, height: 34, borderRadius: 9, background: C.surface2, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Users size={16} color={C.primary} />
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: C.primaryDark, margin: 0, letterSpacing: "-0.03em" }}>Personnel History</h1>
          </div>
          <p style={{ fontSize: 12, color: C.outerGreen, margin: 0 }}>Search for an employee to view their full attendance history and profile.</p>
        </div>
        <EmployeeSearchPanel onSelect={setSelectedStaffId} />
      </div>
    );
  }

  // ── Loading ────────────────────────────────────────────────────────────────
  if (historyLoading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 260, color: C.outerGreen, fontSize: 13 }}>
        Loading personnel details…
      </div>
    );
  }

  // ── Error / not found ──────────────────────────────────────────────────────
  if (fetchError || !employee) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: 260, gap: 12 }}>
        <XCircle size={32} color={C.red} />
        <span style={{ fontSize: 14, color: C.primaryDark, fontWeight: 600 }}>
          {fetchError ? "Failed to load personnel data." : "Personnel not found."}
        </span>
        <button type="button" onClick={resetToSearch} style={{ padding: "8px 18px", borderRadius: 9, border: `1px solid ${C.border}`, background: "#fff", color: C.primaryDark, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
          Back to search
        </button>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  const svcStatus = serviceStatusConfig(employee.status ?? "Active");
  const initials  = getInitials(employee.name);
  const stats     = apiStats;

  return (
    <>
      <style>{`
        .ph-row { transition: background 0.12s; }
        .ph-row:hover td { background: ${C.surface} !important; }
        .search-input-header:focus { border-color: ${C.primary} !important; box-shadow: 0 0 0 3px rgba(22,163,74,0.12); }
      `}</style>

      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>

        {/* ── Page Header ── */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 52, height: 52, borderRadius: 14, flexShrink: 0, background: avatarColor(employee.staffId), color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, fontWeight: 700 }}>
              {initials}
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 4 }}>
                <h1 style={{ fontSize: 22, fontWeight: 800, color: C.primaryDark, margin: 0, letterSpacing: "-0.03em" }}>{employee.name}</h1>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: 100, fontSize: 11, fontWeight: 600, background: svcStatus.bg, color: svcStatus.color, border: `1px solid ${svcStatus.border}` }}>
                  <span style={{ width: 5, height: 5, borderRadius: "50%", background: "currentColor" }} />
                  {employee.status ?? "Active"}
                </span>
              </div>
              <p style={{ fontSize: 12, color: C.outerGreen, margin: 0 }}>{employee.staffId} · {employee.departmentName}</p>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap" }}>
            <div style={{ position: "relative" }}>
              <Search size={14} color={C.outerGreen} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
              <input
                className="search-input-header" readOnly onClick={resetToSearch}
                defaultValue={employee.name} placeholder="Search employees…"
                style={{ ...inputStyle, paddingLeft: 36, paddingTop: 10, paddingBottom: 10, width: 240, fontSize: 13, cursor: "pointer", boxShadow: "0 1px 2px rgba(15,23,42,0.04)", transition: "border-color 0.15s, box-shadow 0.15s" }}
              />
            </div>
            <button type="button" onClick={() => downloadCsv(exportRows, `${employee.staffId}-history.csv`)}
              style={{ display: "flex", alignItems: "center", gap: 7, padding: "10px 16px", borderRadius: 9, cursor: "pointer", border: `1px solid ${C.border}`, background: "#fff", color: C.primaryDark, fontSize: 13, fontWeight: 600, fontFamily: "inherit", boxShadow: "0 1px 2px rgba(15,23,42,0.04)" }}>
              <Download size={14} /> Export
            </button>
            <button type="button"
              style={{ display: "flex", alignItems: "center", gap: 7, padding: "10px 16px", borderRadius: 9, border: "none", background: C.primary, color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
              <QrCode size={14} /> View QR
            </button>
          </div>
        </div>

        {/* ── Stat Cards ── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          <StatCard label="Total days"    value={stats?.totalDays ?? 0}  sub={`Since ${formatDate(employee.startDate)}`}       icon={CalendarDays} />
          <StatCard label="Present"       value={stats?.present ?? 0}    sub={`${stats?.attendanceRate ?? 0}% attendance rate`} icon={UserCheck} accent />
          <StatCard label="Late arrivals" value={stats?.late ?? 0}       sub="After 09:00 AM cutoff"                            icon={Clock} />
          <StatCard label="Absent"        value={stats?.absent ?? 0}     sub="No scan recorded"                                 icon={UserX} highlight />
        </div>

        {/* ── Attendance Rate Banner ── */}
        <div style={{ background: "#fff", borderRadius: 14, padding: "15px 20px", border: `1px solid ${C.surface2}`, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 13 }}>
            <div style={{ width: 40, height: 40, borderRadius: 11, background: "rgba(22,163,74,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <TrendingUp size={18} color={C.primary} />
            </div>
            <div>
              <div style={{ color: C.outerGreen, fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" as const }}>Attendance Rate</div>
              <div style={{ color: C.primaryDark, fontSize: 17, fontWeight: 700, letterSpacing: "-0.02em" }}>
                {stats?.attendanceRate ?? 0}% — {(stats?.present ?? 0) + (stats?.late ?? 0)} of {stats?.totalDays ?? 0} days checked in
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 7 }}>
            {[
              { label: "On time", val: `${stats?.punctualityRate ?? 0}%`, color: C.primary  },
              { label: "Late",    val: `${stats?.late ?? 0} days`,        color: "#b45309"  },
              { label: "Absent",  val: `${stats?.absent ?? 0} days`,      color: C.red      },
            ].map(({ label, val, color }) => (
              <div key={label} style={{ padding: "7px 14px", borderRadius: 9, background: C.surface2, border: `1px solid ${C.border}`, textAlign: "center" }}>
                <div style={{ fontSize: 13, fontWeight: 700, color }}>{val}</div>
                <div style={{ fontSize: 10, color: C.outerGreen, marginTop: 1 }}>{label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Charts Row ── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
          <div style={cardStyle}>
            <div style={sectionHeadStyle}>
              <div>
                <h2 style={{ fontSize: 14, fontWeight: 700, color: C.primaryDark, margin: 0 }}>Monthly attendance</h2>
                <p style={{ fontSize: 11, color: C.outerGreen, margin: "3px 0 0" }}>Days present per month</p>
              </div>
            </div>
            <div style={{ padding: "18px 20px" }}>
              {(stats?.monthlyBreakdown ?? []).length === 0 ? (
                <div style={{ textAlign: "center", color: C.outerGreen, fontSize: 12, padding: "32px 0" }}>No monthly data yet.</div>
              ) : (
                <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-around", background: C.surface, borderRadius: 12, padding: "18px 14px", gap: 6 }}>
                  {(stats?.monthlyBreakdown ?? []).map(m => (
                    <MonthBar key={m.monthKey} month={m.month} count={m.count} max={maxMonthCount} />
                  ))}
                </div>
              )}
            </div>
          </div>
          <div style={cardStyle}>
            <div style={sectionHeadStyle}>
              <h2 style={{ fontSize: 14, fontWeight: 700, color: C.primaryDark, margin: 0 }}>Performance</h2>
            </div>
            <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
              <BarRow label="Punctuality rate" value={`${stats?.punctualityRate ?? 0}%`} pct={stats?.punctualityRate ?? 0} color={C.primary} />
              <BarRow label="Attendance rate"  value={`${stats?.attendanceRate  ?? 0}%`} pct={stats?.attendanceRate  ?? 0} color={C.primary} />
              <BarRow label="Avg check-in"     value={stats?.avgCheckIn ?? "—"}           pct={stats?.avgCheckInMinutes ? Math.max(0, 100 - ((stats.avgCheckInMinutes - 420) / 180) * 100) : 0} color={C.outerGreen} />
              <BarRow label="Late rate"        value={`${stats && stats.totalDays > 0 ? Math.round((stats.late   / stats.totalDays) * 100) : 0}%`} pct={stats && stats.totalDays > 0 ? (stats.late   / stats.totalDays) * 100 : 0} color="#eab308" />
              <BarRow label="Absence rate"     value={`${stats && stats.totalDays > 0 ? Math.round((stats.absent / stats.totalDays) * 100) : 0}%`} pct={stats && stats.totalDays > 0 ? (stats.absent / stats.totalDays) * 100 : 0} color={C.red}    />
            </div>
          </div>
        </div>

        {/* ── Personnel Profile + Streak Row ── */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14 }}>
          <div style={cardStyle}>
            <div style={sectionHeadStyle}>
              <h2 style={{ fontSize: 14, fontWeight: 700, color: C.primaryDark, margin: 0 }}>Personnel profile</h2>
            </div>
            <div style={{ padding: "16px 20px", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
              {[
                { label: "Full name",      value: employee.name },
                { label: "NSS ID",         value: employee.staffId },
                { label: "Department",     value: employee.departmentName ?? "—" },
                { label: "Gender",         value: employee.gender ?? "—" },
                { label: "Email",          value: employee.email ?? "—",          icon: <Mail  size={11} color={C.outerGreen} /> },
                { label: "Phone",          value: employee.phone ?? "—",          icon: <Phone size={11} color={C.outerGreen} /> },
                { label: "Start date",     value: formatDate(employee.startDate), icon: <CalendarDays size={11} color={C.outerGreen} /> },
                { label: "End date",       value: formatDate(employee.endDate),   icon: <CalendarDays size={11} color={C.outerGreen} /> },
                { label: "Service period", value: `${employee.serviceMonths ?? 0} months` },
                { label: "Status",         value: employee.status ?? "Active", isStatus: true },
              ].map(field => (
                <div key={field.label}>
                  <span style={labelStyle}>{field.label}</span>
                  {field.isStatus ? (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: 100, fontSize: 11, fontWeight: 600, background: svcStatus.bg, color: svcStatus.color, border: `1px solid ${svcStatus.border}` }}>
                      <span style={{ width: 5, height: 5, borderRadius: "50%", background: "currentColor" }} />
                      {field.value}
                    </span>
                  ) : (
                    <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 500, color: C.primaryDark }}>
                      {field.icon}{field.value}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div style={cardStyle}>
            <div style={sectionHeadStyle}>
              <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <Flame size={14} color={C.primary} />
                <h2 style={{ fontSize: 14, fontWeight: 700, color: C.primaryDark, margin: 0 }}>Streak & patterns</h2>
              </div>
            </div>
            <div style={{ padding: "14px 20px", display: "flex", flexDirection: "column", gap: 8 }}>
              <StreakRow label="Current streak"     value={`${streaks.current} days`} accent />
              <StreakRow label="Longest streak"     value={`${streaks.longest} days`} accent />
              <StreakRow label="Most common window" value={mostCommonWindow} />
              <StreakRow label="Earliest ever"      value={stats?.earliestCheckIn ?? "—"} />
              <StreakRow label="Latest ever"        value={stats?.latestCheckIn   ?? "—"} />
            </div>
          </div>
        </div>

        {/* ── Attendance Log Table ── */}
        <div style={cardStyle}>
          <div style={sectionHeadStyle}>
            <div>
              <h2 style={{ fontSize: 14, fontWeight: 700, color: C.primaryDark, margin: 0 }}>Attendance log</h2>
              <p style={{ fontSize: 11, color: C.outerGreen, margin: "3px 0 0" }}>Full scan history for this personnel</p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div style={{ width: 170 }}>
                <DateRangePicker
                  value={logDateRange ?? null}
                  onChange={setLogDateRange}
                  mode="single"
                  placeholder="Filter by date…"
                  size="sm"
                  align="left"
                />
              </div>
              <Dropdown
                value={logStatus}
                options={LOG_STATUS_OPTS}
                onChange={v => setLogStatus(v as LogStatusValue)}
                icon={<SlidersHorizontal size={13} />}
                size="sm"
                align="right"
              />
              <span style={{ fontSize: 11, color: C.outerGreen }}>
                {filteredLogs.length} record{filteredLogs.length !== 1 ? "s" : ""}
              </span>
            </div>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ background: C.surface, borderBottom: `1px solid ${C.border}` }}>
                  {["Date","Check-In","Status","IP Address","Device"].map(h => (
                    <th key={h} style={{ padding: "10px 16px", textAlign: "left", fontSize: 10, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase" as const, color: C.outerGreen, whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleLogs.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: "center", padding: "40px 20px", color: C.outerGreen, fontSize: 13 }}>No records match the current filters.</td></tr>
                ) : visibleLogs.map((log, i) => {
                  const s = statusConfig(log.status);
                  const StatusIcon = s.icon;
                  return (
                    <tr key={log.id} className="ph-row" style={{ borderBottom: i < visibleLogs.length - 1 ? `1px solid ${C.surface2}` : "none" }}>
                      <td style={{ padding: "12px 16px", color: C.primaryDark, fontWeight: 500 }}>{formatDate(log.date)}</td>
                      <td style={{ padding: "12px 16px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                          <Clock size={12} color={C.outerGreen} />
                          <span style={{ color: C.primaryDark, fontWeight: 500 }}>{log.checkIn || "—"}</span>
                        </div>
                      </td>
                      <td style={{ padding: "12px 16px" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 100, fontSize: 11, fontWeight: 600, background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
                          <StatusIcon size={11} strokeWidth={2.5} />{s.label}
                        </span>
                      </td>
                      <td style={{ padding: "12px 16px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                          <Wifi size={11} color={C.outerGreen} />
                          <span style={{ fontFamily: "monospace", fontSize: 11, color: C.outerGreen }}>{cleanIp(log.ipAddress)}</span>
                        </div>
                      </td>
                      <td style={{ padding: "12px 16px" }}><DeviceCell ua={log.device} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filteredLogs.length > 8 && (
            <div style={{ padding: "12px 20px", borderTop: `1px solid ${C.surface2}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 11, color: C.outerGreen }}>Showing {visibleLogs.length} of {filteredLogs.length} records</span>
              <button type="button" onClick={() => setShowAllLogs(!showAllLogs)} style={{ display: "flex", alignItems: "center", gap: 4, background: "none", border: "none", color: C.primary, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
                {showAllLogs ? "Show less" : "Show all"} <ChevronRight size={13} />
              </button>
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div style={{ padding: "12px 18px", borderRadius: 12, background: "#fff", border: `1px solid ${C.surface2}`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, boxShadow: "0 1px 2px rgba(15,23,42,0.04)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Shield size={12} color={C.outerGreen} />
            <span style={{ fontSize: 11, color: C.outerGreen }}>All scan data is tokenized — no raw personal data is stored in QR payloads.</span>
          </div>
          <span style={{ fontSize: 11, color: C.outerGreen, whiteSpace: "nowrap" }}>
            Last scan: {logsList[0] ? `${formatDate(logsList[0].date)} at ${logsList[0].checkIn}` : "—"}
          </span>
        </div>

      </div>
    </>
  );
}
