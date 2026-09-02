"use client";

import { useMemo, useState } from "react";
import { type ElementType } from "react";
import {
  CalendarDays,
  Search,
  Building2,
  Download,
  SlidersHorizontal,
  Clock,
  Trash2,
  Monitor,
  Smartphone,
  Wifi,
  UserX,
  UserCheck,
  Tablet,
  User,
  Users,
  CheckCircle2,
  AlertTriangle,
  MapPin,
} from "lucide-react";
import { downloadXlsx } from "../../utils/export";
import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";
import { Dropdown } from "@/components/dropdown";
import { DateRangePicker, type DateRange } from "@/components/datepicker";
import { format } from "date-fns";
import { formatTime12h } from "@/lib/timeUtils";
import { useSWRConfig } from "swr";
import { avatarColor, getInitials } from "@/lib/avatar";
import { C } from "@/lib/colors";
import { DVLA_DEPARTMENT } from "@/lib/dvlaDepartment";
import { DVLA_STATION } from "@/lib/dvlaStation";

type AttendanceStatus = "Present" | "Late" | "Absent";

type AttendanceRow = {
  staffId: string;
  name: string;
  department: string;
  station: string;
  gender: string;
  date: string;
  checkIn: string;
  checkOut?: string | null;
  status: AttendanceStatus;
  ipAddress: string;
  device: string;
  avatar: string;
  id: string;
};

function getDeptCode(name: string): string {
  if (!name) return "—";
  const dept = (DVLA_DEPARTMENT as { name: string; code: string }[]).find(
    (d) => d.name.toLowerCase() === name.toLowerCase(),
  );
  return dept ? dept.code : name;
}

function getStationCode(name: string): string {
  if (!name) return "—";
  const station = (DVLA_STATION as { name: string; code: string }[]).find(
    (s) =>
      s.name.toLowerCase() === name.toLowerCase() ||
      s.code.toLowerCase() === name.toLowerCase(),
  );
  return station ? station.code : name;
}

function formatDevice(ua: string | undefined): string {
  if (!ua || ua === "—" || ua.toLowerCase() === "unknown") return "—";
  const s = ua.toLowerCase();
  let os = "";
  if (s.includes("windows nt 10")) os = "Win 10";
  else if (s.includes("windows nt 11")) os = "Win 11";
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
    if (match) model = `iOS ${match[1].replace(/_/g, ".")}`;
  } else if (s.includes("android")) {
    const match = ua.match(/Android [\d.]+; ([^;)]+)/);
    if (match && !match[1].includes("Build")) model = match[1].trim();
  }

  const parts = [browser, model || os].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Unknown";
}

const cleanIp = (value: string | undefined) => {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return "—";
  const normalized = trimmed.replace(/^::ffff:/i, "");
  if (normalized.toLowerCase() === "unknown") return "—";
  return normalized;
};

function getDeviceIcon(
  ua: string | undefined,
): "mobile" | "tablet" | "desktop" {
  if (!ua) return "desktop";
  const s = ua.toLowerCase();
  const isTablet = /ipad|tablet|kindle|playbook/.test(s);
  const isMobile =
    /mobile|android(?!.*tablet)|iphone|ipod|blackberry|windows phone/.test(s);
  return isTablet ? "tablet" : isMobile ? "mobile" : "desktop";
}

function formatDate(raw: string) {
  const d = new Date(raw.includes("T") ? raw : `${raw}T00:00:00`);
  if (isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "2-digit",
  });
}

function DeleteModal({
  record,
  onConfirm,
  onCancel,
}: {
  record: AttendanceRow;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      onClick={onCancel}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(15,23,42,0.55)",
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
          borderRadius: 20,
          padding: 28,
          width: "100%",
          maxWidth: 320,
          boxShadow: "0 24px 64px rgba(0,0,0,0.18)",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: "#fef2f2",
              border: "1px solid rgba(220,38,38,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 14px",
            }}
          >
            <Trash2 size={18} color={C.red} />
          </div>
          <div
            style={{
              fontWeight: 700,
              fontSize: 14,
              color: C.primaryDark,
              marginBottom: 8,
            }}
          >
            Delete Attendance?
          </div>
          <div
            style={{
              fontSize: 12,
              color: C.outerGreen,
              marginBottom: 22,
              lineHeight: 1.55,
            }}
          >
            Remove check-in for <strong>{record.name}</strong> on {record.date}?
            This cannot be undone.
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="button"
              onClick={onCancel}
              style={{
                flex: 1,
                padding: "9px",
                borderRadius: 9,
                border: `1px solid ${C.border}`,
                background: "#fff",
                color: C.primaryDark,
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              style={{
                flex: 1,
                padding: "9px",
                borderRadius: 9,
                border: "none",
                background: C.red,
                color: "#fff",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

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
      border: C.golden,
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

function FilterField({
  label,
  children,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span
        style={{
          fontSize: 9,
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: C.outerGreen,
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </span>
      {children}
    </div>
  );
}

const STATUS_OPTIONS: {
  value: AttendanceStatus | "all";
  label: string;
  icon: ElementType;
}[] = [
  { value: "all", label: "All Statuses", icon: SlidersHorizontal },
  { value: "Present", label: "Present", icon: UserCheck },
  { value: "Late", label: "Late", icon: Clock },
  { value: "Absent", label: "Absent", icon: UserX },
];

/* Shared cell style */
const td: React.CSSProperties = {
  padding: "10px 10px",
  verticalAlign: "middle",
  overflow: "hidden",
};

/* Text truncation helper */
const clamp: React.CSSProperties = {
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  display: "block",
};

export default function AttendancePage() {
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: new Date(),
    to: undefined,
  });
  const [department, setDepartment] = useState("all");
  const [station, setStation] = useState("all");
  const [gender, setGender] = useState("all");
  const [employeeQuery, setQuery] = useState("");
  const [statusFilter, setStatus] = useState<AttendanceStatus | "all">("all");
  const [deleting, setDeleting] = useState<AttendanceRow | null>(null);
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

  const { mutate } = useSWRConfig();

  const dateParam = dateRange?.from
    ? format(dateRange.from, "yyyy-MM-dd")
    : format(new Date(), "yyyy-MM-dd");

  const { data: rows } = useSWR<AttendanceRow[]>(
    `/api/attendance?date=${dateParam}`,
    fetcher,
  );
  const safeRows = useMemo(() => (Array.isArray(rows) ? rows : []), [rows]);

  const allDeptNames = useMemo(() => {
    const fromData = Array.from(new Set(safeRows.map((r) => r.department)));
    const fromStatic = (DVLA_DEPARTMENT as (string | { name: string })[]).map(
      (d) => (typeof d === "string" ? d : d.name),
    );
    return Array.from(new Set([...fromStatic, ...fromData]))
      .filter(Boolean)
      .sort();
  }, [safeRows]);

  const deptOptions = useMemo(
    () => [
      { value: "all", label: "All Depts", icon: <Building2 size={13} /> },
      ...allDeptNames.map((d) => ({
        value: d,
        label: d,
        icon: <Building2 size={13} />,
      })),
    ],
    [allDeptNames],
  );

  const stationOptions = useMemo(
    () => [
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
    ],
    [],
  );

  const filtered = useMemo(
    () =>
      safeRows.filter((row) => {
        const matchDept =
          department === "all" ||
          row.department?.trim().toLowerCase() ===
            department.trim().toLowerCase();
        const matchStation =
          station === "all" ||
          row.station?.trim().toLowerCase() === station.toLowerCase() ||
          getStationCode(row.station).toLowerCase() === station.toLowerCase();
        const matchGender =
          gender === "all" ||
          row.gender?.trim().toLowerCase() === gender.trim().toLowerCase();
        const matchQuery =
          !employeeQuery.trim() ||
          row.name.toLowerCase().includes(employeeQuery.toLowerCase()) ||
          row.staffId.toLowerCase().includes(employeeQuery.toLowerCase());
        const matchStatus =
          statusFilter === "all" || row.status?.trim() === statusFilter.trim();
        return (
          matchDept && matchStation && matchGender && matchQuery && matchStatus
        );
      }),
    [safeRows, department, station, gender, employeeQuery, statusFilter],
  );

  const exportRows = filtered.map((row) => ({
    Date: row.date,
    StaffId: row.staffId,
    Name: row.name,
    Department: row.department,
    Station: row.station,
    Status: row.status,
    CheckIn: formatTime12h(row.checkIn),
    CheckOut: row.checkOut ? formatTime12h(row.checkOut) : "—",
    IP: cleanIp(row.ipAddress),
    Device: formatDevice(row.device),
  }));

  const handleExport = () => {
    downloadXlsx(exportRows, `attendance-${dateParam}.xlsx`, "Attendance Logs");
    notify("Attendance logs exported successfully.", "success");
  };

  async function handleConfirmDelete() {
    if (!deleting) return;
    try {
      const res = await fetch("/api/attendance", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: deleting.id,
          employeeName: deleting.name,
          staffId: deleting.staffId,
          date: deleting.date,
        }),
      });
      if (!res.ok) throw new Error("Delete failed");
      mutate("/api/attendance/summary");
      mutate(
        (key: unknown) =>
          typeof key === "string" && key.startsWith("/api/attendance?"),
      );
      notify("Attendance log deleted successfully.", "success");
    } catch (e) {
      console.error("Delete error", e);
      notify("Failed to delete attendance log.", "warning");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {deleting && (
        <DeleteModal
          record={deleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}

      {/* ── Page header ── */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 4,
            }}
          >
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                background: C.surface2,
                border: `1px solid ${C.border}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <CalendarDays size={14} color={C.primary} />
            </div>
            <h1
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: C.primaryDark,
                margin: 0,
                letterSpacing: "-0.02em",
              }}
            >
              Attendance Logs
            </h1>
          </div>
          <p style={{ fontSize: 12, color: C.outerGreen, margin: 0 }}>
            Review, filter, and manage attendance records captured via QR scans.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "8px 14px",
            borderRadius: 9,
            cursor: "pointer",
            border: `1px solid ${C.border}`,
            background: "#fff",
            color: C.primaryDark,
            fontSize: 12,
            fontWeight: 600,
            whiteSpace: "nowrap",
          }}
        >
          <Download size={13} /> Export Excel
        </button>
      </div>

      {/* ── Card ── */}
      <div
        style={{
          background: "#fff",
          borderRadius: 16,
          border: `1px solid ${C.border}`,
          overflow: "hidden",
        }}
      >
        {/* ── Filter bar — CSS grid, single row, no overflow ── */}
        <div
          style={{
            padding: "14px 20px",
            borderBottom: `1px solid ${C.surface2}`,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
            gap: 12,
            alignItems: "end",
          }}
        >
          <FilterField label="Date">
            <DateRangePicker
              value={dateRange}
              onChange={setDateRange}
              mode="single"
              placeholder="Pick date..."
              align="left"
            />
          </FilterField>

          <FilterField label="Department">
            <Dropdown<string>
              value={department}
              options={deptOptions}
              onChange={setDepartment}
              icon={<Building2 size={12} />}
              size="md"
              fullWidth
              searchable
            />
          </FilterField>

          <FilterField label="Station">
            <Dropdown<string>
              value={station}
              options={stationOptions}
              onChange={setStation}
              icon={<MapPin size={12} />}
              size="md"
              fullWidth
              searchable
            />
          </FilterField>

          <FilterField label="Gender">
            <Dropdown<string>
              value={gender}
              options={[
                {
                  value: "all",
                  label: "All Genders",
                  icon: <Users size={12} />,
                },
                { value: "Male", label: "Male", icon: <User size={12} /> },
                { value: "Female", label: "Female", icon: <User size={12} /> },
              ]}
              onChange={setGender}
              icon={<User size={12} />}
              size="md"
              fullWidth
            />
          </FilterField>

          <FilterField label="Status">
            <Dropdown<AttendanceStatus | "all">
              value={statusFilter}
              options={STATUS_OPTIONS.map((o) => ({
                ...o,
                icon: <o.icon size={12} />,
              }))}
              onChange={setStatus}
              icon={<SlidersHorizontal size={12} />}
              size="md"
              fullWidth
            />
          </FilterField>

          <FilterField
            label={
              <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                Employee
                <span
                  style={{
                    fontSize: 9,
                    color: C.outerGreen,
                    textTransform: "none",
                    fontWeight: 500,
                    opacity: 0.8,
                  }}
                >
                  ({filtered.length} record{filtered.length !== 1 ? "s" : ""})
                </span>
              </span>
            }
          >
            <div style={{ position: "relative" }}>
              <Search
                size={12}
                color={C.outerGreen}
                style={{
                  position: "absolute",
                  left: 9,
                  top: "50%",
                  transform: "translateY(-50%)",
                  pointerEvents: "none",
                }}
              />
              <input
                type="text"
                value={employeeQuery}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name or ID…"
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  height: 34,
                  padding: "0 10px 0 28px",
                  borderRadius: 9,
                  border: `1px solid ${C.border}`,
                  background: "#fff",
                  fontSize: 12,
                  color: "#000",
                  fontFamily: "inherit",
                  outline: "none",
                }}
              />
            </div>
          </FilterField>
        </div>

        {/* ── Table: tableLayout fixed + % widths = no horizontal scroll ── */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 12,
            tableLayout: "fixed",
          }}
        >
          <colgroup>
            <col style={{ width: "17%" }} /> {/* Employee   */}
            <col style={{ width: "9%" }} /> {/* Dept       */}
            <col style={{ width: "10%" }} /> {/* Station    */}
            <col style={{ width: "9%" }} /> {/* Date       */}
            <col style={{ width: "8%" }} /> {/* Check-In   */}
            <col style={{ width: "8%" }} /> {/* Check-Out  */}
            <col style={{ width: "9%" }} /> {/* Status     */}
            <col style={{ width: "11%" }} /> {/* IP         */}
            <col style={{ width: "14%" }} /> {/* Device     */}
            <col style={{ width: "5%" }} /> {/* Actions    */}
          </colgroup>

          <thead>
            <tr
              style={{
                background: C.surface,
                borderBottom: `1px solid ${C.border}`,
              }}
            >
              {[
                "Employee",
                "Dept",
                "Station",
                "Date",
                "Check-In",
                "Check-Out",
                "Status",
                "IP Address",
                "Device",
                "",
              ].map((h) => (
                <th
                  key={h}
                  style={{
                    padding: "9px 10px",
                    textAlign: "left",
                    fontSize: 9,
                    fontWeight: 700,
                    letterSpacing: "0.10em",
                    textTransform: "uppercase",
                    color: C.outerGreen,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                  }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows === undefined ? (
              <tr>
                <td
                  colSpan={10}
                  style={{
                    textAlign: "center",
                    padding: "40px 20px",
                    color: C.outerGreen,
                    fontSize: 12,
                  }}
                >
                  Loading attendance records…
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
                  style={{
                    textAlign: "center",
                    padding: "40px 20px",
                    color: C.outerGreen,
                    fontSize: 12,
                  }}
                >
                  No records match the current filters.
                </td>
              </tr>
            ) : (
              filtered.map((row, i) => {
                const s = statusConfig(row.status);
                const StatusIcon = s.icon;

                return (
                  <tr
                    key={row.id}
                    style={{
                      borderBottom:
                        i < filtered.length - 1
                          ? `1px solid ${C.surface2}`
                          : "none",
                      transition: "background 0.12s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = C.surface)
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "transparent")
                    }
                  >
                    {/* Employee — avatar + name truncates with ellipsis + tooltip */}
                    <td style={td}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 7,
                          minWidth: 0,
                        }}
                      >
                        <div
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 8,
                            flexShrink: 0,
                            background: avatarColor(row.staffId),
                            color: "#fff",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 9,
                            fontWeight: 700,
                          }}
                        >
                          {getInitials(row.name)}
                        </div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            title={row.name}
                            style={{
                              ...clamp,
                              fontWeight: 600,
                              color: C.primaryDark,
                              fontSize: 12,
                            }}
                          >
                            {row.name}
                          </div>
                          <div
                            style={{
                              ...clamp,
                              fontSize: 10,
                              color: C.outerGreen,
                            }}
                          >
                            {row.staffId}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Department */}
                    <td style={td}>
                      <span
                        title={row.department}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 3,
                          padding: "2px 6px",
                          borderRadius: 5,
                          background: C.surface2,
                          color: C.primaryDark,
                          fontSize: 10,
                          fontWeight: 500,
                          maxWidth: "100%",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <Building2
                          size={9}
                          color={C.outerGreen}
                          style={{ flexShrink: 0 }}
                        />
                        {getDeptCode(row.department)}
                      </span>
                    </td>

                    {/* Station */}
                    <td style={td}>
                      <span
                        title={row.station}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 3,
                          padding: "2px 6px",
                          borderRadius: 5,
                          background: C.surface2,
                          color: C.primaryDark,
                          fontSize: 10,
                          fontWeight: 500,
                          maxWidth: "100%",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        <MapPin
                          size={9}
                          color={C.outerGreen}
                          style={{ flexShrink: 0 }}
                        />
                        {getStationCode(row.station)}
                      </span>
                    </td>

                    {/* Date */}
                    <td
                      style={{
                        ...td,
                        color: C.primaryDark,
                        fontWeight: 500,
                        whiteSpace: "nowrap",
                        fontSize: 12,
                      }}
                    >
                      {formatDate(row.date)}
                    </td>

                    {/* Check-In */}
                    <td style={td}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Clock
                          size={11}
                          color={C.outerGreen}
                          style={{ flexShrink: 0 }}
                        />
                        <span
                          style={{
                            color: C.primaryDark,
                            fontWeight: 500,
                            whiteSpace: "nowrap",
                            fontSize: 12,
                          }}
                        >
                          {formatTime12h(row.checkIn)}
                        </span>
                      </div>
                    </td>

                    {/* Check-Out */}
                    <td style={td}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Clock
                          size={11}
                          color={C.outerGreen}
                          style={{ flexShrink: 0 }}
                        />
                        <span
                          style={{
                            color: C.primaryDark,
                            fontWeight: 500,
                            whiteSpace: "nowrap",
                            fontSize: 12,
                          }}
                        >
                          {row.checkOut ? formatTime12h(row.checkOut) : "—"}
                        </span>
                      </div>
                    </td>

                    {/* Status */}
                    <td style={td}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          padding: "3px 8px",
                          borderRadius: 100,
                          fontSize: 10,
                          fontWeight: 600,
                          background: s.bg,
                          color: s.color,
                          border: `1px solid ${s.border}`,
                          whiteSpace: "nowrap",
                        }}
                      >
                        <StatusIcon size={10} strokeWidth={2.5} /> {s.label}
                      </span>
                    </td>

                    {/* IP Address */}
                    <td style={td}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                          minWidth: 0,
                        }}
                      >
                        <Wifi
                          size={10}
                          color={C.outerGreen}
                          style={{ flexShrink: 0 }}
                        />
                        <span
                          title={cleanIp(row.ipAddress)}
                          style={{
                            fontFamily: "monospace",
                            fontSize: 10,
                            color: C.outerGreen,
                            ...clamp,
                          }}
                        >
                          {cleanIp(row.ipAddress)}
                        </span>
                      </div>
                    </td>

                    {/* Device */}
                    <td style={td}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                          minWidth: 0,
                        }}
                      >
                        {getDeviceIcon(row.device) === "tablet" ? (
                          <Tablet
                            size={11}
                            color={C.outerGreen}
                            style={{ flexShrink: 0 }}
                          />
                        ) : getDeviceIcon(row.device) === "mobile" ? (
                          <Smartphone
                            size={11}
                            color={C.outerGreen}
                            style={{ flexShrink: 0 }}
                          />
                        ) : (
                          <Monitor
                            size={11}
                            color={C.outerGreen}
                            style={{ flexShrink: 0 }}
                          />
                        )}
                        <span
                          title={formatDevice(row.device)}
                          style={{
                            fontSize: 11,
                            color: C.primaryDark,
                            fontWeight: 500,
                            ...clamp,
                          }}
                        >
                          {formatDevice(row.device)}
                        </span>
                      </div>
                    </td>

                    {/* Actions */}
                    <td style={{ ...td, textAlign: "center" }}>
                      <button
                        type="button"
                        title={`Delete ${row.name}`}
                        onClick={() => setDeleting(row)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 26,
                          height: 26,
                          borderRadius: 7,
                          cursor: "pointer",
                          border: "1px solid rgba(220,38,38,0.2)",
                          background: "#fef2f2",
                          color: C.red,
                        }}
                        onMouseEnter={(e) => {
                          (
                            e.currentTarget as HTMLButtonElement
                          ).style.background = "#fee2e2";
                          (
                            e.currentTarget as HTMLButtonElement
                          ).style.borderColor = "rgba(220,38,38,0.45)";
                        }}
                        onMouseLeave={(e) => {
                          (
                            e.currentTarget as HTMLButtonElement
                          ).style.background = "#fef2f2";
                          (
                            e.currentTarget as HTMLButtonElement
                          ).style.borderColor = "rgba(220,38,38,0.2)";
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Footer note */}
        <div
          style={{
            padding: "10px 16px",
            borderTop: `1px solid ${C.surface2}`,
            display: "flex",
            alignItems: "center",
            gap: 7,
          }}
        >
          <Clock size={11} color={C.outerGreen} />
          <span style={{ fontSize: 10, color: C.outerGreen }}>
            Future: add <strong>check-out</strong> column to compute total hours
            per employee with minimum on-site rules.
          </span>
        </div>
      </div>

      {/* Toast */}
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
