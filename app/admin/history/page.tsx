"use client";

import { type ElementType, useMemo, useState, useEffect, useRef } from "react";
import {
  CalendarDays,
  Clock,
  UserCheck,
  UserX,
  CheckCircle2,
  XCircle,
  Mail,
  Phone,
  Download,
  Shield,
  Wifi,
  Monitor,
  Smartphone,
  Tablet,
  TrendingUp,
  ChevronRight,
  Search,
  SlidersHorizontal,
  Flame,
  QrCode,
  Users,
  UserPlus,
  User,
  X,
  Copy,
  AlertTriangle,
  MapPin,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { getBaseUrl } from "../../../lib/baseUrl";
import { C } from "../../../lib/colors";
import { avatarColor, getInitials } from "../../../lib/avatar";
import { downloadXlsx } from "../../utils/export";
import { Dropdown } from "@/components/dropdown";
import { DateRangePicker, type DateRange } from "@/components/datepicker";
import { formatTime12h } from "@/lib/timeUtils";
import { DVLA_STATION } from "@/lib/dvlaStation";

import useSWR from "swr";

type AttendanceStatus = "Present" | "Late" | "Absent";
type LogStatusValue = AttendanceStatus | "all";

type AttendanceLog = {
  id: string;
  date: string;
  checkIn: string;
  checkOut?: string | null;
  status: AttendanceStatus;
  ipAddress: string;
  device: string;
};

type ApiStats = {
  totalDays: number;
  present: number;
  late: number;
  absent: number;
  attendanceRate: number;
  punctualityRate: number;
  avgCheckIn: string | null;
  avgCheckInMinutes: number | null;
  avgCheckOut: string | null;
  avgCheckOutMinutes: number | null;
  earliestCheckIn: string | null;
  latestCheckIn: string | null;
  monthlyBreakdown: {
    monthKey: string;
    month: string;
    count: number;
    total: number;
  }[];
};

type PersonnelRecord = {
  staffId: string;
  name: string;
  departmentName: string;
  stationName: string;
  email: string;
  phone: string;
  gender: string;
  startDate: string;
  endDate: string;
  serviceMonths: number;
  avatar: string;
  qrToken: string;
};

type EmployeeListItem = {
  staffId: string;
  name: string;
  departmentName: string;
  stationName?: string;
  gender: string;
};
type ApiLogRow = {
  id?: string;
  date?: string;
  checkIn?: string;
  status?: string;
  ipAddress?: string;
  device?: string;
};

const LOG_STATUS_OPTS: {
  value: LogStatusValue;
  label: string;
  icon: ElementType;
}[] = [
  { value: "all", label: "All Statuses", icon: SlidersHorizontal },
  { value: "Present", label: "Present", icon: UserCheck },
  { value: "Late", label: "Late", icon: Clock },
  { value: "Absent", label: "Absent", icon: UserX },
];

function formatDate(raw: string) {
  if (!raw) return "—";
  const d = new Date(raw.includes("T") ? raw : `${raw}T00:00:00`);
  if (isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const cleanIp = (v?: string) => {
  const t = (v ?? "").trim();
  if (!t) return "—";
  const n = t.replace(/^::ffff:/i, "");
  return n.toLowerCase() === "unknown" ? "—" : n;
};
function formatDevice(ua: string | undefined): string {
  if (!ua || ua === "—" || ua.toLowerCase() === "unknown") return "—";
  const s = ua.toLowerCase();
  let os = "";
  if (s.includes("windows nt 10")) os = "Windows 10";
  else if (s.includes("windows nt 11")) os = "Windows 11";
  else if (s.includes("windows")) os = "Windows";
  else if (s.includes("mac os x")) os = "macOS";
  else if (s.includes("ipad")) os = "iPad";
  else if (s.includes("iphone")) os = "iPhone";
  else if (s.includes("android")) os = "Android";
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
    const match = ua.match(/iPhone; CPU iPhone OS ([\d_]+)/);
    if (match) model = `iPhone (iOS ${match[1].replace(/_/g, ".")})`;
  } else if (s.includes("android")) {
    const match = ua.match(/Android [\d.]+; ([^;)]+)/);
    if (match && !match[1].includes("Build")) model = match[1].trim();
  }

  const parts = [browser, model || os].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Unknown Device";
}

function getDeviceIcon(
  ua: string | undefined,
): "mobile" | "tablet" | "desktop" {
  if (!ua) return "desktop";
  const s = ua.toLowerCase();
  const isMobile =
    /mobile|android(?!.*tablet)|iphone|ipod|blackberry|windows phone/.test(s);
  const isTablet = /ipad|tablet|kindle|playbook/.test(s);
  return isTablet ? "tablet" : isMobile ? "mobile" : "desktop";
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

function getStationCode(name: string): string {
  if (!name) return "—";
  const station = (DVLA_STATION as { name: string; code: string }[]).find(
    (s) => s.name.toLowerCase() === name.toLowerCase() || s.code.toLowerCase() === name.toLowerCase()
  );
  return station ? station.code : name;
}

function Overlay({
  children,
  onClose,
  width = 320,
}: {
  children: React.ReactNode;
  onClose: () => void;
  width?: number;
}) {
  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(15,23,42,0.55)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#fff",
          borderRadius: 20,
          padding: "28px 28px",
          width: "100%",
          maxWidth: width,
          boxShadow: "0 24px 64px rgba(0,0,0,0.18)",
          maxHeight: "90vh",
          overflowY: "auto",
          animation: "fadeUp 0.18s cubic-bezier(.16,1,.3,1)",
        }}
      >
        {children}
      </div>
    </div>
  );
}

const copyText = async (val: string) => {
  try {
    await navigator.clipboard.writeText(val);
    return true;
  } catch {
    return false;
  }
};

function QRModal({
  emp: emp,
  onClose,
}: {
  emp: PersonnelRecord;
  onClose: () => void;
}) {
  const url = `${getBaseUrl()}/checkin/${emp.qrToken}`;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const ok = await copyText(url);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  async function handleDownload() {
    const svg = svgRef.current;
    if (!svg) return;
    const svgString = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, 512, 512);
      ctx.drawImage(img, 64, 64, 384, 384);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(pngBlob);
        a.download = `${emp.staffId}-qr.png`;
        a.click();
        URL.revokeObjectURL(a.href);
      }, "image/png");
      URL.revokeObjectURL(blobUrl);
    };
    img.src = blobUrl;
  }

  return (
    <Overlay onClose={onClose}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 20,
        }}
      >
        <div
          style={{
            width: "100%",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontWeight: 700, fontSize: 14, color: C.primaryDark }}>
            Personnel QR Code
          </span>
          <button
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
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 16,
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 6,
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 13,
                background: avatarColor(emp.staffId),
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              {getInitials(emp.name)}
            </div>
            <div style={{ textAlign: "center" }}>
              <div
                style={{ fontWeight: 700, color: C.primaryDark, fontSize: 14 }}
              >
                {emp.name}
              </div>
              <div style={{ fontSize: 11, color: C.outerGreen }}>
                {emp.staffId}
              </div>
            </div>
          </div>
          <div
            style={{
              width: 180,
              height: 180,
              background: C.surface,
              borderRadius: 12,
              border: `2px solid ${C.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <QRCodeSVG
              ref={svgRef}
              value={url}
              size={160}
              level="H"
              includeMargin
            />
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              width: "100%",
            }}
          >
            <div
              style={{
                background: C.surface2,
                borderRadius: 9,
                padding: "8px 10px",
                fontSize: 10,
                fontFamily: "monospace",
                color: C.outerGreen,
                border: `1px solid ${C.border}`,
                flex: 1,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {url}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              style={{
                border: "none",
                borderRadius: 8,
                padding: "6px 8px",
                background: copied ? "#ecfdf5" : C.surface2,
                cursor: "pointer",
              }}
            >
              {copied ? (
                <CheckCircle2 size={14} color={C.primary} />
              ) : (
                <Copy size={14} color={C.outerGreen} />
              )}
            </button>
          </div>
          <button
            type="button"
            onClick={handleDownload}
            style={{
              width: "100%",
              padding: "10px",
              borderRadius: 10,
              border: "none",
              background: C.primary,
              color: "#fff",
              fontWeight: 700,
              fontSize: 12,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
              fontFamily: "inherit",
            }}
          >
            <Download size={13} /> Download QR Code
          </button>
        </div>
      </div>
    </Overlay>
  );
}

function computeMostCommonWindow(logs: AttendanceLog[]): string {
  if (!logs.length) return "—";
  const buckets: Record<string, number> = {};
  logs.forEach((log) => {
    if (!log.checkIn) return;
    const match = log.checkIn.match(/^(\d{2}):/);
    if (!match) return;
    const hour = parseInt(match[1], 10);
    const bucket = `${String(hour).padStart(2, "0")}:00–${String(hour + 1).padStart(2, "0")}:00`;
    buckets[bucket] = (buckets[bucket] || 0) + 1;
  });
  if (!Object.keys(buckets).length) return "—";
  let max = 0,
    common = "—";
  for (const [w, c] of Object.entries(buckets)) {
    if (c > max) {
      max = c;
      common = w;
    }
  }
  return common;
}

function computeStreaks(
  logs: AttendanceLog[],
  holidays: { date: string; name: string }[] = [],
  workingDays: string[] = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
  ],
): { current: number; longest: number } {
  if (!logs.length) return { current: 0, longest: 0 };

  const validDates = new Set(
    logs
      .filter((l) => l.status === "Present" || l.status === "Late")
      .map((l) => l.date.slice(0, 10)),
  );

  if (validDates.size === 0) return { current: 0, longest: 0 };

  const holidayDates = new Set(holidays.map((h) => h.date));
  const DAY_NAMES = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];

  const sortedDates = Array.from(validDates).sort();
  const earliestDate = new Date(sortedDates[0]);

  let currentStreak = 0;
  const d = new Date();
  for (let i = 0; i < 1000; i++) {
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const dayName = DAY_NAMES[d.getDay()];
    const isWorkingDay = workingDays.includes(dayName);
    const isHoliday = holidayDates.has(dateStr);

    if (isWorkingDay && !isHoliday) {
      if (validDates.has(dateStr)) {
        currentStreak++;
      } else {

        if (currentStreak > 0 || i > 0) break;
      }
    }
    d.setDate(d.getDate() - 1);
  }

  let longest = 0;
  let tempStreak = 0;
  const walk = new Date(earliestDate);
  const todayStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(new Date().getDate()).padStart(2, "0")}`;

  for (let i = 0; i < 2000; i++) {
    const dateStr = `${walk.getFullYear()}-${String(walk.getMonth() + 1).padStart(2, "0")}-${String(walk.getDate()).padStart(2, "0")}`;
    const dayName = DAY_NAMES[walk.getDay()];
    const isWorkingDay = workingDays.includes(dayName);
    const isHoliday = holidayDates.has(dateStr);

    if (isWorkingDay && !isHoliday) {
      if (validDates.has(dateStr)) {
        tempStreak++;
        if (tempStreak > longest) longest = tempStreak;
      } else {
        tempStreak = 0;
      }
    }

    if (dateStr === todayStr) break;
    walk.setDate(walk.getDate() + 1);
  }

  return { current: currentStreak, longest };
}

const labelStyle: React.CSSProperties = {
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: C.outerGreen,
  marginBottom: 4,
  display: "block",
};
const cardStyle: React.CSSProperties = {
  background: "#fff",
  borderRadius: 16,
  border: `1px solid ${C.border}`,
  overflow: "hidden",
  boxShadow: "0 1px 2px rgba(15,23,42,0.04), 0 8px 24px rgba(15,23,42,0.06)",
};
const sectionHeadStyle: React.CSSProperties = {
  padding: "14px 20px",
  borderBottom: `1px solid ${C.surface2}`,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
};
const inputStyle: React.CSSProperties = {
  padding: "8px 12px",
  borderRadius: 9,
  border: `1px solid ${C.border}`,
  background: "#fff",
  fontSize: "12px",
  color: "#000",
  fontFamily: "inherit",
  outline: "none",
};

const statusConfig = (s: AttendanceStatus) =>
  ({
    Present: {
      bg: "#E8F5E9",
      color: C.primary,
      border: "#A5D6A7",
      icon: UserCheck,
      label: "Present",
    },
    Late: {
      bg: "#FFFDE7",
      color: "#7A5C00",
      border: "#facc15",
      icon: Clock,
      label: "Late",
    },
    Absent: {
      bg: "#FFEBEE",
      color: C.red,
      border: "#EF9A9A",
      icon: UserX,
      label: "Absent",
    },
  })[s];

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  accent = false,
  highlight = false,
}: {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ElementType;
  accent?: boolean;
  highlight?: boolean;
}) {
  const border = highlight
    ? "rgba(220,38,38,0.2)"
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
        boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
      }}
    >
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          background: iconBg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={17} color={iconColor} strokeWidth={2} />
      </div>
      <div>
        <div
          style={{
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase" as const,
            color: C.outerGreen,
            marginBottom: 4,
          }}
        >
          {label}
        </div>
        <div
          style={{
            fontSize: 26,
            fontWeight: 700,
            color: C.primaryDark,
            lineHeight: 1,
            marginBottom: 3,
          }}
        >
          {value}
        </div>
        <div style={{ fontSize: 11, color: C.outerGreen }}>{sub}</div>
      </div>
    </div>
  );
}

function BarRow({
  label,
  value,
  pct,
  color,
}: {
  label: string;
  value: string;
  pct: number;
  color: string;
}) {
  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: 5,
        }}
      >
        <span style={{ fontSize: 12, color: C.primaryDark }}>{label}</span>
        <span style={{ fontSize: 12, fontWeight: 600, color }}>{value}</span>
      </div>
      <div
        style={{
          height: 6,
          background: C.surface2,
          borderRadius: 100,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${Math.min(pct, 100)}%`,
            background: color,
            borderRadius: 100,
            transition: "width 0.6s cubic-bezier(.16,1,.3,1)",
          }}
        />
      </div>
    </div>
  );
}

function MonthBar({
  month,
  count,
  max,
  active,
}: {
  month: string;
  count: number;
  max: number;
  active?: boolean;
}) {
  const pct = max > 0 ? (count / max) * 100 : 0;
  const color = pct >= 80 ? C.primary : pct >= 50 ? "#eab308" : C.red;
  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 6,
        opacity: active ? 1 : 0.7,
      }}
    >
      <span
        style={{
          fontSize: 10,
          color: active ? C.primaryDark : C.outerGreen,
          fontWeight: active ? 700 : 500,
        }}
      >
        {count}
      </span>
      <div
        style={{
          width: 26,
          height: 80,
          background: active ? "rgba(22,163,74,0.08)" : C.surface2,
          borderRadius: 8,
          display: "flex",
          alignItems: "flex-end",
          padding: 3,
          border: active ? `1px solid ${C.primary}` : "none",
        }}
      >
        <div
          style={{
            width: "100%",
            borderRadius: 6,
            background: color,
            height: `${pct}%`,
            transition: "height 0.6s cubic-bezier(.16,1,.3,1)",
          }}
        />
      </div>
      <span
        style={{
          fontSize: 10,
          fontWeight: active ? 800 : 600,
          color: active ? C.primary : C.primaryDark,
        }}
      >
        {month}
      </span>
    </div>
  );
}

function StreakRow({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "9px 13px",
        background: C.surface2,
        borderRadius: 9,
      }}
    >
      <span style={{ fontSize: 12, color: C.primaryDark }}>{label}</span>
      <span
        style={{
          fontSize: 13,
          fontWeight: 600,
          color: accent ? C.primary : C.primaryDark,
        }}
      >
        {value}
      </span>
    </div>
  );
}

function EmployeeSearchPanel({
  onSelect,
}: {
  onSelect: (staffId: string) => void;
}) {
  const [q, setQ] = useState("");
  const [genderFilter, setGenderFilter] = useState("all");
  const [stationFilter, setStationFilter] = useState("all");
  const [employees, setEmployees] = useState<EmployeeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        setError(false);
        const res = await fetch("/api/employees?fields=basic", {
          cache: "no-store",
        });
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
    return () => {
      active = false;
    };
  }, []);

  const results = useMemo(() => {
    const q2 = q.trim().toLowerCase();
    let list = employees;

    if (genderFilter !== "all") {
      list = list.filter(
        (e) => e.gender?.trim().toLowerCase() === genderFilter.toLowerCase(),
      );
    }

    if (stationFilter !== "all") {
      list = list.filter(
        (e) =>
          e.stationName?.trim().toLowerCase() === stationFilter.toLowerCase() ||
          getStationCode(e.stationName || "").toLowerCase() ===
            stationFilter.toLowerCase(),
      );
    }

    if (!q2) return list;
    return list.filter(
      (e) =>
        e.name.toLowerCase().includes(q2) ||
        e.staffId.toLowerCase().includes(q2) ||
        (e.departmentName && e.departmentName.toLowerCase().includes(q2)),
    );
  }, [q, employees, genderFilter, stationFilter]);

  if (!loading && employees.length === 0) {
    return (
      <div
        style={{
          background: "#fff",
          borderRadius: 14,
          border: `1px solid ${C.border}`,
          overflow: "hidden",
          boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
        }}
      >
        <div
          style={{
            padding: "16px 20px",
            borderBottom: `1px solid ${C.surface2}`,
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: C.surface2,
              border: `1px solid ${C.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Users size={14} color={C.primary} />
          </div>
          <div>
            <div
              style={{ fontWeight: 700, fontSize: 14, color: C.primaryDark }}
            >
              Select Employee
            </div>
            <div style={{ fontSize: 11, color: C.outerGreen, marginTop: 1 }}>
              Search by name, ID, or department
            </div>
          </div>
        </div>
        <div
          style={{
            padding: "48px 20px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 14,
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: C.surface2,
              border: `1px solid ${C.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <UserPlus size={24} color={C.outerGreen} />
          </div>
          <div>
            <div
              style={{
                fontSize: 14,
                fontWeight: 700,
                color: C.primaryDark,
                marginBottom: 6,
              }}
            >
              No employees registered yet
            </div>
            <div
              style={{
                fontSize: 12,
                color: C.outerGreen,
                lineHeight: 1.6,
                maxWidth: 320,
              }}
            >
              Once employees are added to the system, you can search for them
              here to view their full attendance history.
            </div>
          </div>
          <a
            href="/admin/employees"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "9px 18px",
              borderRadius: 9,
              background: C.primary,
              color: "#fff",
              fontSize: 12,
              fontWeight: 700,
              textDecoration: "none",
              fontFamily: "inherit",
            }}
          >
            <UserPlus size={13} /> Add first employee
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        background: "#fff",
        borderRadius: 14,
        border: `1px solid ${C.border}`,
        overflow: "hidden",
        boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
      }}
    >
      <div
        style={{
          padding: "16px 20px",
          borderBottom: `1px solid ${C.surface2}`,
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            background: C.surface2,
            border: `1px solid ${C.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Users size={14} color={C.primary} />
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, color: C.primaryDark }}>
            Select Employee
          </div>
          <div style={{ fontSize: 11, color: C.outerGreen, marginTop: 1 }}>
            Search by name, ID, or department
          </div>
        </div>
      </div>

      <div
        style={{
          padding: "14px 20px",
          borderBottom: `1px solid ${C.surface2}`,
        }}
      >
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
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search employees…"
            style={{
              ...inputStyle,
              paddingLeft: 32,
              width: "100%",
              boxSizing: "border-box",
            }}
          />
        </div>

        <div style={{ marginTop: 10, display: "flex", gap: 8 }}>
          <Dropdown<string>
            value={genderFilter}
            options={[
              { value: "all", label: "All Genders", icon: <Users size={13} /> },
              { value: "Male", label: "Male", icon: <User size={13} /> },
              { value: "Female", label: "Female", icon: <User size={13} /> },
            ]}
            onChange={setGenderFilter}
            size="sm"
            fullWidth
          />
          <Dropdown<string>
            value={stationFilter}
            options={[
              {
                value: "all",
                label: "All Stations",
                icon: <MapPin size={13} />,
              },
              ...DVLA_STATION.map((s) => ({
                value: s.code,
                label: s.name,
                icon: <MapPin size={13} />,
              })),
            ]}
            onChange={setStationFilter}
            size="sm"
            fullWidth
          />
        </div>
      </div>

      <div style={{ maxHeight: 340, overflowY: "auto" }}>
        {loading ? (
          <div
            style={{
              padding: "32px 20px",
              textAlign: "center",
              color: C.outerGreen,
              fontSize: 13,
            }}
          >
            Loading employees…
          </div>
        ) : error ? (
          <div
            style={{
              padding: "32px 20px",
              textAlign: "center",
              color: C.red,
              fontSize: 13,
            }}
          >
            Failed to load employees.
          </div>
        ) : results.length === 0 ? (
          <div
            style={{
              padding: "32px 20px",
              textAlign: "center",
              color: C.outerGreen,
              fontSize: 13,
            }}
          >
            No employees match your search.
          </div>
        ) : (
          results.map((emp) => (
            <button
              key={emp.staffId}
              type="button"
              onClick={() => onSelect(emp.staffId)}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = C.surface)
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.background = "transparent")
              }
              style={{
                width: "100%",
                border: "none",
                background: "transparent",
                padding: "12px 20px",
                display: "flex",
                alignItems: "center",
                gap: 12,
                cursor: "pointer",
                borderBottom: `1px solid ${C.surface2}`,
                textAlign: "left",
                fontFamily: "inherit",
                transition: "background 0.1s",
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  flexShrink: 0,
                  background: avatarColor(emp.staffId),
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {getInitials(emp.name)}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: C.primaryDark,
                  }}
                >
                  {emp.name}
                </div>
                <div
                  style={{ fontSize: 11, color: C.outerGreen, marginTop: 2 }}
                >
                  {emp.staffId} · {emp.departmentName} · {getStationCode(emp.stationName || "")}
                </div>
              </div>
              <ChevronRight size={14} color={C.outerGreen} />
            </button>
          ))
        )}
      </div>
    </div>
  );
}

export default function PersonnelHistoryPage({
  staffId: initialStaffId,
}: {
  staffId?: string;
}) {
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(
    initialStaffId ?? null,
  );
  const [logDateRange, setLogDateRange] = useState<DateRange | undefined>(
    undefined,
  );
  const [logStatus, setLogStatus] = useState<LogStatusValue>("all");
  const [showAllLogs, setShowAllLogs] = useState(false);
  const [qrEmp, setQrEmp] = useState<PersonnelRecord | null>(null);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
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

  const {
    data: historyData,
    error: historyError,
    isLoading: historyLoading,
  } = useSWR(
    selectedStaffId ? `/api/history?staffId=${selectedStaffId}` : null,
    fetcher,
  );

  const { data: settings } = useSWR<{ key: string; value: unknown }[]>(
    "/api/settings",
    fetcher,
  );
  const holidays = useMemo(() => {
    const h = settings?.find((s) => s.key === "org_holidays")?.value;
    if (typeof h === "string") {
      try {
        return JSON.parse(h);
      } catch {
        return [];
      }
    }
    return Array.isArray(h) ? h : [];
  }, [settings]);

  const workingDays = useMemo(() => {
    const wd = settings?.find((s) => s.key === "org_working_days")?.value;
    if (typeof wd === "string") {
      try {
        return JSON.parse(wd);
      } catch {
        return ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
      }
    }
    return Array.isArray(wd)
      ? wd
      : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  }, [settings]);

  const employee: PersonnelRecord | null = historyData?.employee ?? null;

  useEffect(() => {
    if (employee?.staffId && !selectedMonthKey) {
      const now = new Date();
      const nowKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

      const handle = requestAnimationFrame(() => {
        setSelectedMonthKey(nowKey);
      });
      return () => cancelAnimationFrame(handle);
    }
  }, [employee?.staffId, selectedMonthKey]);

  const logsList: AttendanceLog[] = useMemo(
    () =>
      (Array.isArray(historyData?.logs)
        ? (historyData.logs as ApiLogRow[])
        : []
      ).map((row) => ({
        id: row.id ?? "",
        date: row.date ?? "",
        checkIn: row.checkIn ?? "",
        status: normalizeStatus(row.status),
        ipAddress: row.ipAddress ?? "",
        device: row.device ?? "",
      })),
    [historyData],
  );

  const apiStats: ApiStats | null = historyData?.stats ?? null;
  const fetchError = Boolean(historyError) || Boolean(historyData?.error);
  const streaks = useMemo(
    () => computeStreaks(logsList, holidays, workingDays),
    [logsList, holidays, workingDays],
  );
  const mostCommonWindow = useMemo(
    () => computeMostCommonWindow(logsList),
    [logsList],
  );

  const filteredLogs = useMemo(
    () =>
      logsList.filter((log) => {
        const matchStatus = logStatus === "all" || log.status === logStatus;
        let matchDate = true;
        if (logDateRange?.from) {
          const d = logDateRange.from;
          const sel = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          const l = new Date(log.date);
          const logD = `${l.getFullYear()}-${String(l.getMonth() + 1).padStart(2, "0")}-${String(l.getDate()).padStart(2, "0")}`;
          matchDate = sel === logD;
        }
        return matchStatus && matchDate;
      }),
    [logsList, logStatus, logDateRange],
  );

  const visibleLogs = showAllLogs ? filteredLogs : filteredLogs.slice(0, 8);

  const displayedMonths = useMemo(() => {
    if (
      !apiStats?.monthlyBreakdown ||
      !selectedMonthKey ||
      !employee?.startDate
    )
      return [];

    const startD = new Date(employee.startDate);
    const [selY, selM] = selectedMonthKey.split("-").map(Number);
    const selD = new Date(selY, selM - 1, 1);

    const monthsDiff =
      (selD.getFullYear() - startD.getFullYear()) * 12 +
      (selD.getMonth() - startD.getMonth());


    const pageIndex = Math.max(0, Math.floor(monthsDiff / 6));

    const windowStartD = new Date(
      startD.getFullYear(),
      startD.getMonth() + pageIndex * 6,
      1,
    );

    const result = [];
    for (let i = 0; i < 6; i++) {
      const d = new Date(
        windowStartD.getFullYear(),
        windowStartD.getMonth() + i,
        1,
      );
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const existing = apiStats.monthlyBreakdown.find(
        (m) => m.monthKey === key,
      );

      result.push({
        monthKey: key,
        month: d.toLocaleDateString("en-GB", { month: "short" }),
        count: existing?.count ?? 0,
        total: existing?.total ?? 0,
        isCurrentSelection: key === selectedMonthKey,
      });
    }
    return result;
  }, [apiStats, selectedMonthKey, employee]);

  const maxMonthCount = useMemo(
    () => Math.max(...displayedMonths.map((m) => m.count), 1),
    [displayedMonths],
  );

  const monthOptions = useMemo(() => {
    if (!employee?.startDate) return [];

    const startD = new Date(employee.startDate);
    const now = new Date();
    const options = [];

    const current = new Date(startD.getFullYear(), startD.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1); // Go slightly past now to include current month

    while (current < end) {
      const key = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}`;
      options.push({
        value: key,
        label: current.toLocaleDateString("en-GB", {
          month: "long",
          year: "numeric",
        }),
        icon: <CalendarDays size={13} />,
      });
      current.setMonth(current.getMonth() + 1);
    }

    return options.reverse(); // Newest first
  }, [employee]);

  const exportRows = logsList.map((log) => ({
    Name: employee?.name || "—",
    EmployeeID: employee?.staffId || "—",
    Date: log.date,
    Station: employee?.stationName || "—",
    CheckIn: formatTime12h(log.checkIn),
    CheckOut: log.checkOut ? formatTime12h(log.checkOut) : "—",
    Status: log.status,
    IP: cleanIp(log.ipAddress),
    Device: formatDevice(log.device),
  }));

  const resetToSearch = () => {
    setSelectedStaffId(null);
    setLogDateRange(undefined);
    setLogStatus("all");
    setShowAllLogs(false);
  };

  const handleExport = () => {
    downloadXlsx(
      exportRows,
      `${employee?.staffId}-history.xlsx`,
      "Attendance History",
    );
    notify("Attendance history exported successfully.", "success");
  };

  if (!selectedStaffId) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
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
              <Users size={16} color={C.primary} />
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
              Personnel History
            </h1>
          </div>
          <p style={{ fontSize: 12, color: C.outerGreen, margin: 0 }}>
            Search for an employee to view their full attendance history and
            profile.
          </p>
        </div>
        <EmployeeSearchPanel onSelect={setSelectedStaffId} />
      </div>
    );
  }

  if (historyLoading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 260,
          color: C.outerGreen,
          fontSize: 13,
        }}
      >
        Loading personnel details…
      </div>
    );
  }

  if (fetchError || !employee) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 260,
          gap: 12,
        }}
      >
        <XCircle size={32} color={C.red} />
        <span style={{ fontSize: 14, color: C.primaryDark, fontWeight: 600 }}>
          {fetchError
            ? "Failed to load personnel data."
            : "Personnel not found."}
        </span>
        <button
          type="button"
          onClick={resetToSearch}
          style={{
            padding: "8px 18px",
            borderRadius: 9,
            border: `1px solid ${C.border}`,
            background: "#fff",
            color: C.primaryDark,
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          Back to search
        </button>
      </div>
    );
  }


  const initials = getInitials(employee.name);
  const stats = apiStats;

  return (
    <>
      <style>{`
        .ph-row { transition: background 0.12s; }
        .ph-row:hover td { background: ${C.surface} !important; }
        .search-input-header:focus { border-color: ${C.primary} !important; box-shadow: 0 0 0 3px rgba(22,163,74,0.12); }
        
        @media (max-width: 1024px) {
          .page-header {
            flex-direction: column !important;
            align-items: stretch !important;
            gap: 20px !important;
          }
          .header-info {
            width: 100%;
          }
          .header-actions {
            width: 100%;
            display: grid !important;
            grid-template-columns: 1fr 1fr;
            gap: 10px !important;
          }
          .header-actions > div, .header-actions button {
            width: 100% !important;
          }
          .header-actions input {
            width: 100% !important;
          }
          .banner-container {
            flex-direction: column !important;
            align-items: stretch !important;
          }
          .banner-stats {
            display: grid !important;
            grid-template-columns: 1fr 1fr 1fr;
            gap: 8px !important;
          }
          .banner-stats > div {
            width: 100% !important;
            padding: 10px 4px !important;
          }
        }

        @media (max-width: 640px) {
          .header-actions {
            grid-template-columns: 1fr;
          }
          .banner-stats {
            grid-template-columns: 1fr;
          }
          .stats-grid {
            grid-template-columns: 1fr !important;
          }
          .charts-grid {
             grid-template-columns: 1fr !important;
           }
           .profile-streak-grid {
             grid-template-columns: 1fr !important;
           }
           .history-main-grid {
             grid-template-columns: 1fr !important;
           }
        }
      `}</style>

      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        {}
        <div
          className="page-header"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 14,
          }}
        >
          <div
            className="header-info"
            style={{ display: "flex", alignItems: "center", gap: 14 }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 14,
                flexShrink: 0,
                background: avatarColor(employee.staffId),
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 17,
                fontWeight: 700,
              }}
            >
              {initials}
            </div>
            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 9,
                  marginBottom: 4,
                }}
              >
                <h1
                  style={{
                    fontSize: 22,
                    fontWeight: 800,
                    color: C.primaryDark,
                    margin: 0,
                    letterSpacing: "-0.03em",
                  }}
                >
                  {employee.name}
                </h1>
              </div>
              <p style={{ fontSize: 12, color: C.outerGreen, margin: 0 }}>
                {employee.staffId} · {employee.departmentName}
              </p>
            </div>
          </div>
          <div
            className="header-actions"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              flexWrap: "wrap",
            }}
          >
            <div style={{ position: "relative" }}>
              <Search
                size={14}
                color={C.outerGreen}
                style={{
                  position: "absolute",
                  left: 12,
                  top: "50%",
                  transform: "translateY(-50%)",
                  pointerEvents: "none",
                }}
              />
              <input
                className="search-input-header"
                readOnly
                onClick={resetToSearch}
                defaultValue={employee.name}
                placeholder="Search employees…"
                style={{
                  ...inputStyle,
                  paddingLeft: 36,
                  paddingTop: 10,
                  paddingBottom: 10,
                  width: 240,
                  fontSize: 13,
                  cursor: "pointer",
                  boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
                  transition: "border-color 0.15s, box-shadow 0.15s",
                }}
              />
            </div>
            <button
              type="button"
              onClick={handleExport}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                padding: "10px 16px",
                borderRadius: 9,
                cursor: "pointer",
                border: `1px solid ${C.border}`,
                background: "#fff",
                color: C.primaryDark,
                fontSize: 13,
                fontWeight: 600,
                fontFamily: "inherit",
                boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
              }}
            >
              <Download size={14} /> Export Excel
            </button>
            <button
              type="button"
              onClick={() => setQrEmp(employee)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                padding: "10px 16px",
                borderRadius: 9,
                border: "none",
                background: C.primary,
                color: "#fff",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              <QrCode size={14} /> View QR
            </button>
          </div>
        </div>

        {qrEmp && <QRModal emp={qrEmp} onClose={() => setQrEmp(null)} />}

        {}
        <div
          className="stats-grid"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 12,
          }}
        >
          <StatCard
            label="Total days"
            value={stats?.totalDays ?? 0}
            sub={`Since ${formatDate(employee.startDate)}`}
            icon={CalendarDays}
          />
          <StatCard
            label="Present"
            value={stats?.present ?? 0}
            sub={`${stats?.attendanceRate ?? 0}% attendance rate`}
            icon={UserCheck}
            accent
          />
          <StatCard
            label="Late arrivals"
            value={stats?.late ?? 0}
            sub="After 8:15 am cutoff"
            icon={Clock}
          />
          <StatCard
            label="Absent"
            value={stats?.absent ?? 0}
            sub="No scan recorded"
            icon={UserX}
            highlight
          />
        </div>

        {}
        <div
          className="banner-container"
          style={{
            background: "#fff",
            borderRadius: 14,
            padding: "15px 20px",
            border: `1px solid ${C.surface2}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 13 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 11,
                background: "rgba(22,163,74,0.1)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <TrendingUp size={18} color={C.primary} />
            </div>
            <div>
              <div
                style={{
                  color: C.outerGreen,
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase" as const,
                }}
              >
                Attendance Rate
              </div>
              <div
                style={{
                  color: C.primaryDark,
                  fontSize: 17,
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                }}
              >
                {stats?.attendanceRate ?? 0}% —{" "}
                {(stats?.present ?? 0) + (stats?.late ?? 0)} of{" "}
                {stats?.totalDays ?? 0} days checked in
              </div>
            </div>
          </div>
          <div className="banner-stats" style={{ display: "flex", gap: 7 }}>
            {[
              {
                label: "On time",
                val: `${stats?.punctualityRate ?? 0}%`,
                color: C.primary,
              },
              {
                label: "Late",
                val: `${stats?.late ?? 0} days`,
                color: "#b45309",
              },
              {
                label: "Absent",
                val: `${stats?.absent ?? 0} days`,
                color: C.red,
              },
            ].map(({ label, val, color }) => (
              <div
                key={label}
                style={{
                  padding: "7px 14px",
                  borderRadius: 9,
                  background: C.surface2,
                  border: `1px solid ${C.border}`,
                  textAlign: "center",
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color }}>
                  {val}
                </div>
                <div
                  style={{ fontSize: 10, color: C.outerGreen, marginTop: 1 }}
                >
                  {label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {}
        <div
          className="charts-grid"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 14,
          }}
        >
          <div style={cardStyle}>
            <div style={sectionHeadStyle}>
              <div>
                <h2
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: C.primaryDark,
                    margin: 0,
                  }}
                >
                  Monthly attendance
                </h2>
                <p
                  style={{
                    fontSize: 11,
                    color: C.outerGreen,
                    margin: "3px 0 0",
                  }}
                >
                  6-month window based on selection
                </p>
              </div>
              <div style={{ width: 170 }}>
                <Dropdown
                  value={selectedMonthKey || ""}
                  options={monthOptions}
                  onChange={setSelectedMonthKey}
                  size="sm"
                  align="right"
                  placeholder="Select month…"
                />
              </div>
            </div>
            <div style={{ padding: "18px 20px" }}>
              {displayedMonths.length === 0 ? (
                <div
                  style={{
                    textAlign: "center",
                    color: C.outerGreen,
                    fontSize: 12,
                    padding: "32px 0",
                  }}
                >
                  No monthly data yet.
                </div>
              ) : (
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-end",
                    justifyContent: "space-around",
                    background: C.surface,
                    borderRadius: 12,
                    padding: "18px 14px",
                    gap: 6,
                  }}
                >
                  {displayedMonths.map((m) => (
                    <MonthBar
                      key={m.monthKey}
                      month={m.month}
                      count={m.count}
                      max={maxMonthCount}
                      active={m.isCurrentSelection}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
          <div style={cardStyle}>
            <div style={sectionHeadStyle}>
              <h2
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: C.primaryDark,
                  margin: 0,
                }}
              >
                Performance
              </h2>
            </div>
            <div
              style={{
                padding: "16px 20px",
                display: "flex",
                flexDirection: "column",
                gap: 14,
              }}
            >
              <BarRow
                label="Punctuality rate"
                value={`${stats?.punctualityRate ?? 0}%`}
                pct={stats?.punctualityRate ?? 0}
                color={C.primary}
              />
              <BarRow
                label="Attendance rate"
                value={`${stats?.attendanceRate ?? 0}%`}
                pct={stats?.attendanceRate ?? 0}
                color={C.primary}
              />
              <BarRow
                label="Avg check-in"
                value={formatTime12h(stats?.avgCheckIn)}
                pct={
                  stats?.avgCheckInMinutes
                    ? Math.max(
                        0,
                        100 - ((stats.avgCheckInMinutes - 420) / 180) * 100,
                      )
                    : 0
                }
                color={C.outerGreen}
              />
              <BarRow
                label="Avg check-out"
                value={formatTime12h(stats?.avgCheckOut)}
                pct={
                  stats?.avgCheckOutMinutes
                    ? Math.min(
                        100,
                        Math.max(0, ((stats.avgCheckOutMinutes - 900) / 180) * 100),
                      )
                    : 0
                }
                color={C.outerGreen}
              />
              <BarRow
                label="Late rate"
                value={`${stats && stats.totalDays > 0 ? Math.round((stats.late / stats.totalDays) * 100) : 0}%`}
                pct={
                  stats && stats.totalDays > 0
                    ? (stats.late / stats.totalDays) * 100
                    : 0
                }
                color="#eab308"
              />
              <BarRow
                label="Absence rate"
                value={`${stats && stats.totalDays > 0 ? Math.round((stats.absent / stats.totalDays) * 100) : 0}%`}
                pct={
                  stats && stats.totalDays > 0
                    ? (stats.absent / stats.totalDays) * 100
                    : 0
                }
                color={C.red}
              />
            </div>
          </div>
        </div>

        {}
        <div
          className="profile-streak-grid"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: 14,
          }}
        >
          <div style={cardStyle}>
            <div style={sectionHeadStyle}>
              <h2
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: C.primaryDark,
                  margin: 0,
                }}
              >
                Personnel profile
              </h2>
            </div>
            <div
              style={{
                padding: "16px 20px",
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 16,
              }}
            >
              {[
                { label: "Full name", value: employee.name },
                { label: "NSS ID", value: employee.staffId },
                { label: "Department", value: employee.departmentName ?? "—" },
                { label: "Station", value: employee.stationName ?? "—" },
                { label: "Gender", value: employee.gender ?? "—" },
                {
                  label: "Email",
                  value: employee.email ?? "—",
                  icon: <Mail size={11} color={C.outerGreen} />,
                },
                {
                  label: "Phone",
                  value: employee.phone ?? "—",
                  icon: <Phone size={11} color={C.outerGreen} />,
                },
                {
                  label: "Start date",
                  value: formatDate(employee.startDate),
                  icon: <CalendarDays size={11} color={C.outerGreen} />,
                },
                {
                  label: "End date",
                  value: formatDate(employee.endDate),
                  icon: <CalendarDays size={11} color={C.outerGreen} />,
                },
                {
                  label: "Service period",
                  value: `${employee.serviceMonths ?? 0} months`,
                },
              ].map((field) => (
                <div key={field.label}>
                  <span style={labelStyle}>{field.label}</span>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 5,
                      fontSize: 12,
                      fontWeight: 500,
                      color: C.primaryDark,
                    }}
                  >
                    {field.icon}
                    {field.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div style={cardStyle}>
            <div style={sectionHeadStyle}>
              <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <Flame size={14} color={C.primary} />
                <h2
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: C.primaryDark,
                    margin: 0,
                  }}
                >
                  Streak & patterns
                </h2>
              </div>
            </div>
            <div
              style={{
                padding: "14px 20px",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              <StreakRow
                label="Current streak"
                value={`${streaks.current} days`}
                accent
              />
              <StreakRow
                label="Longest streak"
                value={`${streaks.longest} days`}
                accent
              />
              <StreakRow label="Most common window" value={mostCommonWindow} />
              <StreakRow
                label="Earliest ever"
                value={formatTime12h(stats?.earliestCheckIn)}
              />
              <StreakRow
                label="Latest ever"
                value={formatTime12h(stats?.latestCheckIn)}
              />
            </div>
          </div>
        </div>

        {}
        <div style={cardStyle}>
          <div style={sectionHeadStyle}>
            <div>
              <h2
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: C.primaryDark,
                  margin: 0,
                }}
              >
                Attendance log
              </h2>
              <p
                style={{ fontSize: 11, color: C.outerGreen, margin: "3px 0 0" }}
              >
                Full scan history for this personnel
              </p>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <div style={{ width: 170 }}>
                <DateRangePicker
                  value={logDateRange ?? null}
                  onChange={setLogDateRange}
                  mode="single"
                  placeholder="Filter by date…"
                  align="left"
                />
              </div>
              <Dropdown
                value={logStatus}
                options={LOG_STATUS_OPTS.map((o) => ({
                  ...o,
                  icon: <o.icon size={13} />,
                }))}
                onChange={(v) => setLogStatus(v as LogStatusValue)}
                icon={<SlidersHorizontal size={13} />}
                size="sm"
                align="right"
              />
              <span style={{ fontSize: 11, color: C.outerGreen }}>
                {filteredLogs.length} record
                {filteredLogs.length !== 1 ? "s" : ""}
              </span>
            </div>
          </div>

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
                    "Date",
                    "Station",
                    "Check-In",
                    "Check-Out",
                    "Status",
                    "IP Address",
                    "Device",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "10px 16px",
                        textAlign: "left",
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: "0.10em",
                        textTransform: "uppercase" as const,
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
                {visibleLogs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      style={{
                        textAlign: "center",
                        padding: "40px 20px",
                        color: C.outerGreen,
                        fontSize: 13,
                      }}
                    >
                      No records match the current filters.
                    </td>
                  </tr>
                ) : (
                  visibleLogs.map((log, i) => {
                    const s = statusConfig(log.status);
                    const StatusIcon = s.icon;
                    const deviceType = getDeviceIcon(log.device);
                    const DeviceIcon =
                      deviceType === "tablet"
                        ? Tablet
                        : deviceType === "mobile"
                          ? Smartphone
                          : Monitor;
                    return (
                      <tr
                        key={log.id}
                        className="ph-row"
                        style={{
                          borderBottom:
                            i < visibleLogs.length - 1
                              ? `1px solid ${C.surface2}`
                              : "none",
                        }}
                      >
                        <td
                          style={{
                            padding: "12px 16px",
                            color: C.primaryDark,
                            fontWeight: 500,
                          }}
                        >
                          {formatDate(log.date)}
                        </td>
                        <td style={{ padding: "12px 16px" }}>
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
                            title={employee.stationName}
                          >
                            <MapPin size={10} color={C.outerGreen} />{" "}
                            {getStationCode(employee.stationName || "")}
                          </span>
                        </td>
                        <td style={{ padding: "12px 16px" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 5,
                            }}
                          >
                            <Clock size={12} color={C.outerGreen} />
                            <span
                              style={{ color: C.primaryDark, fontWeight: 500 }}
                            >
                              {formatTime12h(log.checkIn)}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: "12px 16px" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 5,
                            }}
                          >
                            <Clock size={12} color={C.outerGreen} />
                            <span
                              style={{ color: C.primaryDark, fontWeight: 500 }}
                            >
                              {log.checkOut ? formatTime12h(log.checkOut) : "—"}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: "12px 16px" }}>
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
                            <StatusIcon size={11} strokeWidth={2.5} />
                            {s.label}
                          </span>
                        </td>
                        <td style={{ padding: "12px 16px" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 5,
                            }}
                          >
                            <Wifi size={11} color={C.outerGreen} />
                            <span
                              style={{
                                fontFamily: "monospace",
                                fontSize: 11,
                                color: C.outerGreen,
                              }}
                            >
                              {cleanIp(log.ipAddress)}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: "12px 16px" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <DeviceIcon size={12} color={C.outerGreen} />
                            <span
                              style={{
                                fontSize: 11,
                                color: C.primaryDark,
                                fontWeight: 500,
                              }}
                            >
                              {formatDevice(log.device)}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {filteredLogs.length > 8 && (
            <div
              style={{
                padding: "12px 20px",
                borderTop: `1px solid ${C.surface2}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <span style={{ fontSize: 11, color: C.outerGreen }}>
                Showing {visibleLogs.length} of {filteredLogs.length} records
              </span>
              <button
                type="button"
                onClick={() => setShowAllLogs(!showAllLogs)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  background: "none",
                  border: "none",
                  color: C.primary,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                {showAllLogs ? "Show less" : "Show all"}{" "}
                <ChevronRight size={13} />
              </button>
            </div>
          )}
        </div>

        {}
        <div
          style={{
            padding: "12px 18px",
            borderRadius: 12,
            background: "#fff",
            border: `1px solid ${C.surface2}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Shield size={12} color={C.outerGreen} />
            <span style={{ fontSize: 11, color: C.outerGreen }}>
              All scan data is tokenized — no raw personal data is stored in QR
              payloads.
            </span>
          </div>
          <span
            style={{ fontSize: 11, color: C.outerGreen, whiteSpace: "nowrap" }}
          >
            Last scan:{" "}
            {logsList[0]
              ? `${formatDate(logsList[0].date)} at ${formatTime12h(logsList[0].checkIn)}`
              : "—"}
          </span>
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
      `}</style>
    </>
  );
}
