"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Users, UserCheck, UserX, Clock, Shield, Wifi,
  KeyRound, TrendingUp, ChevronRight, RefreshCw,
  Download, Search, Filter, ArrowUpRight, QrCode, Building2,
} from "lucide-react";
import useSWR from "swr";
import { downloadCsv } from "../utils/export";
import { DVLA_DEPARTMENT } from "../../lib/dvlaDepartment";
import { C } from "../../lib/tokens";
import { Dropdown } from "@/components/dropdown"; // 👈 adjust path as needed



const fetcher = (url: string) => fetch(url).then(res => res.json());

// ─── Types ────────────────────────────────────────────────────────────────────

type AttendanceStatus = "Present" | "Late" | "Absent";

type AttendanceRow = {
  staffId: string;
  name: string;
  department: string;
  checkIn: string;
  status: AttendanceStatus;
  avatar: string;
  ipAddress: string;
};

type WeeklyPoint = {
  date: string;
  attended: number;
  total: number;
  percentage: number;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_STYLE: Record<AttendanceStatus, { bg: string; color: string; border: string; dot: string }> = {
  Present: { bg: "#E8F5E9", color: C.primary,  border: "#A5D6A7", dot: C.primary  },
  Late:    { bg: "#FFFDE7", color: "#7A5C00",  border: C.golden,  dot: C.golden   },
  Absent:  { bg: "#FFEBEE", color: C.red,      border: "#EF9A9A", dot: C.red      },
};

const AVATAR_COLORS = [C.primary, C.outerGreen, C.primaryDark, "#145B2A"] as const;
function avatarColor(index: number): string {
  return AVATAR_COLORS[index % AVATAR_COLORS.length];
}

function buildWeekDays(): string[] {
  const today = new Date();
  const dayOfWeek = today.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(today);
  monday.setDate(today.getDate() + mondayOffset);
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

function shortWeekday(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", { weekday: "short" });
}

const cleanIp = (value: string | undefined) => {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return "—";
  const normalized = trimmed.replace(/^::ffff:/i, "");
  if (normalized.toLowerCase() === "unknown") return "—";
  return normalized;
};

// ─── Static options ───────────────────────────────────────────────────────────

// ✅ Built once at module level — no re-creation on every render
const DEPT_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "All Departments" },
  ...DVLA_DEPARTMENT.map((d: string) => ({ value: d, label: d })),
];

// ─── Sub-components ───────────────────────────────────────────────────────────

type StatCardProps = {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ElementType;
  accent?: boolean;
  highlight?: boolean;
};

function StatCard({ label, value, sub, icon: Icon, accent = false, highlight = false }: StatCardProps) {
  const border     = highlight ? "rgba(239,68,68,0.2)"   : accent ? "rgba(22,163,74,0.2)" : C.surface2;
  const iconBg     = highlight ? "#fef2f2"               : accent ? "rgba(22,163,74,0.12)" : C.surface2;
  const iconColor  = highlight ? C.red                   : accent ? C.primary : C.primaryDark;

  return (
    <div style={{
      background: "#fff", borderRadius: 14, padding: "18px 20px",
      border: `1px solid ${border}`,
      display: "flex", flexDirection: "column", gap: 14,
      minHeight: 138,
      boxShadow: "0 1px 2px rgba(15,23,42,0.06)",
    }}>
      <div style={{
        width: 38, height: 38, borderRadius: 10, background: iconBg,
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        <Icon size={18} color={iconColor} strokeWidth={2} />
      </div>
      <div>
        <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: C.outerGreen, marginBottom: 4 }}>
          {label}
        </div>
        <div style={{ fontSize: 28, fontWeight: 700, color: C.primaryDark, lineHeight: 1, marginBottom: 4 }}>
          {value}
        </div>
        <div style={{ fontSize: 11, color: C.outerGreen }}>{sub}</div>
      </div>
    </div>
  );
}

type WeeklyBarProps = { day: string; count: number; max: number; isFuture: boolean };

function WeeklyBar({ day, count, max, isFuture }: WeeklyBarProps) {
  const pct = max > 0 ? (count / max) * 100 : 0;
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
      <span style={{ fontSize: 11, color: C.outerGreen, fontWeight: 500 }}>
        {isFuture ? "—" : count}
      </span>
      <div style={{
        width: 28, height: 120, borderRadius: 10, background: C.surface2,
        display: "flex", alignItems: "flex-end", padding: 3,
      }}>
        <div style={{
          width: "100%", borderRadius: 8,
          background: isFuture ? C.surface2 : C.primary,
          height: `${isFuture ? 0 : pct}%`,
          transition: "height 0.6s cubic-bezier(.16,1,.3,1)",
        }} />
      </div>
      <span style={{ fontSize: 11, fontWeight: 600, color: C.primaryDark }}>{day}</span>
    </div>
  );
}

type SecurityRowProps = {
  icon: React.ElementType;
  title: string;
  desc: string;
  badge: string;
  badgeColor: string;
};

function SecurityRow({ icon: Icon, title, desc, badge, badgeColor }: SecurityRowProps) {
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "space-between",
      gap: 12, padding: "12px 14px", borderRadius: 12,
      background: "#fff", border: `1px solid ${C.surface2}`,
    }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <div style={{
          width: 32, height: 32, borderRadius: 8,
          background: C.surface, border: `1px solid ${C.surface2}`,
          display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
        }}>
          <Icon size={15} color={badgeColor} strokeWidth={2} />
        </div>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: C.primaryDark }}>{title}</div>
          <div style={{ fontSize: 11, color: C.outerGreen, marginTop: 2 }}>{desc}</div>
        </div>
      </div>
      <span style={{
        fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase",
        padding: "3px 10px", borderRadius: 100,
        background: `${badgeColor}1a`, color: badgeColor, whiteSpace: "nowrap",
        border: `1px solid ${badgeColor}33`,
      }}>
        {badge}
      </span>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

type StatusFilter = AttendanceStatus | "All";

export default function AdminDashboardPage() {
  const [search, setSearch]             = useState("");
  const [filterStatus, setFilterStatus] = useState<StatusFilter>("All");
  const [deptFilter, setDeptFilter]     = useState("all");

  const { data: summary,     mutate: refetchSummary } = useSWR('/api/attendance/summary', fetcher);
  const { data: dailyRows,   mutate: refetchDaily   } = useSWR<AttendanceRow[]>('/api/attendance/daily', fetcher);
  const { data: weeklyTrend, mutate: refetchTrend   } = useSWR<WeeklyPoint[]>('/api/attendance/trend', fetcher);

  const totalEmployees = summary?.totalEmployees ?? 0;
  const present        = summary?.present        ?? 0;
  const late           = summary?.late           ?? 0;
  const absent         = summary?.absent         ?? 0;
  const attendancePct  = summary?.attendanceRate  ?? 0;
  const todayRows      = useMemo(() => (Array.isArray(dailyRows) ? dailyRows : []), [dailyRows]);

  const handleRefresh = async () => {
    await Promise.all([refetchSummary(), refetchDaily(), refetchTrend()]);
  };

  const weekDays  = useMemo(() => buildWeekDays(), []);
  const todayISO  = new Date().toISOString().slice(0, 10);

  const weeklyBars = useMemo(() => {
    const trendMap = new Map<string, number>(
      (Array.isArray(weeklyTrend) ? weeklyTrend : []).map((p) => [p.date, p.attended])
    );
    return weekDays.map((date) => ({
      day: shortWeekday(date),
      count: trendMap.get(date) ?? 0,
      isFuture: date > todayISO,
    }));
  }, [weekDays, weeklyTrend, todayISO]);

  const maxWeekly = Math.max(...weeklyBars.map((b) => b.count), 1);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return todayRows.filter((r) => {
      const matchSearch =
        r.name.toLowerCase().includes(q) ||
        r.staffId.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q);
      const matchStatus = filterStatus === "All" || r.status === filterStatus;
      const matchDept   = deptFilter === "all" || r.department.toLowerCase() === deptFilter.toLowerCase();
      return matchSearch && matchStatus && matchDept;
    });
  }, [todayRows, search, filterStatus, deptFilter]);

  const exportRows = filtered.map((r) => ({
    EmployeeId: r.staffId, Name: r.name, Department: r.department,
    CheckIn: r.checkIn, Status: r.status,
  }));

  const todayLabel = new Date().toLocaleDateString("en-GB", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <style>{`
          .dash-header { display:flex; align-items:flex-start; justify-content:space-between; flex-wrap:wrap; gap:16px; }
          .dash-stats  { display:grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap:12px; }
          .dash-panels { display:grid; grid-template-columns: 3fr 2fr; gap:12px; }
          .dash-toolbar { display:flex; gap:10px; flex-wrap:wrap; }
          .dash-search { width: 180px; }
          @media (max-width: 1100px) {
            .dash-stats  { grid-template-columns: repeat(2, minmax(0, 1fr)); }
            .dash-panels { grid-template-columns: 1fr; }
          }
          @media (max-width: 640px) {
            .dash-stats  { grid-template-columns: 1fr; }
            .dash-search { width: 100%; }
          }
        `}</style>

        {/* Header */}
        <div className="dash-header" style={{ marginBottom: 6 }}>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 700, color: C.primaryDark, margin: 0, letterSpacing: "-0.03em", lineHeight: 1.1 }}>
              Attendance Overview
            </h1>
            <p style={{ fontSize: 13, color: C.outerGreen, marginTop: 6 }}>{todayLabel}</p>
          </div>
          <div className="dash-toolbar">
            <Link
              href="/admin/qr"
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "9px 14px", borderRadius: 10,
                border: `1px solid ${C.primary}`, background: "#fff",
                color: C.primary, fontSize: 12, fontWeight: 600, textDecoration: "none",
              }}
            >
              <QrCode size={14} /> Manage QR Tags
            </Link>
            <button
              onClick={() => downloadCsv(exportRows, `checkins-${todayISO}.csv`)}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "9px 14px", borderRadius: 10,
                border: `1px solid ${C.surface2}`, background: "#fff",
                color: C.primaryDark, fontSize: 12, fontWeight: 600, cursor: "pointer",
              }}
            >
              <Download size={14} /> Export
            </button>
            <button
              onClick={handleRefresh}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "9px 14px", borderRadius: 10,
                border: "none", background: C.primary,
                color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer",
              }}
            >
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="dash-stats" style={{ marginBottom: 0 }}>
          <StatCard label="Total Employees" value={totalEmployees} sub="All departments"    icon={Users}     />
          <StatCard label="Present Today"   value={present}        sub={`${attendancePct}% on time`} icon={UserCheck} accent    />
          <StatCard label="Late Arrivals"   value={late}           sub="Cut-off: 08:30"     icon={Clock}     />
          <StatCard label="Absent Today"    value={absent}         sub="Includes no-scan"   icon={UserX}     highlight />
        </div>

        {/* Attendance Rate Banner */}
        <div style={{
          background: "#fff", borderRadius: 14, padding: "16px 20px", marginBottom: 20,
          display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12,
          border: `1px solid ${C.surface2}`,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{
              width: 44, height: 44, borderRadius: 12,
              background: "rgba(22,163,74,0.1)",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <TrendingUp size={20} color={C.primary} />
            </div>
            <div>
              <div style={{ color: C.outerGreen, fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                Today&apos;s Attendance Rate
              </div>
              <div style={{ color: C.primaryDark, fontSize: 18, fontWeight: 700, letterSpacing: "-0.02em" }}>
                {attendancePct}% — {present + late} of {totalEmployees} employees checked in
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {["IP restricted", "Encrypted QR", "Admin only"].map((tag) => (
              <span key={tag} style={{
                background: C.surface2, color: C.outerGreen,
                fontSize: 10, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase",
                padding: "4px 12px", borderRadius: 100,
              }}>
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Charts + Security */}
        <div className="dash-panels">
          {/* Weekly Bar Chart */}
          <div style={{ background: "#fff", borderRadius: 14, padding: "18px 20px", border: `1px solid ${C.surface2}` }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
              <div>
                <h2 style={{ fontSize: 14, fontWeight: 700, color: C.primaryDark, margin: 0 }}>Weekly Attendance</h2>
                <p style={{ fontSize: 11, color: C.outerGreen, margin: "3px 0 0" }}>Mon – Fri · employees present per day</p>
              </div>
            </div>
            <div style={{
              display: "flex", alignItems: "flex-end", justifyContent: "space-around",
              background: C.surface, borderRadius: 12, padding: "20px 16px",
            }}>
              {weeklyBars.map((b) => (
                <WeeklyBar key={b.day} day={b.day} count={b.count} max={maxWeekly} isFuture={b.isFuture} />
              ))}
            </div>
            <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end" }}>
              <Link
                href="/admin/reports"
                style={{ display: "flex", alignItems: "center", gap: 4, textDecoration: "none", color: C.primary, fontSize: 12, fontWeight: 600 }}
              >
                View full report <ChevronRight size={13} />
              </Link>
            </div>
          </div>

          {/* Security Panel */}
          <div style={{ background: "#fff", borderRadius: 14, padding: "18px 20px", border: `1px solid ${C.surface2}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <Shield size={15} color={C.primary} />
              <h2 style={{ fontSize: 14, fontWeight: 700, color: C.primaryDark, margin: 0 }}>Security & System Health</h2>
            </div>
            <div style={{ fontSize: 11, color: C.outerGreen, marginBottom: 12 }}>
              Status signals for network, QR integrity, and admin access.
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <SecurityRow icon={Wifi}     title="Company Network"       desc="Whitelisted IP ranges only"      badge="Locked"       badgeColor={C.primary}  />
              <SecurityRow icon={QrCode}   title="QR Payload"            desc="Tokenized, no raw PII"           badge="Encrypted"    badgeColor={C.orange}   />
              <SecurityRow icon={KeyRound} title="Admin Authentication"  desc="Role-based access + MFA ready"  badge="Configurable" badgeColor="#7A5C00"    />
            </div>
            <div style={{
              marginTop: 16, padding: "12px 14px", borderRadius: 12,
              background: C.surface, border: `1px solid ${C.surface2}`,
              display: "flex", alignItems: "center", gap: 8, justifyContent: "space-between",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <ArrowUpRight size={14} color={C.primary} />
                <span style={{ fontSize: 11, color: C.outerGreen, fontWeight: 500 }}>All systems operational</span>
              </div>
              <span style={{ fontSize: 10, color: C.outerGreen, fontWeight: 600 }}>Checked just now</span>
            </div>
          </div>
        </div>

        {/* Check-in Table */}
        <div style={{ background: "#fff", borderRadius: 14, padding: "18px 20px", border: `1px solid ${C.surface2}` }}>

          {/* Table toolbar */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18, flexWrap: "wrap", gap: 12 }}>
            <div>
              <h2 style={{ fontSize: 14, fontWeight: 700, color: C.primaryDark, margin: 0 }}>Today&apos;s Check-ins</h2>
              <p style={{ fontSize: 11, color: C.outerGreen, margin: "3px 0 0" }}>Live attendance records</p>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              {/* Search */}
              <div style={{
                display: "flex", alignItems: "center", gap: 8,
                background: C.surface, border: `1.5px solid ${C.surface2}`,
                borderRadius: 10, padding: "7px 12px",
              }}>
                <Search size={13} color={C.outerGreen} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search employee…"
                  className="dash-search"
                  style={{
                    border: "none", background: "none", outline: "none",
                    fontSize: 12, color: C.primaryDark, fontFamily: "inherit",
                  }}
                />
              </div>

              {/* Status pills — kept as-is (these are toggle buttons, not a select) */}
              <div style={{ display: "flex", gap: 6 }}>
                {(["All", "Present", "Late", "Absent"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setFilterStatus(s)}
                    style={{
                      padding: "6px 12px", borderRadius: 8, fontSize: 11, fontWeight: 600,
                      border: `1.5px solid ${filterStatus === s ? C.primary : C.surface2}`,
                      background: filterStatus === s ? C.primary : "#fff",
                      color: filterStatus === s ? "#fff" : C.outerGreen,
                      cursor: "pointer", display: "flex", alignItems: "center", gap: 5,
                    }}
                  >
                    <Filter size={10} /> {s}
                  </button>
                ))}
              </div>

             
              <Dropdown<string>
                value={deptFilter}
                options={DEPT_OPTIONS}
                onChange={setDeptFilter}
                icon={<Building2 size={13} />}
                size="sm"
              />
            </div>
          </div>

          {/* Table */}
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr style={{ borderBottom: `2px solid ${C.surface2}` }}>
                  {["Employee", "Department", "Check-In", "Status", "Source IP"].map((h) => (
                    <th key={h} style={{
                      padding: "8px 12px", textAlign: "left",
                      fontSize: 10, fontWeight: 700,
                      letterSpacing: "0.10em", textTransform: "uppercase", color: C.outerGreen,
                    }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: "center", padding: "32px", color: C.outerGreen, fontSize: 13 }}>
                      No records match your filter.
                    </td>
                  </tr>
                ) : filtered.map((r, i) => {
                  const s = STATUS_STYLE[r.status];
                  return (
                    <tr
                      key={r.staffId}
                      style={{ borderBottom: i < filtered.length - 1 ? `1px solid ${C.surface}` : "none", transition: "background 0.15s" }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = C.surface; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                    >
                      <td style={{ padding: "12px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <div style={{
                            width: 34, height: 34, borderRadius: 10, flexShrink: 0,
                            background: avatarColor(i), color: "#fff",
                            display: "flex", alignItems: "center", justifyContent: "center",
                            fontSize: 11, fontWeight: 700,
                          }}>
                            {r.avatar}
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, color: C.primaryDark }}>{r.name}</div>
                            <div style={{ color: C.outerGreen, fontSize: 10 }}>{r.staffId}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: "12px" }}>
                        <span style={{
                          display: "inline-flex", alignItems: "center", gap: 5,
                          padding: "3px 9px", borderRadius: 6,
                          background: C.surface2, color: C.primaryDark, fontSize: 11, fontWeight: 500,
                        }}>
                          <Building2 size={10} color={C.outerGreen} />
                          {r.department}
                        </span>
                      </td>
                      <td style={{ padding: "12px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 5, color: C.primaryDark, fontWeight: 500 }}>
                          <Clock size={12} color={C.outerGreen} /> {r.checkIn}
                        </div>
                      </td>
                      <td style={{ padding: "12px" }}>
                        <span style={{
                          display: "inline-flex", alignItems: "center", gap: 5,
                          padding: "4px 10px", borderRadius: 100, fontSize: 11, fontWeight: 600,
                          background: s.bg, color: s.color, border: `1px solid ${s.border}`,
                        }}>
                          <span style={{ width: 6, height: 6, borderRadius: "50%", background: s.dot }} />
                          {r.status}
                        </span>
                      </td>
                      <td style={{ padding: "12px", color: C.outerGreen, fontFamily: "monospace", fontSize: 11 }}>
                        {cleanIp(r.ipAddress)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div style={{
            marginTop: 14, paddingTop: 12, borderTop: `1px solid ${C.surface2}`,
            display: "flex", alignItems: "center", justifyContent: "space-between",
          }}>
            <span style={{ fontSize: 11, color: C.outerGreen }}>
              Showing {filtered.length} of {todayRows.length} records
            </span>
            <Link
              href="/admin/employees"
              style={{ display: "flex", alignItems: "center", gap: 4, textDecoration: "none", color: C.primary, fontSize: 12, fontWeight: 600 }}
            >
              View all employees <ChevronRight size={13} />
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
