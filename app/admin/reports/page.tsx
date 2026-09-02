"use client";

import {
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
  type ElementType,
} from "react";
import {
  BarChart3,
  Download,
  CalendarDays,
  Clock,
  UserX,
  Printer,
  TrendingUp,
  TrendingDown,
  Building2,
  ArrowUpRight,
  Users,
  UserCheck,
  CheckCircle2,
  UserPlus,
  AlertTriangle,
  MapPin,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { downloadXlsx } from "../../utils/export";
import useSWR from "swr";
import { DateRangePicker, type DateRange } from "@/components/datepicker";
import { formatTime12h } from "@/lib/timeUtils";
import { C } from "@/lib/colors";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

type Period = "today" | "week" | "month" | "custom";

type DeptRow = {
  departmentName: string;
  departmentCode?: string;
  present: number;
  late: number;
  absent: number;
  total: number;
  attendanceRate: number;
  trend?: number;
};
type StationRow = {
  stationName: string;
  stationCode?: string;
  present: number;
  late: number;
  absent: number;
  total: number;
  attendanceRate: number;
  trend?: number;
};
type GenderRow = {
  gender: string;
  present: number;
  late: number;
  absent: number;
  total: number;
  attendanceRate: number;
  trend?: number;
};
type DailyStat = {
  date: string;
  present: number;
  late: number;
  absent: number;
  attendanceRate: number;
};
type LateRow = {
  date: string;
  staffId: string;
  name: string;
  department: string;
  station: string;
  checkIn: string;
};
type AbsenceRow = {
  date: string;
  staffId: string;
  name: string;
  department: string;
  station: string;
};
type ExportRow = Record<string, string | number>;

// Normalised row used internally for rendering
type NormalisedRow = {
  name: string;
  present: number;
  total: number;
  trend: number;
};

function fmtDate(raw: string) {
  const d = new Date(raw.includes("T") ? raw : `${raw}T00:00:00`);
  return isNaN(d.getTime())
    ? raw
    : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

function periodRange(
  p: Period,
  custom?: DateRange,
): { startDate: string; endDate: string } {
  if (p === "custom" && custom?.from) {
    const start = custom.from.toISOString().slice(0, 10);
    const end = custom.to ? custom.to.toISOString().slice(0, 10) : start;
    return { startDate: start, endDate: end };
  }
  const today = new Date();
  const end = today.toISOString().slice(0, 10);
  if (p === "today") return { startDate: end, endDate: end };
  if (p === "week") {
    const d = new Date(today);
    let daysToSubtract = 6;
    while (daysToSubtract > 0) {
      d.setDate(d.getDate() - 1);
      const day = d.getDay();
      if (day !== 0 && day !== 6) daysToSubtract--;
    }
    return { startDate: d.toISOString().slice(0, 10), endDate: end };
  }
  const d = new Date(today.getFullYear(), today.getMonth(), 1);
  return { startDate: d.toISOString().slice(0, 10), endDate: end };
}

// ── Full Pie Chart with daily navigator ──────────────────────────────
function DailyPieChart({ daily }: { daily: DailyStat[] }) {
  const [selectedIdx, setSelectedIdx] = useState<number>(
    daily.length > 0 ? daily.length - 1 : 0,
  );
  const [hoveredSlice, setHoveredSlice] = useState<string | null>(null);

  const idx = Math.min(selectedIdx, Math.max(0, daily.length - 1));
  const day = daily[idx] ?? { present: 0, late: 0, absent: 0, date: "" };

  const present = day.present;
  const late = day.late;
  const absent = day.absent;
  const total = present + late + absent;

  const CX = 80;
  const CY = 80;
  const R = 70;

  function polarToCartesian(
    cx: number,
    cy: number,
    r: number,
    angleDeg: number,
  ) {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  function slicePath(
    cx: number,
    cy: number,
    r: number,
    startAngle: number,
    endAngle: number,
  ) {
    if (Math.abs(endAngle - startAngle) >= 359.99) {
      return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.001} ${cy - r} Z`;
    }
    const s = polarToCartesian(cx, cy, r, startAngle);
    const e = polarToCartesian(cx, cy, r, endAngle);
    const largeArc = endAngle - startAngle > 180 ? 1 : 0;
    return `M ${cx} ${cy} L ${s.x} ${s.y} A ${r} ${r} 0 ${largeArc} 1 ${e.x} ${e.y} Z`;
  }

  const slices =
    total === 0
      ? [{ label: "No data", value: 1, color: C.surface2, pct: 0 }]
      : [
          {
            label: "Present",
            value: present,
            color: C.primary,
            pct: Math.round((present / total) * 100),
          },
          {
            label: "Late",
            value: late,
            color: C.golden,
            pct: Math.round((late / total) * 100),
          },
          {
            label: "Absent",
            value: absent,
            color: C.red,
            pct: Math.round((absent / total) * 100),
          },
        ];

  let cumAngle = 0;
  const paths = slices.map((s) => {
    const sweep = total === 0 ? 360 : (s.value / total) * 360;
    const start = cumAngle;
    const end = cumAngle + sweep;
    cumAngle = end;
    const midAngle = (start + end) / 2;
    return { ...s, start, end, midAngle };
  });

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 12,
        width: "100%",
      }}
    >
      {/* Day navigator */}
      {daily.length > 1 && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "4px 8px",
            borderRadius: 8,
            background: C.surface,
            border: `1px solid ${C.border}`,
          }}
        >
          <button
            onClick={() => setSelectedIdx(Math.max(0, idx - 1))}
            disabled={idx === 0}
            style={{
              background: "none",
              border: "none",
              cursor: idx === 0 ? "default" : "pointer",
              opacity: idx === 0 ? 0.3 : 1,
              display: "flex",
              alignItems: "center",
              padding: 2,
              color: C.primaryDark,
            }}
          >
            <ChevronLeft size={14} />
          </button>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: C.primaryDark,
              minWidth: 72,
              textAlign: "center",
            }}
          >
            {day.date ? fmtDate(day.date) : "—"}
          </span>
          <button
            onClick={() => setSelectedIdx(Math.min(daily.length - 1, idx + 1))}
            disabled={idx === daily.length - 1}
            style={{
              background: "none",
              border: "none",
              cursor: idx === daily.length - 1 ? "default" : "pointer",
              opacity: idx === daily.length - 1 ? 0.3 : 1,
              display: "flex",
              alignItems: "center",
              padding: 2,
              color: C.primaryDark,
            }}
          >
            <ChevronRight size={14} />
          </button>
        </div>
      )}

      {/* Pie */}
      <div style={{ position: "relative", width: 160, height: 160 }}>
        <svg
          width="160"
          height="160"
          viewBox="0 0 160 160"
          style={{ overflow: "visible" }}
        >
          {paths.map((s) => {
            const isHovered = hoveredSlice === s.label;
            const translateX = isHovered
              ? Math.cos(((s.midAngle - 90) * Math.PI) / 180) * 5
              : 0;
            const translateY = isHovered
              ? Math.sin(((s.midAngle - 90) * Math.PI) / 180) * 5
              : 0;
            return (
              <path
                key={s.label}
                d={slicePath(CX, CY, R, s.start, s.end)}
                fill={s.color}
                opacity={
                  total === 0 ? 1 : hoveredSlice === null || isHovered ? 1 : 0.5
                }
                stroke="#fff"
                strokeWidth="2.5"
                style={{
                  cursor: total === 0 ? "default" : "pointer",
                  transform: `translate(${translateX}px, ${translateY}px)`,
                  transformOrigin: `${CX}px ${CY}px`,
                  transition: "opacity 0.15s, transform 0.18s",
                }}
                onMouseEnter={() => setHoveredSlice(s.label)}
                onMouseLeave={() => setHoveredSlice(null)}
              />
            );
          })}
          {/* Centre text */}
          <text
            x={CX}
            y={CY - 7}
            textAnchor="middle"
            fontSize="18"
            fontWeight="800"
            fill={C.primaryDark}
            fontFamily="inherit"
          >
            {total}
          </text>
          <text
            x={CX}
            y={CY + 9}
            textAnchor="middle"
            fontSize="8"
            fontWeight="700"
            fill={C.outerGreen}
            fontFamily="inherit"
          >
            TOTAL
          </text>
        </svg>

        {/* Tooltip */}
        {hoveredSlice && total > 0 && (
          <div
            style={{
              position: "absolute",
              top: -40,
              left: "50%",
              transform: "translateX(-50%)",
              background: C.primaryDark,
              color: "#fff",
              padding: "5px 12px",
              borderRadius: 7,
              fontSize: 11,
              fontWeight: 700,
              whiteSpace: "nowrap",
              pointerEvents: "none",
              zIndex: 10,
              boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
            }}
          >
            {hoveredSlice}:{" "}
            {paths.find((p) => p.label === hoveredSlice)?.value ?? 0} (
            {paths.find((p) => p.label === hoveredSlice)?.pct ?? 0}%)
          </div>
        )}
      </div>

      {/* Legend rows */}
      {total > 0 && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 5,
            width: "100%",
          }}
        >
          {paths
            .filter((s) => s.value > 0)
            .map((s) => (
              <div
                key={s.label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "5px 8px",
                  borderRadius: 7,
                  background:
                    hoveredSlice === s.label ? `${s.color}14` : "transparent",
                  transition: "background 0.15s",
                  cursor: "pointer",
                }}
                onMouseEnter={() => setHoveredSlice(s.label)}
                onMouseLeave={() => setHoveredSlice(null)}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <div
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: 2,
                      background: s.color,
                      flexShrink: 0,
                    }}
                  />
                  <span
                    style={{
                      fontSize: 11,
                      color: C.outerGreen,
                      fontWeight: 500,
                    }}
                  >
                    {s.label}
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span
                    style={{ fontSize: 12, fontWeight: 700, color: s.color }}
                  >
                    {s.value}
                  </span>
                  <span style={{ fontSize: 10, color: C.outerGreen }}>
                    {s.pct}%
                  </span>
                </div>
              </div>
            ))}
        </div>
      )}

      {total === 0 && (
        <div style={{ fontSize: 11, color: C.outerGreen, textAlign: "center" }}>
          No data for this day
        </div>
      )}
    </div>
  );
}

// ── Waterfall Chart ──────────────────────────────────────────────────
function WaterfallChart({
  present,
  late,
  absent,
}: {
  present: number;
  late: number;
  absent: number;
}) {
  const total = present + late + absent;
  const W = 460,
    H = 200,
    padX = 40,
    padY = 30,
    botPad = 40;
  if (total === 0) return <EmptyChart label="No attendance data available." />;

  const chartH = H - padY - botPad;
  const barW = (W - padX * 2) / 4;
  const getY = (val: number) => padY + (1 - val / total) * chartH;

  const bars = [
    {
      label: "Expected",
      val: total,
      start: 0,
      end: total,
      color: C.surface2,
      textColor: C.primaryDark,
    },
    {
      label: "Absent",
      val: absent,
      start: total - absent,
      end: total,
      color: C.red,
      isNeg: true,
    },
    {
      label: "Late",
      val: late,
      start: present,
      end: present + late,
      color: C.golden,
      isNeg: true,
    },
    {
      label: "On-Time",
      val: present,
      start: 0,
      end: present,
      color: C.primary,
    },
  ];

  return (
    <svg
      width="100%"
      viewBox={`0 0 ${W} ${H}`}
      style={{ overflow: "visible", display: "block" }}
    >
      {bars.map((b, i) => {
        const x = padX + i * barW + barW * 0.15;
        const w = barW * 0.7;
        const yS = getY(b.start);
        const yE = getY(b.end);
        const h = Math.abs(yS - yE);
        const y = Math.min(yS, yE);
        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              fill={b.color}
              rx="4"
              opacity={b.isNeg ? 0.75 : 1}
            />
            <text
              x={x + w / 2}
              y={y - 8}
              textAnchor="middle"
              fontSize="11"
              fontWeight="800"
              fill={b.textColor ?? b.color}
            >
              {b.val}
            </text>
            <text
              x={x + w / 2}
              y={H - 12}
              textAnchor="middle"
              fontSize="10"
              fontWeight="700"
              fill={C.outerGreen}
            >
              {b.label}
            </text>
            {i < bars.length - 1 && (
              <line
                x1={x + w}
                y1={yE}
                x2={padX + (i + 1) * barW + barW * 0.15}
                y2={yE}
                stroke={C.border}
                strokeWidth="1"
                strokeDasharray="4 4"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ── Peak Hours Chart ─────────────────────────────────────────────────
function PeakHoursChart({ data }: { data: { hour: number; count: number }[] }) {
  const W = 460,
    H = 180,
    padX = 30,
    padY = 20,
    botPad = 30;
  if (!data?.length) return <EmptyChart label="No check-in data available." />;
  const maxVal = Math.max(...data.map((d) => d.count), 1);
  const barW = (W - padX * 2) / 24;
  const hours = Array.from({ length: 24 }, (_, i) => {
    const d = data.find((x) => x.hour === i);
    return { hour: i, count: d ? d.count : 0 };
  });
  return (
    <svg
      width="100%"
      viewBox={`0 0 ${W} ${H}`}
      style={{ overflow: "visible", display: "block" }}
    >
      {hours.map((d, i) => {
        const h = (d.count / maxVal) * (H - padY - botPad);
        const x = padX + i * barW;
        const w = barW * 0.8;
        const isPeak = d.count === maxVal && d.count > 0;
        return (
          <g key={i}>
            <rect
              x={x}
              y={H - botPad - h}
              width={w}
              height={h}
              fill={isPeak ? C.primary : C.surface2}
              rx="2"
            />
            {i % 4 === 0 && (
              <text
                x={x + w / 2}
                y={H - 8}
                textAnchor="middle"
                fontSize="9"
                fill={C.outerGreen}
                fontWeight="700"
              >
                {i}:00
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ── Empty state ──────────────────────────────────────────────────────
function EmptyChart({ label }: { label: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: 80,
        color: C.outerGreen,
        fontSize: 12,
      }}
    >
      {label}
    </div>
  );
}

// ── KPI Card ─────────────────────────────────────────────────────────
function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  color,
  bg,
  border,
  valueColor,
}: {
  label: string;
  value: number;
  sub: string;
  icon: ElementType;
  color: string;
  bg: string;
  border: string;
  valueColor?: string;
}) {
  return (
    <div
      style={{
        padding: "24px 28px",
        borderRadius: 18,
        background: bg,
        border: `1px solid ${border}`,
        display: "flex",
        flexDirection: "column",
        gap: 16,
        boxShadow: "0 2px 8px rgba(15,23,42,0.03)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: "0.1em",
            textTransform: "uppercase" as const,
            color,
          }}
        >
          {label}
        </span>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            background: `${color}18`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon size={16} color={color} />
        </div>
      </div>
      <div
        style={{
          fontSize: 42,
          fontWeight: 800,
          color: valueColor ?? C.primaryDark,
          lineHeight: 1,
          letterSpacing: "-0.04em",
        }}
      >
        {label === "Attendance Rate" ? `${value}%` : value.toLocaleString()}
      </div>
      <div style={{ fontSize: 12, color, fontWeight: 500 }}>{sub}</div>
    </div>
  );
}

// ── Export Card ──────────────────────────────────────────────────────
function ExportCard({
  title,
  desc,
  icon: Icon,
  format,
  accent,
  accentBg,
  onExport,
}: {
  title: string;
  desc: string;
  icon: ElementType;
  format: string;
  accent: string;
  accentBg: string;
  onExport: () => void;
}) {
  return (
    <div
      className="print-hide"
      style={{
        borderRadius: 12,
        padding: "14px 16px",
        background: "#fff",
        border: `1px solid ${C.border}`,
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            flexShrink: 0,
            background: accentBg,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon size={14} color={accent} />
        </div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: C.primaryDark }}>
            {title}
          </div>
          <div
            style={{
              fontSize: 11,
              color: C.outerGreen,
              marginTop: 2,
              lineHeight: 1.5,
            }}
          >
            {desc}
          </div>
        </div>
      </div>
      <button
        onClick={onExport}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          alignSelf: "flex-start",
          padding: "6px 12px",
          borderRadius: 7,
          cursor: "pointer",
          border: `1px solid ${accent}44`,
          background: accentBg,
          color: accent,
          fontSize: 11,
          fontWeight: 700,
          fontFamily: "inherit",
        }}
      >
        <Download size={11} /> Export {format}
      </button>
    </div>
  );
}

// ── Dept/Station/Gender bar ──────────────────────────────────────────
function DeptBar({
  name,
  present,
  total,
  trend,
  icon: Icon,
}: {
  name: string;
  present: number;
  total: number;
  trend: number;
  icon: ElementType;
}) {
  const rate = total > 0 ? Math.round((present / total) * 100) : 0;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: C.surface,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: `1px solid ${C.border}`,
            }}
          >
            <Icon size={14} color={C.primary} />
          </div>
          <span style={{ fontSize: 12, fontWeight: 700, color: C.primaryDark }}>
            {name}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 13, fontWeight: 800, color: C.primaryDark }}>
            {rate}%
          </span>
          {trend !== 0 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 2,
                fontSize: 10,
                fontWeight: 700,
                color: trend > 0 ? C.primary : C.red,
              }}
            >
              {trend > 0 ? (
                <TrendingUp size={10} />
              ) : (
                <TrendingDown size={10} />
              )}
              {Math.abs(trend)}%
            </div>
          )}
        </div>
      </div>
      <div
        style={{
          height: 6,
          background: C.surface2,
          borderRadius: 3,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${rate}%`,
            background: rate > 75 ? C.primary : rate > 50 ? C.golden : C.red,
            borderRadius: 3,
          }}
        />
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: 9,
          fontWeight: 600,
          color: C.outerGreen,
          textTransform: "uppercase",
        }}
      >
        <span>{present} present</span>
        <span>{total} total</span>
      </div>
    </div>
  );
}

// ── Card wrapper ─────────────────────────────────────────────────────
function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        background: "#fff",
        borderRadius: 16,
        border: `1px solid ${C.border}`,
        overflow: "hidden",
        boxShadow: "0 1px 3px rgba(15,23,42,0.05)",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function CardHead({
  title,
  sub,
  action,
}: {
  title: string;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <div
      style={{
        padding: "14px 20px",
        borderBottom: `1px solid ${C.surface2}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <div>
        <div style={{ fontSize: 14, fontWeight: 700, color: C.primaryDark }}>
          {title}
        </div>
        {sub && (
          <div style={{ fontSize: 11, color: C.outerGreen, marginTop: 2 }}>
            {sub}
          </div>
        )}
      </div>
      {action}
    </div>
  );
}

// ── Tables ───────────────────────────────────────────────────────────
function LateTable({ rows }: { rows: LateRow[] }) {
  if (!rows.length)
    return (
      <div
        style={{
          padding: "28px 20px",
          textAlign: "center",
          color: C.outerGreen,
          fontSize: 12,
        }}
      >
        No late arrivals in this period.
      </div>
    );
  return (
    <div style={{ overflowX: "auto" }}>
      <table
        style={{
          width: "100%",
          minWidth: 400,
          borderCollapse: "collapse",
          fontSize: 12,
        }}
      >
        <thead>
          <tr style={{ background: C.surface }}>
            {["Date", "Employee", "Dept", "Check-In"].map((h) => (
              <th
                key={h}
                style={{
                  padding: "8px 14px",
                  textAlign: "left",
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase" as const,
                  color: C.outerGreen,
                  whiteSpace: "nowrap" as const,
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 6).map((r, i) => (
            <tr key={i} style={{ borderTop: `1px solid ${C.surface2}` }}>
              <td
                style={{
                  padding: "9px 14px",
                  color: C.outerGreen,
                  whiteSpace: "nowrap" as const,
                }}
              >
                {fmtDate(r.date)}
              </td>
              <td style={{ padding: "9px 14px" }}>
                <div style={{ fontWeight: 600, color: C.primaryDark }}>
                  {r.name}
                </div>
                <div style={{ fontSize: 10, color: C.outerGreen }}>
                  {r.staffId}
                </div>
              </td>
              <td style={{ padding: "9px 14px", color: C.outerGreen }}>
                {r.department}
              </td>
              <td style={{ padding: "9px 14px" }}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "3px 8px",
                    borderRadius: 100,
                    background: "#FFFDE7",
                    border: "1px solid #facc15",
                    color: "#7A5C00",
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                >
                  <Clock size={10} />
                  {formatTime12h(r.checkIn)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AbsenceTable({ rows }: { rows: AbsenceRow[] }) {
  if (!rows.length)
    return (
      <div
        style={{
          padding: "28px 20px",
          textAlign: "center",
          color: C.outerGreen,
          fontSize: 12,
        }}
      >
        No absences in this period.
      </div>
    );
  return (
    <div style={{ overflowX: "auto" }}>
      <table
        style={{
          width: "100%",
          minWidth: 360,
          borderCollapse: "collapse",
          fontSize: 12,
        }}
      >
        <thead>
          <tr style={{ background: C.surface }}>
            {["Date", "Employee", "Department", "Status"].map((h) => (
              <th
                key={h}
                style={{
                  padding: "8px 14px",
                  textAlign: "left",
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase" as const,
                  color: C.outerGreen,
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 6).map((r, i) => (
            <tr key={i} style={{ borderTop: `1px solid ${C.surface2}` }}>
              <td
                style={{
                  padding: "9px 14px",
                  color: C.outerGreen,
                  whiteSpace: "nowrap" as const,
                }}
              >
                {fmtDate(r.date)}
              </td>
              <td style={{ padding: "9px 14px" }}>
                <div style={{ fontWeight: 600, color: C.primaryDark }}>
                  {r.name}
                </div>
                <div style={{ fontSize: 10, color: C.outerGreen }}>
                  {r.staffId}
                </div>
              </td>
              <td style={{ padding: "9px 14px", color: C.outerGreen }}>
                {r.department}
              </td>
              <td style={{ padding: "9px 14px" }}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "3px 8px",
                    borderRadius: 100,
                    background: "#fef2f2",
                    border: "1px solid #fca5a5",
                    color: C.red,
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  <UserX size={10} />
                  Absent
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Export card config ───────────────────────────────────────────────
const EXPORT_CARDS = [
  {
    title: "Daily Summary",
    desc: "Present, late and absent counts per day.",
    icon: CalendarDays,
    format: "Excel",
    accent: C.primary,
    accentBg: "#E8F5E9",
  },
  {
    title: "Department Summary",
    desc: "Full attendance breakdown by department.",
    icon: Building2,
    format: "Excel",
    accent: C.outerGreen,
    accentBg: "#F0F4E8",
  },
  {
    title: "Late Arrivals",
    desc: "All employees who checked in after cut-off.",
    icon: Clock,
    format: "Excel",
    accent: "#7A5C00",
    accentBg: "#FFFDE7",
  },
  {
    title: "Absence Report",
    desc: "Employees with no scan on selected days.",
    icon: UserX,
    format: "Excel",
    accent: C.red,
    accentBg: "#FFEBEE",
  },
];

// ════════════════════════════════════════════════════════════════════
// PAGE
// ════════════════════════════════════════════════════════════════════
export default function ReportsPage() {
  const [period, setPeriod] = useState<Period>("week");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);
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

  const { startDate, endDate } = periodRange(period, dateRange);

  const { data: rangeSummary } = useSWR<{
    present: number;
    late: number;
    absent: number;
    byDepartment: DeptRow[];
    byStation: StationRow[];
    byGender: GenderRow[];
    daily: DailyStat[];
    peakHours: { hour: number; count: number }[];
  }>(
    `/api/attendance/range-summary?startDate=${startDate}&endDate=${endDate}`,
    fetcher,
  );

  const { data: lateArrivals } = useSWR<LateRow[]>(
    `/api/attendance/late-arrivals?startDate=${startDate}&endDate=${endDate}`,
    fetcher,
  );
  const { data: absenceRows } = useSWR<AbsenceRow[]>(
    `/api/attendance/absence-report?startDate=${startDate}&endDate=${endDate}`,
    fetcher,
  );

  const dailyData = useMemo(
    () => (Array.isArray(rangeSummary?.daily) ? rangeSummary!.daily : []),
    [rangeSummary],
  );

  const presentCount = rangeSummary?.present ?? 0;
  const lateCount = rangeSummary?.late ?? 0;
  const absentCount = absenceRows?.length ?? rangeSummary?.absent ?? 0;
  const totalCount = presentCount + lateCount + absentCount;
  const attendRate =
    totalCount > 0
      ? Math.round(((presentCount + lateCount) / totalCount) * 100)
      : 0;

  const deptRows = useMemo<NormalisedRow[]>(() => {
    const raw = Array.isArray(rangeSummary?.byDepartment)
      ? rangeSummary!.byDepartment
      : [];
    const map = new Map<string, NormalisedRow>();
    raw.forEach((d) => {
      const name = d.departmentCode ?? d.departmentName;
      const ex = map.get(name);
      if (ex) {
        ex.present += d.present + d.late;
        ex.total += d.total;
      } else
        map.set(name, {
          name,
          present: d.present + d.late,
          total: d.total,
          trend: d.trend ?? 0,
        });
    });
    return Array.from(map.values());
  }, [rangeSummary]);

  const stationRows = useMemo<NormalisedRow[]>(() => {
    const raw = Array.isArray(rangeSummary?.byStation)
      ? rangeSummary!.byStation
      : [];
    const map = new Map<string, NormalisedRow>();
    raw.forEach((s) => {
      const name = s.stationCode ?? s.stationName;
      const ex = map.get(name);
      if (ex) {
        ex.present += s.present + s.late;
        ex.total += s.total;
      } else
        map.set(name, {
          name,
          present: s.present + s.late,
          total: s.total,
          trend: s.trend ?? 0,
        });
    });
    return Array.from(map.values());
  }, [rangeSummary]);

  const genderRows = useMemo<NormalisedRow[]>(
    () =>
      (Array.isArray(rangeSummary?.byGender) ? rangeSummary!.byGender : []).map(
        (g) => ({
          name: g.gender,
          present: g.present + g.late,
          total: g.total,
          trend: g.trend ?? 0,
        }),
      ),
    [rangeSummary],
  );

  const handleExport = (title: string) => {
    const safe = title.toLowerCase().replace(/\s+/g, "-");
    let rows: ExportRow[] = [];
    if (title === "Daily Summary") {
      rows = dailyData.map((d) => ({
        Date: d.date,
        Present: d.present,
        Late: d.late,
        Absent: d.absent,
        "Rate %": d.attendanceRate,
      }));
    } else if (title === "Late Arrivals") {
      rows = (lateArrivals ?? []).map((r) => ({
        Date: r.date,
        ID: r.staffId,
        Name: r.name,
        Department: r.department,
        Station: r.station,
        "Check-In": formatTime12h(r.checkIn),
      }));
    } else if (title === "Absence Report") {
      rows = (absenceRows ?? []).map((r) => ({
        Date: r.date,
        ID: r.staffId,
        Name: r.name,
        Department: r.department,
        Station: r.station,
        Status: "Absent",
      }));
    } else if (title === "Monthly Report" || title === "Department Summary") {
      rows = deptRows.map((d) => ({
        Department: d.name,
        Present: d.present,
        Total: d.total,
        Trend: d.trend ?? 0,
      }));
    }
    downloadXlsx(rows, `${safe}.xlsx`, title);
    notify(`${title} exported as Excel.`, "success");
  };

  const rateBg = "#e0f2fe";
  const rateBorder = "#bae6fd";
  const rateLabel = "#0369a1";
  const rateValue =
    attendRate === 0
      ? C.primaryDark
      : attendRate >= 80
        ? "#0f4c22"
        : attendRate >= 60
          ? "#92400e"
          : "#991b1b";

  const periodLabel =
    period === "today"
      ? "Today"
      : period === "week"
        ? "Last 7 days"
        : period === "month"
          ? "This month"
          : "Custom range";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 24,
        background: C.surface,
        padding: "24px 28px 40px",
        borderRadius: 20,
        maxWidth: 1800,
        margin: "0 auto",
        width: "100%",
        boxShadow: "0 4px 24px rgba(0,0,0,0.02)",
      }}
    >
      <style>{`
        @media print {
          body { background: #fff !important; }
          .print-hide { display: none !important; }
          * { box-shadow: none !important; }
          aside, #app-sidebar, .sidebar { display: none !important; }
          main { margin: 0 !important; padding: 0 !important; max-width: 100% !important; border: none !important; }
          .dash-toolbar, .period-controls { display: none !important; }
        }
        .reports-grid-trend {
          display: grid;
          grid-template-columns: 1fr 340px;
          gap: 20px;
        }
        .reports-grid-bottom {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
          gap: 20px;
        }
        @media (max-width: 1024px) {
          .reports-grid-trend { grid-template-columns: 1fr; }
        }
        @media (max-width: 768px) {
          .page-header { flex-direction: column !important; align-items: stretch !important; }
          .header-actions { width: 100%; display: grid !important; grid-template-columns: 1fr 1fr; gap: 10px !important; }
          .header-actions a, .header-actions button { width: 100%; justify-content: center; }
          .period-controls { flex-direction: column !important; align-items: stretch !important; }
          .period-controls > div { width: 100% !important; justify-content: space-between; }
        }
      `}</style>

      {/* ── Header ── */}
      <div
        className="page-header"
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 16,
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
              <BarChart3 size={16} color={C.primary} />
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
              Reports & Analytics
            </h1>
          </div>
          <p style={{ fontSize: 12, color: C.outerGreen, margin: 0 }}>
            Generate exports and review attendance summaries across all
            departments.
          </p>
        </div>
        <div
          className="header-actions"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <a
            href="/admin/employees"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              padding: "9px 14px",
              borderRadius: 9,
              cursor: "pointer",
              border: `1px solid ${C.border}`,
              background: "#fff",
              color: C.primaryDark,
              fontSize: 12,
              fontWeight: 600,
              fontFamily: "inherit",
              textDecoration: "none",
              boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
            }}
          >
            <UserPlus size={13} /> Add Employee
          </a>
          <button
            onClick={() => window.print()}
            className="print-hide"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              padding: "9px 14px",
              borderRadius: 9,
              cursor: "pointer",
              border: `1px solid ${C.border}`,
              background: "#fff",
              color: C.primaryDark,
              fontSize: 12,
              fontWeight: 600,
              fontFamily: "inherit",
              boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
            }}
          >
            <Printer size={13} /> Print Report
          </button>
        </div>
      </div>

      {/* ── Period controls ── */}
      <div
        className="print-hide period-controls"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div
          style={{
            display: "flex",
            gap: 3,
            background: C.surface2,
            borderRadius: 10,
            padding: 3,
            border: `1px solid ${C.border}`,
          }}
        >
          {(["today", "week", "month"] as Period[]).map((p) => (
            <button
              key={p}
              onClick={() => {
                setPeriod(p);
                setDateRange(undefined);
              }}
              style={{
                padding: "5px 13px",
                borderRadius: 7,
                border: "none",
                cursor: "pointer",
                background: period === p ? "#fff" : "transparent",
                color: period === p ? C.primaryDark : C.outerGreen,
                fontSize: 11,
                fontWeight: 600,
                fontFamily: "inherit",
                boxShadow:
                  period === p ? "0 1px 3px rgba(15,23,42,0.08)" : "none",
                transition: "all 0.12s",
                whiteSpace: "nowrap" as const,
              }}
            >
              {p === "today"
                ? "Today"
                : p === "week"
                  ? "Last 7 days"
                  : "This month"}
            </button>
          ))}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "3px 3px 3px 10px",
            borderRadius: 10,
            background: period === "custom" ? "#f0fdf4" : C.surface2,
            border: `1px solid ${period === "custom" ? "rgba(22,163,74,0.3)" : C.border}`,
            transition: "all 0.12s",
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: period === "custom" ? C.primary : C.outerGreen,
              whiteSpace: "nowrap" as const,
            }}
          >
            Custom
          </span>
          <DateRangePicker
            value={dateRange ?? null}
            onChange={(range) => {
              setDateRange(range);
              setPeriod(range?.from ? "custom" : "week");
            }}
            mode="range"
            placeholder="Pick dates…"
            align="right"
          />
        </div>
      </div>

      {/* ── KPI cards ── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 16,
        }}
      >
        <KpiCard
          label="Total Scans"
          value={totalCount}
          sub="Logged in period"
          icon={Users}
          color={C.outerGreen}
          bg={C.surface2}
          border={C.border}
        />
        <KpiCard
          label="Present"
          value={presentCount}
          sub={`On time · ${periodLabel}`}
          icon={UserCheck}
          color={C.primary}
          bg="#f0fdf4"
          border="rgba(22,163,74,0.2)"
        />
        <KpiCard
          label="Late"
          value={lateCount}
          sub="After cut-off time"
          icon={Clock}
          color="#92400e"
          bg="#fffbeb"
          border="#fde68a"
        />
        <KpiCard
          label="Absent"
          value={absentCount}
          sub="No scan recorded"
          icon={UserX}
          color={C.red}
          bg="#fef2f2"
          border="rgba(220,38,38,0.2)"
        />
        <KpiCard
          label="Attendance Rate"
          value={attendRate}
          sub={`% checked in · ${periodLabel}`}
          icon={TrendingUp}
          color={rateLabel}
          bg={rateBg}
          border={rateBorder}
          valueColor={rateValue}
        />
      </div>

      {/* ── Row 1: Waterfall + Daily Status Pie ── */}
      <div className="reports-grid-trend">
        <Card>
          <CardHead
            title="Attendance Waterfall"
            sub={`Leakage breakdown · ${periodLabel.toLowerCase()}`}
          />
          <div style={{ padding: "24px" }}>
            <WaterfallChart
              present={presentCount}
              late={lateCount}
              absent={absentCount}
            />
          </div>
        </Card>

        <Card>
          <CardHead
            title="Status Distribution"
            sub="Daily breakdown — use arrows to navigate"
          />
          <div
            style={{
              padding: "16px 20px 20px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            {dailyData.length > 0 ? (
              <DailyPieChart daily={dailyData} />
            ) : (
              <EmptyChart label="No daily data available." />
            )}
          </div>
        </Card>
      </div>

      {/* ── Row 2: Peak Hours + Rate ── */}
      <div className="reports-grid-trend">
        <Card>
          <CardHead
            title="Peak Check-in Hours"
            sub="Distribution of check-in times across the day"
          />
          <div style={{ padding: "20px 24px" }}>
            <PeakHoursChart data={rangeSummary?.peakHours ?? []} />
          </div>
        </Card>

        <Card>
          <CardHead title="Attendance Rate" sub={periodLabel} />
          <div
            style={{
              padding: "24px 20px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              flex: 1,
              textAlign: "center",
              gap: 8,
              minHeight: 200,
            }}
          >
            <div
              style={{
                fontSize: 52,
                fontWeight: 800,
                color: rateValue,
                letterSpacing: "-0.04em",
                lineHeight: 1,
              }}
            >
              {attendRate}%
            </div>
            <div style={{ fontSize: 12, fontWeight: 600, color: C.outerGreen }}>
              Overall Attendance
            </div>
            <div
              style={{
                marginTop: 12,
                padding: "6px 14px",
                borderRadius: 20,
                background: `${rateValue}15`,
                color: rateValue,
                fontSize: 10,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              {attendRate >= 80
                ? "Excellent"
                : attendRate >= 60
                  ? "Good"
                  : "Needs Attention"}
            </div>
          </div>
        </Card>
      </div>

      {/* ── Row 3: Breakdown bars ── */}
      <div className="reports-grid-bottom">
        <Card
          style={{
            display: "flex",
            flexDirection: "column",
          }}
        >
          <CardHead title="By Department" sub="Attendance rate with trend" />
          <div
            style={{
              padding: "16px 20px",
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            {deptRows.length === 0 ? (
              <EmptyChart label="No department data." />
            ) : (
              deptRows.map((d) => (
                <DeptBar key={d.name} {...d} icon={Building2} />
              ))
            )}
          </div>
        </Card>
        <Card
          style={{
            display: "flex",
            flexDirection: "column",
          }}
        >
          <CardHead title="By Station" sub="Attendance rate with trend" />
          <div
            style={{
              padding: "16px 20px",
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            {stationRows.length === 0 ? (
              <EmptyChart label="No station data." />
            ) : (
              stationRows.map((s) => (
                <DeptBar key={s.name} {...s} icon={MapPin} />
              ))
            )}
          </div>
        </Card>
        <Card
          style={{
            display: "flex",
            flexDirection: "column",
          }}
        >
          <CardHead title="By Gender" sub="Attendance rate with trend" />
          <div
            style={{
              padding: "16px 20px",
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            {genderRows.length === 0 ? (
              <EmptyChart label="No gender data." />
            ) : (
              genderRows.map((g) => (
                <DeptBar key={g.name} {...g} icon={Users} />
              ))
            )}
          </div>
        </Card>
      </div>

      {/* ── Row 4: Late arrivals + Absences ── */}
      <div className="reports-grid-bottom">
        <Card>
          <CardHead
            title="Late Arrivals"
            sub={`${lateArrivals?.length ?? 0} record${(lateArrivals?.length ?? 0) !== 1 ? "s" : ""} · ${periodLabel}`}
            action={
              lateArrivals?.length ? (
                <button
                  onClick={() => handleExport("Late Arrivals")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "5px 10px",
                    borderRadius: 7,
                    border: `1px solid ${C.border}`,
                    background: C.surface,
                    color: C.primaryDark,
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  <Download size={10} /> Excel
                </button>
              ) : undefined
            }
          />
          <LateTable rows={lateArrivals ?? []} />
          {(lateArrivals?.length ?? 0) > 6 && (
            <div
              style={{
                padding: "12px 14px",
                borderTop: `1px solid ${C.surface2}`,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <a
                href="/admin/attendance"
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: C.primary,
                  textDecoration: "none",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                See more in logs <ChevronRight size={12} />
              </a>
              <button
                onClick={() => handleExport("Late Arrivals")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  background: "none",
                  border: "none",
                  color: C.outerGreen,
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                Export all {lateArrivals!.length} <ArrowUpRight size={11} />
              </button>
            </div>
          )}
        </Card>

        <Card>
          <CardHead
            title="Absences"
            sub={`${absenceRows?.length ?? 0} record${(absenceRows?.length ?? 0) !== 1 ? "s" : ""} · ${periodLabel}`}
            action={
              absenceRows?.length ? (
                <button
                  onClick={() => handleExport("Absence Report")}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "5px 10px",
                    borderRadius: 7,
                    border: `1px solid ${C.border}`,
                    background: C.surface,
                    color: C.primaryDark,
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  <Download size={10} /> Excel
                </button>
              ) : undefined
            }
          />
          <AbsenceTable rows={absenceRows ?? []} />
          {(absenceRows?.length ?? 0) > 6 && (
            <div
              style={{
                padding: "12px 14px",
                borderTop: `1px solid ${C.surface2}`,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <a
                href="/admin/attendance"
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: C.primary,
                  textDecoration: "none",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                See more in logs <ChevronRight size={12} />
              </a>
              <button
                onClick={() => handleExport("Absence Report")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  background: "none",
                  border: "none",
                  color: C.outerGreen,
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                Export all {absenceRows!.length} <ArrowUpRight size={11} />
              </button>
            </div>
          )}
        </Card>
      </div>

      {/* ── Row 5: Export cards ── */}
      <div className="reports-grid-bottom">
        <Card style={{ gridColumn: "1 / -1" }}>
          <CardHead
            title="Export Attendance"
            sub={`Download reports for ${periodLabel.toLowerCase()}`}
          />
          <div
            style={{
              padding: "16px 20px",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 12,
            }}
          >
            {EXPORT_CARDS.map((card) => (
              <ExportCard
                key={card.title}
                {...card}
                onExport={() => handleExport(card.title)}
              />
            ))}
          </div>
        </Card>
      </div>

      {/* ── Toast ── */}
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
          to   { opacity: 1; transform: translate(-50%, 0); }
        }
      `}</style>
    </div>
  );
}
