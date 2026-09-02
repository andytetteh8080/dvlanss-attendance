"use client";

import { type CSSProperties, useMemo, useState } from "react";
import {
  Settings,
  Clock,
  Shield,
  CheckCircle2,
  AlertTriangle,
  Database,
  Info,
  Trash2,
  X,
  EyeOff,
  Eye,
  Users,
  Download,
  Upload,
  Calendar,
  Save,
  Activity,
} from "lucide-react";
import { downloadXlsx } from "../../utils/export";
import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";
import { C } from "@/lib/colors";

const inp: CSSProperties = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: 9,
  border: `1.5px solid ${C.border}`,
  fontSize: 12,
  color: C.primaryDark,
  fontFamily: "inherit",
  outline: "none",
  boxSizing: "border-box",
  background: "#fff",
  transition: "border-color 0.15s, box-shadow 0.15s",
};
const lbl: CSSProperties = {
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: C.outerGreen,
  display: "block",
  marginBottom: 5,
};

type Tab = "organisation" | "attendance" | "security" | "data";

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "organisation", label: "Organisation", icon: Info },
  { id: "attendance", label: "Attendance", icon: Clock },
  { id: "security", label: "Security", icon: Shield },
  { id: "data", label: "Data & Storage", icon: Database },
];

function Toggle({ on, onChange }: { on: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      onClick={onChange}
      style={{
        width: 42,
        height: 24,
        borderRadius: 12,
        border: "none",
        cursor: "pointer",
        background: on ? C.primary : C.border,
        position: "relative",
        flexShrink: 0,
        transition: "background 0.2s",
        outline: "none",
      }}
      aria-checked={on}
      role="switch"
    >
      <span
        style={{
          position: "absolute",
          top: 4,
          left: on ? 22 : 4,
          width: 16,
          height: 16,
          borderRadius: "50%",
          background: "#fff",
          transition: "left 0.18s",
          boxShadow: "0 1px 3px rgba(0,0,0,0.18)",
        }}
      />
    </button>
  );
}

function ToggleRow({
  label,
  sublabel,
  on,
  onChange,
  tag,
}: {
  label: string;
  sublabel?: string;
  on: boolean;
  onChange: () => void;
  tag?: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
        padding: "13px 0",
        borderBottom: `1px solid ${C.surface2}`,
      }}
    >
      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: C.primaryDark }}>
            {label}
          </span>
          {tag && (
            <span
              style={{
                fontSize: 9,
                fontWeight: 700,
                letterSpacing: "0.07em",
                textTransform: "uppercase" as const,
                padding: "2px 6px",
                borderRadius: 4,
                background: on ? "#ecfdf5" : C.surface2,
                color: on ? C.primary : C.outerGreen,
              }}
            >
              {tag}
            </span>
          )}
        </div>
        {sublabel && (
          <div
            style={{
              fontSize: 11,
              color: C.outerGreen,
              marginTop: 2,
              lineHeight: 1.5,
            }}
          >
            {sublabel}
          </div>
        )}
      </div>
      <Toggle on={on} onChange={onChange} />
    </div>
  );
}

function Field({
  label,
  children,
  hint,
  hintAtTop,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  hintAtTop?: boolean;
}) {
  return (
    <div>
      <label style={lbl}>{label}</label>
      {hint && hintAtTop && (
        <div
          style={{
            fontSize: 11,
            color: C.outerGreen,
            marginBottom: 8,
            lineHeight: 1.5,
          }}
        >
          {hint}
        </div>
      )}
      {children}
      {hint && !hintAtTop && (
        <div
          style={{
            fontSize: 11,
            color: C.outerGreen,
            marginTop: 4,
            lineHeight: 1.5,
          }}
        >
          {hint}
        </div>
      )}
    </div>
  );
}

function GhostBtn({
  icon: Icon,
  children,
  onClick,
  danger,
}: {
  icon: React.ElementType;
  children: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        padding: "8px 14px",
        borderRadius: 9,
        border: `1px solid ${danger ? "rgba(220,38,38,0.3)" : C.border}`,
        background: danger ? "#fef2f2" : C.surface2,
        fontSize: 12,
        fontWeight: 600,
        cursor: "pointer",
        color: danger ? C.red : C.outerGreen,
        fontFamily: "inherit",
      }}
    >
      <Icon size={12} /> {children}
    </button>
  );
}

function InfoBox({
  children,
  type = "info",
}: {
  children: React.ReactNode;
  type?: "info" | "warning" | "success";
}) {
  const styles = {
    info: { bg: C.surface2, border: C.border, color: C.outerGreen, icon: Info },
    warning: {
      bg: C.amberBg,
      border: C.amberBorder,
      color: C.amber,
      icon: AlertTriangle,
    },
    success: {
      bg: "#ecfdf5",
      border: "rgba(22,163,74,0.2)",
      color: C.primary,
      icon: CheckCircle2,
    },
  }[type];
  const Icon = styles.icon;
  return (
    <div
      style={{
        padding: "11px 14px",
        borderRadius: 10,
        background: styles.bg,
        border: `1px solid ${styles.border}`,
        display: "flex",
        gap: 8,
        alignItems: "flex-start",
      }}
    >
      <Icon
        size={13}
        color={styles.color}
        style={{ flexShrink: 0, marginTop: 1 }}
      />
      <span style={{ fontSize: 11, color: styles.color, lineHeight: 1.6 }}>
        {children}
      </span>
    </div>
  );
}

function ClearAllModal({
  type,
  onConfirm,
  onCancel,
  clearing,
}: {
  type: "employees" | "attendance";
  onConfirm: () => void;
  onCancel: () => void;
  clearing: boolean;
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
          textAlign: "center",
          boxShadow: "0 24px 64px rgba(0,0,0,0.18)",
          animation: "fadeUp 0.2s cubic-bezier(.16,1,.3,1)",
        }}
      >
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
          <AlertTriangle size={18} color={C.red} />
        </div>
        <div
          style={{
            fontWeight: 700,
            fontSize: 14,
            color: C.primaryDark,
            marginBottom: 8,
          }}
        >
          {type === "employees"
            ? "Clear All Employees?"
            : "Clear All Attendance?"}
        </div>
        <div
          style={{
            fontSize: 12,
            color: C.outerGreen,
            marginBottom: 22,
            lineHeight: 1.55,
          }}
        >
          {type === "employees"
            ? "This will permanently wipe all non-admin employee records and QR codes. This cannot be undone."
            : "This will permanently wipe all captured attendance logs. This cannot be undone."}
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button
            type="button"
            onClick={onCancel}
            disabled={clearing}
            style={{
              flex: 1,
              padding: 9,
              borderRadius: 9,
              border: `1px solid ${C.border}`,
              background: "#fff",
              color: C.primaryDark,
              fontSize: 12,
              fontWeight: 600,
              cursor: clearing ? "not-allowed" : "pointer",
              fontFamily: "inherit",
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={clearing}
            style={{
              flex: 1,
              padding: 9,
              borderRadius: 9,
              border: "none",
              background: C.red,
              color: "#fff",
              fontSize: 12,
              fontWeight: 600,
              cursor: clearing ? "not-allowed" : "pointer",
              fontFamily: "inherit",
            }}
          >
            {clearing ? "Clearing..." : "Yes, Clear All"}
          </button>
        </div>
      </div>
    </div>
  );
}

function DeleteDeptModal({
  deptName,
  onConfirm,
  onCancel,
  deleting,
  title = "Remove Department?",
  description = "Are you sure you want to remove",
}: {
  deptName: string;
  onConfirm: () => void;
  onCancel: () => void;
  deleting: boolean;
  title?: string;
  description?: string;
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
          textAlign: "center",
          boxShadow: "0 24px 64px rgba(0,0,0,0.18)",
          animation: "fadeUp 0.2s cubic-bezier(.16,1,.3,1)",
        }}
      >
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
          {title}
        </div>
        <div
          style={{
            fontSize: 12,
            color: C.outerGreen,
            marginBottom: 22,
            lineHeight: 1.55,
          }}
        >
          {description}{" "}
          <strong style={{ color: C.primaryDark }}>{deptName}</strong>? This
          action cannot be undone.
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            style={{
              flex: 1,
              padding: 9,
              borderRadius: 9,
              border: `1px solid ${C.border}`,
              background: "#fff",
              color: C.primaryDark,
              fontSize: 12,
              fontWeight: 600,
              cursor: deleting ? "not-allowed" : "pointer",
              fontFamily: "inherit",
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            style={{
              flex: 1,
              padding: 9,
              borderRadius: 9,
              border: "none",
              background: C.red,
              color: "#fff",
              fontSize: 12,
              fontWeight: 600,
              cursor: deleting ? "not-allowed" : "pointer",
              fontFamily: "inherit",
            }}
          >
            {deleting ? "Removing..." : "Yes, Remove"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { data: settings, mutate: mutateSettings } = useSWR<
    { key: string; value: unknown }[]
  >("/api/settings", fetcher);
  const { data: depts, mutate: mutateDepts } = useSWR<
    { id: string; name: string; code?: string }[]
  >("/api/departments", fetcher);
  const { data: stations, mutate: mutateStations } = useSWR<
    { id: string; name: string; code?: string }[]
  >("/api/stations", fetcher);

  const settingsMap = useMemo(
    () =>
      new Map(
        (Array.isArray(settings) ? settings : []).map((s) => [s.key, s.value]),
      ),
    [settings],
  );

  const getSetting = <T,>(key: string, fallback: T): T =>
    settingsMap.has(key) ? (settingsMap.get(key) as T) : fallback;

  const [activeTab, setActiveTab] = useState<Tab>("organisation");
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [pwdVal, setPwdVal] = useState("");
  const [toast, setToast] = useState<{
    type: "success" | "info" | "warning";
    text: string;
  } | null>(null);

  const [clearType, setClearType] = useState<"employees" | "attendance" | null>(
    null,
  );
  const [clearing, setClearing] = useState(false);
  const [deletingDept, setDeletingDept] = useState<{
    id: string;
    name: string;
    type: "dept" | "station";
  } | null>(null);
  const [isDeletingDept, setIsDeletingDept] = useState(false);
  const [workStart, setWorkStart] = useState<string | null>(null);
  const [workEnd, setWorkEnd] = useState<string | null>(null);
  const [cutoff, setCutoff] = useState<string | null>(null);
  const [weekends, setWeekends] = useState<boolean | null>(null);
  const [sessionExp, setSessionExp] = useState<string | null>(null);
  const [pwdStrength, setPwdStrength] = useState(0);
  const [autoRegen, setAutoRegen] = useState<boolean | null>(null);
  const [networkBaseUrl, setNetworkBaseUrl] = useState<string | null>(null);
  const [retention, setRetention] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<string | null>(null);
  const [auditEnabled, setAuditEnabled] = useState<boolean | null>(null);
  const [autoCheckout, setAutoCheckout] = useState<boolean | null>(null);
  const [workingDays, setWorkingDays] = useState<string[] | null>(null);
  const [holidays, setHolidays] = useState<
    { date: string; name: string }[] | null
  >(null);
  const [newHolidayDate, setNewHolidayDate] = useState("");
  const [newHolidayName, setNewHolidayName] = useState("");
  const [newDept, setNewDept] = useState("");
  const [newDeptCode, setNewDeptCode] = useState("");
  const [newStationName, setNewStationName] = useState("");
  const [newStationCode, setNewStationCode] = useState("");
  const [addingDept, setAddingDept] = useState(false);
  const [addingStation, setAddingStation] = useState(false);
  const [importing, setImporting] = useState<string | null>(null);

  const workStartValue =
    workStart ?? getSetting("attendance_work_start", "08:00");
  const workEndValue = workEnd ?? getSetting("attendance_work_end", "17:00");
  const cutoffValue = cutoff ?? getSetting("attendance_cutoff", "08:15");
  const weekendsValue = weekends ?? getSetting("attendance_weekends", false);
  const sessionExpValue =
    sessionExp ?? getSetting("security_session_hours", "8");
  const autoRegenValue = autoRegen ?? getSetting("qr_auto_regenerate", false);
  const networkBaseUrlValue =
    networkBaseUrl ?? getSetting("network_base_url", "");
  const retentionValue = retention ?? getSetting("data_retention_days", "365");
  const exportFormatValue =
    exportFormat ?? getSetting("data_export_format", "csv");
  const auditEnabledValue =
    auditEnabled ?? getSetting("security_audit_log", true);
  const autoCheckoutValue =
    autoCheckout ?? getSetting("attendance_auto_checkout", false);
  const workingDaysValue =
    workingDays ??
    getSetting("org_working_days", [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
    ]);
  const holidaysValue =
    holidays ??
    getSetting<{ date: string; name: string }[]>("org_holidays", []);

  const mark = () => setDirty(true);

  const notify = (
    text: string,
    type: "success" | "info" | "warning" = "info",
  ) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3000);
  };

  const scorePwd = (p: string) => {
    let s = 0;
    if (p.length >= 8) s++;
    if (/[A-Z]/.test(p)) s++;
    if (/[0-9]/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return s;
  };

  const handleSave = async () => {
    if (!dirty) return;
    const trimUrl = networkBaseUrlValue.trim();
    if (trimUrl && !/^https?:\/\//i.test(trimUrl)) {
      notify("Scanner base URL must start with http:// or https://", "warning");
      return;
    }
    await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        updates: [
          {
            key: "attendance_work_start",
            value: workStartValue,
            category: "attendance",
          },
          {
            key: "attendance_work_end",
            value: workEndValue,
            category: "attendance",
          },
          {
            key: "attendance_cutoff",
            value: cutoffValue,
            category: "attendance",
          },
          {
            key: "attendance_weekends",
            value: weekendsValue,
            category: "attendance",
          },
          {
            key: "attendance_auto_checkout",
            value: autoCheckoutValue,
            category: "attendance",
          },
          {
            key: "security_session_hours",
            value: sessionExpValue,
            category: "security",
          },
          {
            key: "security_audit_log",
            value: auditEnabledValue,
            category: "security",
          },
          {
            key: "qr_auto_regenerate",
            value: autoRegenValue,
            category: "security",
          },
          {
            key: "network_base_url",
            value: networkBaseUrlValue,
            category: "security",
          },
          {
            key: "data_retention_days",
            value: retentionValue,
            category: "data",
          },
          {
            key: "data_export_format",
            value: exportFormatValue,
            category: "data",
          },
          {
            key: "org_working_days",
            value: workingDaysValue,
            category: "organisation",
          },
          {
            key: "org_holidays",
            value: holidaysValue,
            category: "organisation",
          },
        ],
      }),
    });

    if (pwdVal) {
      if (pwdStrength < 4) {
        notify("Password is not strong enough.", "warning");
        return;
      }
      try {
        const pwdRes = await fetch("/api/admin/change-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: pwdVal }),
        });
        const pwdData = await pwdRes.json();
        if (!pwdRes.ok)
          throw new Error(pwdData.error || "Failed to update password");
        setPwdVal("");
        setPwdStrength(0);
      } catch (err: unknown) {
        notify(
          err instanceof Error ? err.message : "Password update failed",
          "warning",
        );
        return;
      }
    }

    mutateSettings();
    if (typeof window !== "undefined") {
      try {
        if (trimUrl)
          window.localStorage.setItem(
            "network_base_url",
            trimUrl.replace(/\/+$/, ""),
          );
        else window.localStorage.removeItem("network_base_url");
      } catch {
        
      }
    }
    setSaved(true);
    setDirty(false);
    notify("Settings saved successfully.", "success");
    setTimeout(() => setSaved(false), 2500);
  };

  const handleDeleteDept = async () => {
    if (!deletingDept) return;
    setIsDeletingDept(true);
    try {
      const endpoint = deletingDept.type === "dept" ? "/api/departments" : "/api/stations";
      const res = await fetch(`${endpoint}?id=${deletingDept.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      if (deletingDept.type === "dept") mutateDepts();
      else mutateStations();
      notify(`${deletingDept.type === "dept" ? "Department" : "Station"} removed.`, "success");
    } catch (err: unknown) {
      notify(
        err instanceof Error ? err.message : `Failed to delete ${deletingDept.type}`,
        "warning",
      );
    } finally {
      setIsDeletingDept(false);
      setDeletingDept(null);
    }
  };

  const handleAuditExport = async () => {
    try {
      const res = await fetch("/api/audit");
      if (!res.ok) throw new Error("Failed to fetch audit log");
      const data = await res.json();
      const rows = (Array.isArray(data) ? data : []).map((r) => {
        const ts =
          typeof r.timestamp === "number" || typeof r.timestamp === "string"
            ? new Date(r.timestamp)
            : null;
        return {
          Id: String(r._id ?? r.id ?? ""),
          Date: ts ? ts.toLocaleDateString("en-GB") : "—",
          Time: ts
            ? ts.toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
                hour12: true,
              })
            : "—",
          Actor: r.actor ?? "—",
          Action: r.action ?? "—",
          Type: r.type ?? "—",
          Level: r.level ?? "—",
          Status: r.status ?? "—",
          IP: r.ipAddress ?? "—",
          Detail: r.detail ?? "",
        };
      });
      if (rows.length === 0) {
        notify("No audit records available to export.", "warning");
        return;
      }
      downloadXlsx(
        rows,
        `history-log-${new Date().toISOString().slice(0, 10)}.xlsx`,
          "Security History Log",
        );
        notify("History log exported successfully.", "success");
    } catch {
      notify("Unable to export history log.", "warning");
    }
  };

  const handleBackupEmployees = async () => {
    try {
      const res = await fetch("/api/admin/backup");
      if (!res.ok) throw new Error("Backup failed");
      const backup = await res.json();
      const rows = (
        backup.data.employees as {
          staffId: string;
          name: string;
          email: string;
          departmentName: string;
          stationName: string;
          phone?: string;
          gender?: string;
          qrToken: string;
        }[]
      ).map((e) => ({
        "Staff ID": e.staffId,
        "Full Name": e.name,
        Email: e.email,
        Department: e.departmentName,
        Station: e.stationName,
        Phone: e.phone || "—",
        Gender: e.gender || "—",
        "QR Token": e.qrToken,
      }));
      downloadXlsx(
        rows,
        `dvla-employees-backup-${new Date().toISOString().slice(0, 10)}.xlsx`,
        "Employees",
      );
      notify("Employee backup successful.", "success");
    } catch {
      notify("Failed to backup employees.", "warning");
    }
  };

  const handleBackupAttendance = async () => {
    try {
      const res = await fetch("/api/admin/backup");
      if (!res.ok) throw new Error("Backup failed");
      const backup = await res.json();
      const rows = (
        backup.data.attendance as {
          id: string;
          staffId?: string;
          employeeName?: string;
          date: string;
          checkIn: string;
          checkOut: string;
          status: string;
          ipAddress: string;
          device: string;
        }[]
      ).map((a) => ({
        "Log ID": a.id,
        "Staff ID": a.staffId || "—",
        "Employee Name": a.employeeName || "—",
        Date: a.date ? new Date(a.date).toLocaleDateString("en-GB") : "—",
        "Check In": a.checkIn || "—",
        "Check Out": a.checkOut || "—",
        Status: a.status || "—",
        "IP Address": a.ipAddress || "—",
        Device: a.device || "—",
      }));
      downloadXlsx(
        rows,
        `dvla-attendance-backup-${new Date().toISOString().slice(0, 10)}.xlsx`,
        "Attendance",
      );
      notify("Attendance backup successful.", "success");
    } catch {
      notify("Failed to backup attendance.", "warning");
    }
  };

  const handleImportFile = async (
    file: File,
    type: "employees" | "attendance",
  ) => {
    setImporting(type);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/admin/import/${type}`, {
        method: "POST",
        body: formData,
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Import failed");
      notify(
        `Imported ${result.imported} ${type} records successfully.`,
        "success",
      );
      if (type === "employees") mutateSettings();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Import failed", "warning");
    } finally {
      setImporting(null);
    }
  };

  const handleClearData = async () => {
    if (!clearType) return;
    setClearing(true);
    try {
      await fetch(`/api/${clearType}/clear-all`, { method: "DELETE" });
      notify(`Successfully cleared all ${clearType} data.`, "success");
    } catch {
      notify(`Failed to clear ${clearType} data.`, "warning");
    } finally {
      setClearing(false);
      setClearType(null);
    }
  };

  const strengthColor = ["#e2e8f0", "#dc2626", "#f97316", "#eab308", "#16a34a"][
    pwdStrength
  ];
  const strengthLabel = ["", "Weak", "Fair", "Good", "Strong"][pwdStrength];

  const renderTab = () => {
    switch (activeTab) {
      case "organisation":
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <Field
              label="Organisation Working Days"
              hint="Only check-ins on selected days will be processed."
              hintAtTop
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  marginTop: 4,
                }}
              >
                {[
                  "Monday",
                  "Tuesday",
                  "Wednesday",
                  "Thursday",
                  "Friday",
                  "Saturday",
                  "Sunday",
                ].map((day) => {
                  const active = workingDaysValue.includes(day);
                  return (
                    <button
                      key={day}
                      onClick={() => {
                        const next = active
                          ? workingDaysValue.filter((d) => d !== day)
                          : [...workingDaysValue, day];
                        setWorkingDays(next);
                        mark();
                      }}
                      style={{
                        padding: "6px 12px",
                        borderRadius: 8,
                        border: `1.5px solid ${active ? C.primary : C.border}`,
                        background: active ? "#f0fdf4" : "#fff",
                        color: active ? C.primary : C.outerGreen,
                        fontSize: 11,
                        fontWeight: 600,
                        cursor: "pointer",
                        transition: "all 0.15s",
                      }}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field label="Manage Public Holidays">
              <div
                style={{ display: "flex", flexDirection: "column", gap: 10 }}
              >
                <div style={{ display: "flex", gap: 10 }}>
                  <input
                    type="date"
                    style={{ ...inp, flex: "0 0 140px" }}
                    value={newHolidayDate}
                    onChange={(e) => setNewHolidayDate(e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Holiday name (e.g. Independence Day)"
                    style={inp}
                    value={newHolidayName}
                    onChange={(e) => setNewHolidayName(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newHolidayDate || !newHolidayName) return;
                      setHolidays([
                        ...holidaysValue,
                        { date: newHolidayDate, name: newHolidayName },
                      ]);
                      setNewHolidayDate("");
                      setNewHolidayName("");
                      mark();
                    }}
                    style={{
                      padding: "0 18px",
                      borderRadius: 9,
                      background: C.primary,
                      color: "#fff",
                      border: "none",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Add
                  </button>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    maxHeight: 160,
                    overflowY: "auto",
                    padding: "4px 2px",
                  }}
                >
                  {holidaysValue.map((h, i) => {
                    let dateDisplay = "—";
                    try {
                      if (h.date)
                        dateDisplay = new Date(h.date).toLocaleDateString(
                          "en-GB",
                          { day: "2-digit", month: "short" },
                        );
                    } catch {
                      dateDisplay = "Err";
                    }
                    return (
                      <div
                        key={i}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: "8px 12px",
                          borderRadius: 9,
                          background: C.surface2,
                          border: `1px solid ${C.border}`,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              color: C.primary,
                            }}
                          >
                            {dateDisplay}
                          </span>
                          <span
                            style={{
                              fontSize: 12,
                              fontWeight: 600,
                              color: C.primaryDark,
                            }}
                          >
                            {h.name}
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            setHolidays(
                              holidaysValue.filter((_, idx) => idx !== i),
                            );
                            mark();
                          }}
                          style={{
                            border: "none",
                            background: "none",
                            cursor: "pointer",
                            color: C.red,
                            display: "flex",
                          }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    );
                  })}
                  {holidaysValue.length === 0 && (
                    <div
                      style={{
                        fontSize: 11,
                        color: C.outerGreen,
                        textAlign: "center",
                        padding: "10px 0",
                        fontStyle: "italic",
                      }}
                    >
                      No holidays added yet.
                    </div>
                  )}
                </div>
              </div>
            </Field>

            <div
              style={{
                padding: "20px",
                borderRadius: 12,
                border: `1px solid ${C.border}`,
                background: "#fff",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 14,
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: C.primaryDark,
                    }}
                  >
                    Organisation Departments
                  </div>
                  <div
                    style={{ fontSize: 10, color: C.outerGreen, marginTop: 2 }}
                  >
                    Manage departments available for employees
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ fontSize: 9, fontWeight: 700, color: C.outerGreen, textTransform: "uppercase" }}>Name</span>
                    <input
                      placeholder="Dept Name..."
                      value={newDept}
                      onChange={(e) => setNewDept(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newDept)
                          document.getElementById("add-dept-btn")?.click();
                      }}
                      style={{ ...inp, width: 140, padding: "6px 10px", fontSize: 11 }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ fontSize: 9, fontWeight: 700, color: C.outerGreen, textTransform: "uppercase" }}>Code</span>
                    <input
                      placeholder="Code..."
                      value={newDeptCode}
                      onChange={(e) => setNewDeptCode(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newDept)
                          document.getElementById("add-dept-btn")?.click();
                      }}
                      style={{ ...inp, width: 80, padding: "6px 10px", fontSize: 11 }}
                    />
                  </div>
                  <button
                    id="add-dept-btn"
                    onClick={async () => {
                      if (!newDept.trim()) return;
                      setAddingDept(true);
                      try {
                        const res = await fetch("/api/departments", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ 
                            name: newDept.trim(),
                            code: newDeptCode.trim().toUpperCase()
                          }),
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.error || "Failed to add department");
                        
                        setNewDept("");
                        setNewDeptCode("");
                        mutateDepts();
                        notify("Department added.", "success");
                      } catch (err: unknown) {
                        notify(err instanceof Error ? err.message : "Failed to add department", "warning");
                      } finally {
                        setAddingDept(false);
                      }
                    }}
                    disabled={addingDept || !newDept.trim()}
                    style={{
                      padding: "8px 12px",
                      borderRadius: 8,
                      background: C.primary,
                      color: "#fff",
                      border: "none",
                      fontSize: 10,
                      fontWeight: 700,
                      cursor: addingDept ? "not-allowed" : "pointer",
                      height: 31
                    }}
                  >
                    {addingDept ? "..." : "Add"}
                  </button>
                </div>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {(Array.isArray(depts) ? depts : []).map((d) => (
                  <div
                    key={d.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "5px 8px 5px 10px",
                      borderRadius: 8,
                      background: C.surface2,
                      border: `1px solid ${C.border}`,
                      fontSize: 10,
                      color: C.primaryDark,
                      fontWeight: 600,
                    }}
                  >
                    <span>{d.name}</span>
                    {d.code && (
                      <span style={{ 
                        fontSize: 8, 
                        background: C.border, 
                        padding: "1px 4px", 
                        borderRadius: 4,
                        color: C.outerGreen
                      }}>
                        {d.code}
                      </span>
                    )}
                    <button
                      onClick={() =>
                        setDeletingDept({ id: d.id, name: d.name, type: "dept" })
                      }
                      style={{
                        border: "none",
                        background: "none",
                        cursor: "pointer",
                        padding: "2px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: C.outerGreen,
                        borderRadius: 4,
                        transition: "all 0.15s",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background =
                          "rgba(220,38,38,0.1)";
                        e.currentTarget.style.color = C.red;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "none";
                        e.currentTarget.style.color = C.outerGreen;
                      }}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
                {(!depts || depts.length === 0) && (
                  <div
                    style={{
                      fontSize: 10,
                      color: C.outerGreen,
                      fontStyle: "italic",
                    }}
                  >
                    No custom departments added yet.
                  </div>
                )}
              </div>
            </div>

            <div
              style={{
                padding: "20px",
                borderRadius: 12,
                border: `1px solid ${C.border}`,
                background: "#fff",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 14,
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: C.primaryDark,
                    }}
                  >
                    Organisation Stations
                  </div>
                  <div
                    style={{ fontSize: 10, color: C.outerGreen, marginTop: 2 }}
                  >
                    Manage stations/offices available for employees
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ fontSize: 9, fontWeight: 700, color: C.outerGreen, textTransform: "uppercase" }}>Name</span>
                    <input
                      placeholder="Station Name..."
                      value={newStationName}
                      onChange={(e) => setNewStationName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newStationName)
                          document.getElementById("add-station-btn")?.click();
                      }}
                      style={{ ...inp, width: 140, padding: "6px 10px", fontSize: 11 }}
                    />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <span style={{ fontSize: 9, fontWeight: 700, color: C.outerGreen, textTransform: "uppercase" }}>Code</span>
                    <input
                      placeholder="Code (e.g. HQ)..."
                      value={newStationCode}
                      onChange={(e) => setNewStationCode(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newStationName)
                          document.getElementById("add-station-btn")?.click();
                      }}
                      style={{ ...inp, width: 80, padding: "6px 10px", fontSize: 11 }}
                    />
                  </div>
                  <button
                    id="add-station-btn"
                    onClick={async () => {
                      if (!newStationName.trim()) return;
                      setAddingStation(true);
                      try {
                        const res = await fetch("/api/stations", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ 
                            name: newStationName.trim(),
                            code: newStationCode.trim().toUpperCase()
                          }),
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.error || "Failed to add station");
                        
                        setNewStationName("");
                        setNewStationCode("");
                        mutateStations();
                        notify("Station added.", "success");
                      } catch (err: unknown) {
                        notify(err instanceof Error ? err.message : "Failed to add station", "warning");
                      } finally {
                        setAddingStation(false);
                      }
                    }}
                    disabled={addingStation || !newStationName.trim()}
                    style={{
                      padding: "8px 12px",
                      borderRadius: 8,
                      background: C.primary,
                      color: "#fff",
                      border: "none",
                      fontSize: 10,
                      fontWeight: 700,
                      cursor: addingStation ? "not-allowed" : "pointer",
                      height: 31
                    }}
                  >
                    {addingStation ? "..." : "Add"}
                  </button>
                </div>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {(Array.isArray(stations) ? stations : []).map((s) => (
                  <div
                    key={s.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "5px 8px 5px 10px",
                      borderRadius: 8,
                      background: C.surface2,
                      border: `1px solid ${C.border}`,
                      fontSize: 10,
                      color: C.primaryDark,
                      fontWeight: 600,
                    }}
                  >
                    <span>{s.name}</span>
                    {s.code && (
                      <span style={{ 
                        fontSize: 8, 
                        background: C.border, 
                        padding: "1px 4px", 
                        borderRadius: 4,
                        color: C.outerGreen
                      }}>
                        {s.code}
                      </span>
                    )}
                    <button
                      onClick={() =>
                        setDeletingDept({ id: s.id, name: s.name, type: "station" })
                      }
                      style={{
                        border: "none",
                        background: "none",
                        cursor: "pointer",
                        padding: "2px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: C.outerGreen,
                        borderRadius: 4,
                        transition: "all 0.15s",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background =
                          "rgba(220,38,38,0.1)";
                        e.currentTarget.style.color = C.red;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "none";
                        e.currentTarget.style.color = C.outerGreen;
                      }}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
                {(!stations || stations.length === 0) && (
                  <div
                    style={{
                      fontSize: 10,
                      color: C.outerGreen,
                      fontStyle: "italic",
                    }}
                  >
                    No custom stations added yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        );

      case "attendance":
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div
              className="settings-grid-2col"
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 14,
              }}
            >
              <Field label="Work Start Time">
                <input
                  type="time"
                  value={workStartValue}
                  onChange={(e) => {
                    setWorkStart(e.target.value);
                    mark();
                  }}
                  style={inp}
                />
              </Field>
              <Field label="Work End Time">
                <input
                  type="time"
                  value={workEndValue}
                  onChange={(e) => {
                    setWorkEnd(e.target.value);
                    mark();
                  }}
                  style={inp}
                />
              </Field>
              <Field
                label="Late Cut-Off Time"
                hint="Check-ins after this time are marked Late"
              >
                <input
                  type="time"
                  value={cutoffValue}
                  onChange={(e) => {
                    setCutoff(e.target.value);
                    mark();
                  }}
                  style={inp}
                />
              </Field>
            </div>
            <div
              style={{
                padding: "16px",
                borderRadius: 12,
                background: C.surface,
                border: `1px solid ${C.border}`,
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase" as const,
                  color: C.outerGreen,
                  marginBottom: 12,
                }}
              >
                Day Timeline Preview
              </div>
              <div style={{ position: "relative", height: 28 }}>
                <div
                  style={{
                    position: "absolute",
                    inset: "10px 0",
                    borderRadius: 100,
                    background: C.surface2,
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    top: 10,
                    left: "33%",
                    right: "17%",
                    bottom: 10,
                    borderRadius: 100,
                    background: "rgba(22,163,74,0.18)",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    top: 4,
                    left: "38%",
                    bottom: 4,
                    width: 2,
                    borderRadius: 1,
                    background: C.amber,
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    top: -2,
                    left: "38%",
                    fontSize: 9,
                    fontWeight: 700,
                    color: C.amber,
                    whiteSpace: "nowrap" as const,
                    transform: "translateX(-50%)",
                  }}
                >
                  Cutoff {cutoffValue}
                </div>
                <div
                  style={{
                    position: "absolute",
                    bottom: -18,
                    left: "33%",
                    fontSize: 9,
                    color: C.outerGreen,
                    transform: "translateX(-50%)",
                  }}
                >
                  {workStartValue}
                </div>
                <div
                  style={{
                    position: "absolute",
                    bottom: -18,
                    right: "17%",
                    fontSize: 9,
                    color: C.outerGreen,
                    transform: "translateX(50%)",
                  }}
                >
                  {workEndValue}
                </div>
              </div>
              <div style={{ marginTop: 22, fontSize: 10, color: C.outerGreen }}>
                Green = work hours · Amber marker = late cut-off
              </div>
            </div>
            <ToggleRow
              label="Count weekends"
              sublabel="Include Saturday & Sunday in attendance calculations"
              on={weekendsValue}
              onChange={() => {
                setWeekends((v) => !(v ?? weekendsValue));
                mark();
              }}
            />
            <ToggleRow
              label="Auto Check-Out"
              sublabel="Automatically checkout employees at end of day"
              tag="Recommended"
              on={autoCheckoutValue}
              onChange={() => {
                setAutoCheckout((v) => !(v ?? autoCheckoutValue));
                mark();
              }}
            />
          </div>
        );

      case "security":
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <Field label="Change Admin Password">
              <div style={{ position: "relative" }}>
                <input
                  type={showPwd ? "text" : "password"}
                  placeholder="New password…"
                  value={pwdVal}
                  onChange={(e) => {
                    setPwdVal(e.target.value);
                    setPwdStrength(scorePwd(e.target.value));
                    mark();
                  }}
                  style={{ ...inp, paddingRight: 38 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  style={{
                    position: "absolute",
                    right: 10,
                    top: "50%",
                    transform: "translateY(-50%)",
                    border: "none",
                    background: "none",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  {showPwd ? (
                    <EyeOff size={14} color={C.outerGreen} />
                  ) : (
                    <Eye size={14} color={C.outerGreen} />
                  )}
                </button>
              </div>
              {pwdVal && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ display: "flex", gap: 4, marginBottom: 4 }}>
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        style={{
                          flex: 1,
                          height: 3,
                          borderRadius: 100,
                          background:
                            i <= pwdStrength ? strengthColor : C.surface2,
                          transition: "background 0.2s",
                        }}
                      />
                    ))}
                  </div>
                  <div
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      color: strengthColor,
                    }}
                  >
                    {strengthLabel}
                  </div>
                </div>
              )}
            </Field>
            <InfoBox type="info">
              Passwords must be at least 8 characters and include uppercase,
              numbers, and a special character.
            </InfoBox>

            <div
              className="settings-grid-2col"
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 14,
              }}
            >
              <Field
                label="Session expiry (hours)"
                hint="Duration an admin session remains active before requiring re-authentication."
              >
                <input
                  type="number"
                  min={1}
                  max={72}
                  value={sessionExpValue}
                  onChange={(e) => {
                    setSessionExp(e.target.value);
                    mark();
                  }}
                  style={inp}
                />
              </Field>
            </div>

            <div style={{ marginTop: 4 }}>
              <ToggleRow
                label="Detailed History Logging"
                sublabel="Record all administrative actions for security review"
                on={auditEnabledValue}
                onChange={() => {
                  setAuditEnabled((v) => !(v ?? auditEnabledValue));
                  mark();
                }}
              />
            </div>

            <ToggleRow
              label="Auto-regenerate QR on expiry"
              sublabel="Automatically issue new secure tokens when existing ones reach end of life"
              on={autoRegenValue}
              onChange={() => {
                setAutoRegen((v) => !(v ?? autoRegenValue));
                mark();
              }}
            />

            <Field
              label="Scanner Base URL"
              hint="Set to your machine's IP for local network QR generation (e.g. http://10.5.0.2:3000)"
            >
              <input
                type="text"
                placeholder="http://10.5.0.2:3000"
                value={networkBaseUrlValue}
                onChange={(e) => {
                  setNetworkBaseUrl(e.target.value);
                  mark();
                }}
                style={inp}
              />
            </Field>

            <div style={{ display: "flex", gap: 9, marginTop: 4 }}>
              <GhostBtn icon={Activity} onClick={handleAuditExport}>
                Download History Log
              </GhostBtn>
            </div>
          </div>
        );

      case "data":
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div
              className="settings-grid-2col"
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 14,
              }}
            >
              <Field label="Retention Period">
                <select
                  value={retentionValue}
                  onChange={(e) => {
                    setRetention(e.target.value);
                    mark();
                  }}
                  style={inp}
                >
                  <option value="90">90 Days</option>
                  <option value="180">180 Days</option>
                  <option value="365">1 Year</option>
                  <option value="730">2 Years</option>
                  <option value="0">Forever</option>
                </select>
              </Field>
              <Field label="Export Format">
                <select
                  value={exportFormatValue}
                  onChange={(e) => {
                    setExportFormat(e.target.value);
                    mark();
                  }}
                  style={inp}
                >
                  <option value="csv">CSV (Standard)</option>
                  <option value="xlsx">Excel (Advanced)</option>
                  <option value="pdf">PDF Report</option>
                </select>
              </Field>
            </div>

            <div
              className="settings-grid-2col"
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 14,
              }}
            >
              <div
                style={{
                  padding: "24px",
                  borderRadius: 16,
                  background: "#fff",
                  border: `1px solid ${C.border}`,
                  boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    marginBottom: 16,
                  }}
                >
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      background: C.surface2,
                      border: `1px solid ${C.border}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Users size={18} color={C.primary} />
                  </div>
                  <div>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 14,
                        color: C.primaryDark,
                      }}
                    >
                      Employee Backup
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: C.outerGreen,
                        marginTop: 1,
                      }}
                    >
                      Back up all employee personal and professional records
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    onClick={handleBackupEmployees}
                    className="tab-btn"
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      padding: "10px 14px",
                      borderRadius: 10,
                      cursor: "pointer",
                      border: `1px solid ${C.border}`,
                      background: "#fff",
                      color: C.primaryDark,
                      fontSize: 12,
                      fontWeight: 600,
                      transition: "background 0.2s",
                    }}
                  >
                    <Download size={14} /> Backup
                  </button>
                  <label
                    className="tab-btn"
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      padding: "10px 14px",
                      borderRadius: 10,
                      cursor: importing ? "not-allowed" : "pointer",
                      border: `1px solid ${C.border}`,
                      background: "#fff",
                      color: C.primaryDark,
                      fontSize: 12,
                      fontWeight: 600,
                      transition: "background 0.2s",
                    }}
                  >
                    <Upload size={14} />{" "}
                    {importing === "employees" ? "Importing..." : "Import Data"}
                    <input
                      type="file"
                      accept=".xlsx"
                      style={{ display: "none" }}
                      onChange={(e) =>
                        e.target.files?.[0] &&
                        handleImportFile(e.target.files[0], "employees")
                      }
                      disabled={!!importing}
                    />
                  </label>
                </div>
              </div>

              <div
                style={{
                  padding: "24px",
                  borderRadius: 16,
                  background: "#fff",
                  border: `1px solid ${C.border}`,
                  boxShadow: "0 1px 3px rgba(0,0,0,0.02)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    marginBottom: 16,
                  }}
                >
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      background: C.surface2,
                      border: `1px solid ${C.border}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Calendar size={18} color={C.primary} />
                  </div>
                  <div>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 14,
                        color: C.primaryDark,
                      }}
                    >
                      Attendance Backup
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: C.outerGreen,
                        marginTop: 1,
                      }}
                    >
                      Back up all historical attendance logs and check-in
                      records
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    onClick={handleBackupAttendance}
                    className="tab-btn"
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      padding: "10px 14px",
                      borderRadius: 10,
                      cursor: "pointer",
                      border: `1px solid ${C.border}`,
                      background: "#fff",
                      color: C.primaryDark,
                      fontSize: 12,
                      fontWeight: 600,
                      transition: "background 0.2s",
                    }}
                  >
                    <Download size={14} /> Backup
                  </button>
                  <label
                    className="tab-btn"
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      padding: "10px 14px",
                      borderRadius: 10,
                      cursor: importing ? "not-allowed" : "pointer",
                      border: `1px solid ${C.border}`,
                      background: "#fff",
                      color: C.primaryDark,
                      fontSize: 12,
                      fontWeight: 600,
                      transition: "background 0.2s",
                    }}
                  >
                    <Upload size={14} />{" "}
                    {importing === "attendance"
                      ? "Importing..."
                      : "Import Data"}
                    <input
                      type="file"
                      accept=".xlsx"
                      style={{ display: "none" }}
                      onChange={(e) =>
                        e.target.files?.[0] &&
                        handleImportFile(e.target.files[0], "attendance")
                      }
                      disabled={!!importing}
                    />
                  </label>
                </div>
              </div>
            </div>

            <InfoBox type="info">
              Backup your data regularly in Excel format. You can import these
              files back to restore specific records.
            </InfoBox>

            <div style={{ marginTop: 14 }}>
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: C.red,
                  marginBottom: 10,
                }}
              >
                Danger Zone
              </div>
              <div
                className="settings-grid-2col"
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 14,
                }}
              >
                <div
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    border: "1px solid rgba(220,38,38,0.2)",
                    background: "#fcfcfc",
                  }}
                >
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: C.primaryDark,
                    }}
                  >
                    Clear Employee Data
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: C.outerGreen,
                      marginTop: 2,
                      marginBottom: 12,
                    }}
                  >
                    Permanently removes all non-admin employees.
                  </div>
                  <GhostBtn
                    icon={Trash2}
                    danger
                    onClick={() => setClearType("employees")}
                  >
                    Clear Employees
                  </GhostBtn>
                </div>
                <div
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    border: "1px solid rgba(220,38,38,0.2)",
                    background: "#fcfcfc",
                  }}
                >
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: C.primaryDark,
                    }}
                  >
                    Clear Attendance Data
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: C.outerGreen,
                      marginTop: 2,
                      marginBottom: 12,
                    }}
                  >
                    Permanently removes all attendance logs.
                  </div>
                  <GhostBtn
                    icon={Trash2}
                    danger
                    onClick={() => setClearType("attendance")}
                  >
                    Clear Attendance
                  </GhostBtn>
                </div>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <>
      <style>{`
        @keyframes fadeUp { from { opacity:0; transform:translateY(8px) } to { opacity:1; transform:none } }
        @keyframes toastFadeUp { from { opacity: 0; transform: translate(-50%, 20px); } to { opacity: 1; transform: translate(-50%, 0); } }
        .settings-input:focus { border-color: ${C.primary} !important; box-shadow: 0 0 0 3px rgba(22,163,74,0.12) !important; }
        .tab-btn { transition: all 0.12s; }
        .tab-btn:hover { color: ${C.primary} !important; background: ${C.surface} !important; }

        @media (max-width: 1024px) {
          .page-header {
            flex-direction: column !important;
            align-items: stretch !important;
          }
          .header-actions {
            width: 100%;
            display: grid !important;
            grid-template-columns: 1fr 1fr;
            gap: 10px !important;
          }
          .header-actions button {
            width: 100%;
            justify-content: center;
          }
          .settings-tabs {
            overflow-x: auto;
            scrollbar-width: none;
          }
          .settings-tabs::-webkit-scrollbar { display: none; }
          .settings-tabs button {
            flex: 1;
            min-width: 120px;
            justify-content: center;
          }
          .settings-grid-2col {
            grid-template-columns: 1fr !important;
          }
        }

        @media (max-width: 640px) {
          .header-actions {
            grid-template-columns: 1fr;
          }
          .settings-content-wrapper {
            padding: 20px 16px !important;
          }
        }
      `}</style>

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div
          className="page-header"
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
                <Settings size={16} color={C.primary} />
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
                Settings
              </h1>
            </div>
            <p style={{ fontSize: 12, color: C.outerGreen, margin: 0 }}>
              Configure organisation, attendance rules, security, QR tokens,
              notifications, and data preferences.
            </p>
          </div>
          <div className="header-actions" style={{ display: "flex", gap: 9 }}>
            <button
              onClick={handleBackupEmployees}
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
              <Download size={13} /> Export data
            </button>
            <button
              onClick={handleSave}
              disabled={!dirty}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                padding: "9px 18px",
                borderRadius: 9,
                cursor: dirty ? "pointer" : "not-allowed",
                border: "none",
                background: saved ? "#15803d" : dirty ? C.primary : C.border,
                color: "#fff",
                fontSize: 12,
                fontWeight: 700,
                fontFamily: "inherit",
                transition: "background 0.2s",
                opacity: dirty ? 1 : 0.65,
              }}
            >
              {saved ? (
                <>
                  <CheckCircle2 size={13} /> Saved!
                </>
              ) : (
                <>
                  <Save size={13} /> Save Changes
                </>
              )}
            </button>
          </div>
        </div>

        <div
          style={{
            background: "#fff",
            borderRadius: 16,
            border: `1px solid ${C.border}`,
            overflow: "hidden",
            boxShadow: "0 1px 3px rgba(15,23,42,0.05)",
          }}
        >
          <div
            className="settings-tabs"
            style={{
              display: "flex",
              borderBottom: `1px solid ${C.surface2}`,
              overflowX: "auto",
              padding: "0 4px",
            }}
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                    padding: "13px 18px",
                    border: "none",
                    background: "transparent",
                    cursor: "pointer",
                    fontSize: 12,
                    fontWeight: active ? 700 : 500,
                    color: active ? C.primary : C.outerGreen,
                    borderBottom: `2px solid ${active ? C.primary : "transparent"}`,
                    marginBottom: -1,
                    whiteSpace: "nowrap" as const,
                    transition: "color 0.12s",
                    fontFamily: "inherit",
                    flexShrink: 0,
                  }}
                >
                  <Icon size={13} />
                  {tab.label}
                </button>
              );
            })}
          </div>
          <div className="settings-content-wrapper" style={{ padding: "24px 24px 28px" }}>{renderTab()}</div>
        </div>
      </div>

      {clearType && (
        <ClearAllModal
          type={clearType}
          clearing={clearing}
          onConfirm={handleClearData}
          onCancel={() => setClearType(null)}
        />
      )}

      {deletingDept && (
        <DeleteDeptModal
          deptName={deletingDept.name}
          deleting={isDeletingDept}
          onConfirm={handleDeleteDept}
          onCancel={() => setDeletingDept(null)}
          title={deletingDept.type === "dept" ? "Remove Department?" : "Remove Station?"}
          description={deletingDept.type === "dept" ? "Are you sure you want to remove department" : "Are you sure you want to remove station"}
        />
      )}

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
