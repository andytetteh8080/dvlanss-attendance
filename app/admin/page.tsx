"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { ElementType } from "react";
import Link from "next/link";
import {
  Users,
  UserCheck,
  UserX,
  Clock,
  TrendingUp,
  ChevronRight,
  Download,
  Search,
  Filter,
  QrCode,
  Building2,
  CheckCircle2,
  AlertTriangle,
  MapPin,
} from "lucide-react";
import useSWR from "swr";
import { downloadXlsx } from "../utils/export";
import { DVLA_DEPARTMENT } from "../../lib/dvlaDepartment";
import { DVLA_STATION } from "../../lib/dvlaStation";
import { C } from "../../lib/colors";
import { Dropdown } from "@/components/dropdown";
import { formatTime12h } from "@/lib/timeUtils";
import { avatarColor, getInitials } from "../../lib/avatar";

const fetcher = (url: string) => fetch(url).then((res) => res.json());

type AttendanceStatus = "Present" | "Late" | "Absent";

type AttendanceRow = {
  staffId: string;
  name: string;
  department: string;
  station: string;
  checkIn: string;
  checkOut: string;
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

const STATUS_STYLE: Record<
  AttendanceStatus,
  { bg: string; color: string; border: string; dot: string }
> = {
  Present: {
    bg: "#E8F5E9",
    color: C.primary,
    border: "#A5D6A7",
    dot: C.primary,
  },
  Late: { bg: "#FFFDE7", color: "#7A5C00", border: C.golden, dot: C.golden },
  Absent: { bg: "#FFEBEE", color: C.red, border: "#EF9A9A", dot: C.red },
};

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
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    weekday: "short",
  });
}

const cleanIp = (value: string | undefined) => {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return "—";
  const normalized = trimmed.replace(/^::ffff:/i, "");
  if (normalized.toLowerCase() === "unknown") return "—";
  return normalized;
};

const DEPT_OPTIONS: { value: string; label: string; icon: ElementType }[] = [
  { value: "all", label: "All Departments", icon: Filter },
  ...(DVLA_DEPARTMENT as { name: string }[]).map((d) => ({
    value: typeof d === "string" ? d : d.name,
    label: typeof d === "string" ? d : d.name,
    icon: Building2,
  })),
];

const STATION_OPTIONS: { value: string; label: string; icon: ElementType }[] = [
  { value: "all", label: "All Stations", icon: Filter },
  ...DVLA_STATION.map((s) => ({
    value: s.code,
    label: s.name,
    icon: MapPin,
  })),
];

const STATUS_OPTIONS: {
  value: StatusFilter;
  label: string;
  icon: ElementType;
}[] = [
  { value: "All", label: "All Statuses", icon: Filter },
  { value: "Present", label: "Present", icon: UserCheck },
  { value: "Late", label: "Late", icon: Clock },
  { value: "Absent", label: "Absent", icon: UserX },
];

type StatCardProps = {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ElementType;
  accent?: boolean;
  highlight?: boolean;
};

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  accent = false,
  highlight = false,
}: StatCardProps) {
  const border = highlight
    ? "rgba(239,68,68,0.2)"
    : accent
      ? "rgba(22,163,74,0.2)"
      : C.surface2;
  const iconBg = highlight
    ? "#fef2f2"
    : accent
      ? "rgba(22,163,74,0.12)"
      : C.surface2;
  const iconColor = highlight ? C.red : accent ? C.primary : C.primaryDark;

  return (
    <div
      style={{
        background: "#fff",
        borderRadius: 14,
        padding: "18px 20px",
        border: `1px solid ${border}`,
        display: "flex",
        flexDirection: "column",
        gap: 14,
        minHeight: 138,
        boxShadow: "0 1px 2px rgba(15,23,42,0.06)",
      }}
    >
      <div
        style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          background: iconBg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={18} color={iconColor} strokeWidth={2} />
      </div>
      <div>
        <div
          style={{
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: C.outerGreen,
            marginBottom: 4,
          }}
        >
          {label}
        </div>
        <div
          style={{
            fontSize: 28,
            fontWeight: 700,
            color: C.primaryDark,
            lineHeight: 1,
            marginBottom: 4,
          }}
        >
          {value}
        </div>
        <div style={{ fontSize: 11, color: C.outerGreen }}>{sub}</div>
      </div>
    </div>
  );
}

type WeeklyBarProps = {
  day: string;
  count: number;
  max: number;
  isFuture: boolean;
};

function WeeklyBar({ day, count, max, isFuture }: WeeklyBarProps) {
  const pct = max > 0 ? (count / max) * 100 : 0;
  return (
    <div
      className="weekly-bar-container"
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 8,
      }}
    >
      <span style={{ fontSize: 11, color: C.outerGreen, fontWeight: 500 }}>
        {isFuture ? "—" : count}
      </span>
      <div
        style={{
          width: 28,
          height: 120,
          borderRadius: 10,
          background: C.surface2,
          display: "flex",
          alignItems: "flex-end",
          padding: 3,
        }}
      >
        <div
          style={{
            width: "100%",
            borderRadius: 8,
            background: isFuture ? C.surface2 : C.primary,
            height: `${isFuture ? 0 : pct}%`,
            transition: "height 0.6s cubic-bezier(.16,1,.3,1)",
          }}
        />
      </div>
      <span style={{ fontSize: 11, fontWeight: 600, color: C.primaryDark }}>
        {day}
      </span>
    </div>
  );
}

type StatusFilter = AttendanceStatus | "All";

function getStationCode(name: string): string {
  if (!name) return "—";
  const station = (DVLA_STATION as { name: string; code: string }[]).find(
    (s) =>
      s.name.toLowerCase() === name.toLowerCase() ||
      s.code.toLowerCase() === name.toLowerCase(),
  );
  return station ? station.code : name;
}

export default function AdminDashboardPage() {
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<StatusFilter>("All");
  const [deptFilter, setDeptFilter] = useState("all");
  const [stationFilter, setStationFilter] = useState("all");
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

  const { data: summary } = useSWR("/api/attendance/summary", fetcher);
  const { data: dailyRows } = useSWR<AttendanceRow[]>(
    "/api/attendance/daily",
    fetcher,
  );
  const { data: weeklyTrend } = useSWR<WeeklyPoint[]>(
    "/api/attendance/trend",
    fetcher,
  );

  const totalEmployees = summary?.totalEmployees ?? 0;
  const present = summary?.present ?? 0;
  const late = summary?.late ?? 0;
  const absent = summary?.absent ?? 0;
  const attendancePct = summary?.attendanceRate ?? 0;
  const todayRows = useMemo(
    () => (Array.isArray(dailyRows) ? dailyRows : []),
    [dailyRows],
  );

  const weekDays = useMemo(() => buildWeekDays(), []);
  const todayISO = new Date().toISOString().slice(0, 10);

  const stationMap = useMemo(() => {
    const map = new Map<string, string>();
    DVLA_STATION.forEach((s) => {
      map.set(s.name, s.code);
    });
    return map;
  }, []);

  const weeklyBars = useMemo(() => {
    const trendMap = new Map<string, number>(
      (Array.isArray(weeklyTrend) ? weeklyTrend : []).map((p) => [
        p.date,
        p.attended,
      ]),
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
    const result = todayRows.filter((r) => {
      const matchSearch =
        r.name.toLowerCase().includes(q) ||
        r.staffId.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q);
      const matchStatus =
        filterStatus === "All" ||
        r.status.trim().toLowerCase() === filterStatus.trim().toLowerCase();
      const matchDept =
        deptFilter === "all" ||
        r.department.trim().toLowerCase() === deptFilter.trim().toLowerCase();
      const matchStation =
        stationFilter === "all" ||
        r.station.trim().toLowerCase() === stationFilter.toLowerCase() ||
        getStationCode(r.station).toLowerCase() === stationFilter.toLowerCase();
      return matchSearch && matchStatus && matchDept && matchStation;
    });
    return result.slice(0, 50); // Limit to first 50 entries
  }, [todayRows, search, filterStatus, deptFilter, stationFilter]);

  const exportRows = filtered.map((r) => ({
    StaffId: r.staffId,
    Name: r.name,
    Department: r.department,
    Station: r.station,
    CheckIn: formatTime12h(r.checkIn),
    CheckOut: formatTime12h(r.checkOut),
    Status: r.status,
  }));

  const handleExport = () => {
    downloadXlsx(exportRows, `checkins-${todayISO}.xlsx`, "Daily Check-ins");
    notify("Daily check-ins exported successfully.", "success");
  };

  const todayLabel = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <style>{`
          @keyframes scan-up { 0% { top: 0; } 100% { top: 100%; } }
          @keyframes toastFadeUp { from { opacity: 0; transform: translate(-50%, 12px); } to { opacity: 1; transform: translate(-50%, 0); } }
          
          .dash-header { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 16px; }
          .dash-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
          .dash-panels { display: grid; grid-template-columns: 3fr 2fr; gap: 12px; }
  .dash-toolbar { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
  .dash-search { width: 140px; }
  .scan-line {
            position: absolute; top: 0; left: 0; right: 0; height: 2px;
            background: ${C.primary}; box-shadow: 0 0 8px ${C.primary};
            animation: scan-up 2s linear infinite; opacity: 0.6;
          }

          @media (max-width: 1200px) {
            .dash-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
            .dash-panels { grid-template-columns: 1fr; }
          }

          @media (max-width: 768px) {
            .dash-header { flex-direction: column; align-items: stretch; }
            .dash-header > div:first-child { width: 100%; text-align: center; }
            .dash-header h1 { font-size: 22px !important; }
            .dash-stats { grid-template-columns: 1fr; gap: 8px; }
            .dash-toolbar { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
            .dash-toolbar > a, .dash-toolbar > button { width: 100% !important; justify-content: center; padding: 12px !important; font-size: 11px !important; }
            .dash-search { width: 100% !important; }
            .dash-header-stats { flex-direction: column !important; align-items: center !important; gap: 16px !important; text-align: center; padding: 20px !important; }
            .dash-header-stats > div:first-child { flex-direction: column !important; gap: 10px !important; }
            .dash-header-stats > div:last-child { width: 100%; justify-content: center !important; }
            .weekly-bars { gap: 4px !important; padding: 10px !important; }
            .weekly-bar-container { width: 22px !important; }
          }
        `}</style>

        <div className="dash-header" style={{ marginBottom: 6 }}>
          <div>
            <h1
              style={{
                fontSize: 26,
                fontWeight: 700,
                color: C.primaryDark,
                margin: 0,
                letterSpacing: "-0.03em",
                lineHeight: 1.1,
              }}
            >
              Attendance Overview
            </h1>
            <p style={{ fontSize: 13, color: C.outerGreen, marginTop: 6 }}>
              {todayLabel}
            </p>
          </div>
          <div className="dash-toolbar">
            <Link
              href="/admin/qr"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "9px 14px",
                borderRadius: 10,
                border: `1px solid ${C.primary}`,
                background: "#fff",
                color: C.primary,
                fontSize: 12,
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              <QrCode size={14} /> Manage QR Tags
            </Link>
            <button
              onClick={handleExport}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "9px 14px",
                borderRadius: 10,
                border: `1px solid ${C.surface2}`,
                background: "#fff",
                color: C.primaryDark,
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Download size={14} /> Export Excel
            </button>
          </div>
        </div>

        <div className="dash-stats" style={{ marginBottom: 0 }}>
          <StatCard
            label="Total Employees"
            value={totalEmployees}
            sub="All departments"
            icon={Users}
          />
          <StatCard
            label="Present Today"
            value={present}
            sub={`${attendancePct}% on time`}
            icon={UserCheck}
            accent
          />
          <StatCard
            label="Late Arrivals"
            value={late}
            sub="Cut-off: 8:15 am"
            icon={Clock}
          />
          <StatCard
            label="Absent Today"
            value={absent}
            sub="Includes no-scan"
            icon={UserX}
            highlight
          />
        </div>

        <div
          className="dash-header-stats"
          style={{
            background: "#fff",
            borderRadius: 14,
            padding: "16px 20px",
            marginBottom: 20,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
            border: `1px solid ${C.surface2}`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: "rgba(22,163,74,0.1)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <TrendingUp size={20} color={C.primary} />
            </div>
            <div>
              <div
                style={{
                  color: C.outerGreen,
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                }}
              >
                Today&apos;s Attendance Rate
              </div>
              <div
                style={{
                  color: C.primaryDark,
                  fontSize: 18,
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                }}
              >
                {attendancePct}% — {present + late} of {totalEmployees}{" "}
                employees checked in
              </div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {}
            <div
              style={{
                position: "relative",
                width: 44,
                height: 44,
                borderRadius: 12,
                background: "#fff",
                border: `1.5px solid ${C.surface2}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                boxShadow: "0 4px 12px rgba(15,23,42,0.08)",
              }}
            >
              <QrCode size={24} color={C.primary} strokeWidth={2.5} />
              <div className="scan-line" />
            </div>

            {}
            <div
              style={{
                height: 44,
                width: 44,
                opacity: 0.35,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Image
                src="/dvlalogo.png"
                alt="DVLA"
                width={44}
                height={44}
                style={{
                  height: "100%",
                  width: "auto",
                  objectFit: "contain",
                  filter: "grayscale(100%)",
                }}
              />
            </div>
          </div>
        </div>

        <div className="dash-panels">
          <div
            style={{
              background: "#fff",
              borderRadius: 14,
              padding: "18px 20px",
              border: `1px solid ${C.surface2}`,
              gridColumn: "span 2",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 20,
              }}
            >
              <div>
                <h2
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: C.primaryDark,
                    margin: 0,
                  }}
                >
                  Weekly Attendance
                </h2>
                <p
                  style={{
                    fontSize: 11,
                    color: C.outerGreen,
                    margin: "3px 0 0",
                  }}
                >
                  Mon – Fri · employees present per day
                </p>
              </div>
            </div>
            <div
              className="weekly-bars"
              style={{
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "space-around",
                background: C.surface,
                borderRadius: 12,
                padding: "20px 16px",
              }}
            >
              {weeklyBars.map((b) => (
                <WeeklyBar
                  key={b.day}
                  day={b.day}
                  count={b.count}
                  max={maxWeekly}
                  isFuture={b.isFuture}
                />
              ))}
            </div>
            <div
              style={{
                marginTop: 14,
                display: "flex",
                justifyContent: "flex-end",
              }}
            >
              <Link
                href="/admin/reports"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  textDecoration: "none",
                  color: C.primary,
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                View full report <ChevronRight size={13} />
              </Link>
            </div>
          </div>
        </div>

        <div
          style={{
            background: "#fff",
            borderRadius: 14,
            padding: "18px 20px",
            border: `1px solid ${C.surface2}`,
            overflowX: "auto",
            WebkitOverflowScrolling: "touch",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 18,
              minWidth: 600,
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div>
              <h2
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: C.primaryDark,
                  margin: 0,
                }}
              >
                Today&apos;s Check-ins
              </h2>
              <p
                style={{ fontSize: 11, color: C.outerGreen, margin: "3px 0 0" }}
              >
                Live attendance records
              </p>
            </div>

            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  background: C.surface,
                  border: `1.5px solid ${C.surface2}`,
                  borderRadius: 10,
                  padding: "7px 12px",
                }}
              >
                <Search size={13} color={C.outerGreen} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search employee…"
                  className="dash-search"
                  style={{
                    border: "none",
                    background: "none",
                    outline: "none",
                    fontSize: "16px", // Set to 16px to prevent iOS auto-zoom
                    color: C.primaryDark,
                    fontFamily: "inherit",
                  }}
                />
              </div>

              <Dropdown<StatusFilter>
                value={filterStatus}
                options={STATUS_OPTIONS.map((o) => ({
                  ...o,
                  icon: <o.icon size={13} />,
                }))}
                onChange={setFilterStatus}
                icon={<Filter size={13} />}
                size="sm"
              />

              <Dropdown<string>
                value={deptFilter}
                options={DEPT_OPTIONS.map((o) => ({
                  ...o,
                  icon: <o.icon size={13} />,
                }))}
                onChange={setDeptFilter}
                icon={<Building2 size={13} />}
                size="sm"
              />

              <Dropdown<string>
                value={stationFilter}
                options={STATION_OPTIONS.map((o) => ({
                  ...o,
                  icon: <o.icon size={13} />,
                }))}
                onChange={setStationFilter}
                icon={<MapPin size={13} />}
                size="sm"
              />
            </div>
          </div>

          <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
            <table
              style={{
                width: "100%",
                minWidth: 800,
                borderCollapse: "collapse",
                fontSize: 12,
              }}
            >
              <thead>
                <tr style={{ borderBottom: `2px solid ${C.surface2}` }}>
                  {[
                    "Employee",
                    "Department",
                    "Station",
                    "Check-In",
                    "Check-Out",
                    "Status",
                    "Source IP",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "8px 12px",
                        textAlign: "left",
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: "0.10em",
                        textTransform: "uppercase",
                        color: C.outerGreen,
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      style={{
                        textAlign: "center",
                        padding: "32px",
                        color: C.outerGreen,
                        fontSize: 13,
                      }}
                    >
                      No records match your filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((r, i) => {
                    const s = STATUS_STYLE[r.status];
                    return (
                      <tr
                        key={r.staffId}
                        style={{
                          borderBottom:
                            i < filtered.length - 1
                              ? `1px solid ${C.surface}`
                              : "none",
                          transition: "background 0.15s",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = C.surface;
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = "transparent";
                        }}
                      >
                        <td style={{ padding: "12px" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <div
                              style={{
                                width: 34,
                                height: 34,
                                borderRadius: 10,
                                flexShrink: 0,
                                background: avatarColor(r.staffId),
                                color: "#fff",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: 11,
                                fontWeight: 700,
                              }}
                            >
                              {getInitials(r.name)}
                            </div>
                            <div>
                              <div
                                style={{
                                  fontWeight: 600,
                                  color: C.primaryDark,
                                }}
                              >
                                {r.name}
                              </div>
                              <div
                                style={{ color: C.outerGreen, fontSize: 10 }}
                              >
                                {r.staffId}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: "12px" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              padding: "3px 9px",
                              borderRadius: 6,
                              background: C.surface2,
                              color: C.primaryDark,
                              fontSize: 11,
                              fontWeight: 500,
                            }}
                          >
                            <Building2 size={10} color={C.outerGreen} />
                            {r.department}
                          </span>
                        </td>
                        <td style={{ padding: "12px" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              padding: "3px 9px",
                              borderRadius: 6,
                              background: C.surface2,
                              color: C.primaryDark,
                              fontSize: 11,
                              fontWeight: 500,
                            }}
                          >
                            <MapPin size={10} color={C.outerGreen} />
                            {stationMap.get(r.station) || r.station || "—"}
                          </span>
                        </td>
                        <td style={{ padding: "12px" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 5,
                              color: C.primaryDark,
                              fontWeight: 500,
                            }}
                          >
                            <Clock size={12} color={C.outerGreen} />{" "}
                            {formatTime12h(r.checkIn)}
                          </div>
                        </td>
                        <td style={{ padding: "12px" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 5,
                              color: C.primaryDark,
                              fontWeight: 500,
                            }}
                          >
                            <Clock size={12} color={C.outerGreen} />{" "}
                            {formatTime12h(r.checkOut)}
                          </div>
                        </td>
                        <td style={{ padding: "12px" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              padding: "4px 10px",
                              borderRadius: 100,
                              fontSize: 11,
                              fontWeight: 600,
                              background: s.bg,
                              color: s.color,
                              border: `1px solid ${s.border}`,
                            }}
                          >
                            <span
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: "50%",
                                background: s.dot,
                              }}
                            />
                            {r.status}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: "12px",
                            color: C.outerGreen,
                            fontFamily: "monospace",
                            fontSize: 11,
                          }}
                        >
                          {cleanIp(r.ipAddress)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: `1px solid ${C.surface2}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span style={{ fontSize: 11, color: C.outerGreen }}>
              Showing {filtered.length} of {todayRows.length} records
            </span>
            <Link
              href="/admin/attendance"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                textDecoration: "none",
                color: C.primary,
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              View all check-ins <ChevronRight size={13} />
            </Link>
          </div>
        </div>
      </div>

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
    </>
  );
}
