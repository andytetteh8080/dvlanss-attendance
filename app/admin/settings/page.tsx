"use client";

import { useMemo, useState } from "react";
import {
  Settings, Clock, Building2, Shield, Save, CheckCircle2,
  Globe, KeyRound, Eye, EyeOff, AlertTriangle,
  Database, Download, ShieldCheck,
  Info, X, Lock, Wifi, QrCode, Activity,
  Fingerprint,
} from "lucide-react";
import { downloadCsv, downloadXlsx } from "../../utils/export";
import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";
import { Dropdown } from "@/components/dropdown";

// ─── Tokens ───────────────────────────────────────────────────────────────────
const C = {
  primaryDark: "#0f172a",
  primary:     "#16a34a",
  outerGreen:  "#475569",
  surface:     "#f8fafc",
  surface2:    "#f1f5f9",
  border:      "#e2e8f0",
  red:         "#dc2626",
  amber:       "#d97706",
  amberBg:     "#fffbeb",
  amberBorder: "#fde68a",
};

// ─── Dropdown option lists ────────────────────────────────────────────────────
const TIMEZONE_OPTS     = ["Africa/Accra","Europe/London","America/New_York","Europe/Paris","Asia/Dubai","Asia/Singapore"].map(t=>({value:t,label:t}));
const DATE_FORMAT_OPTS  = [{value:"DD/MM/YYYY",label:"DD/MM/YYYY"},{value:"MM/DD/YYYY",label:"MM/DD/YYYY"},{value:"YYYY-MM-DD",label:"YYYY-MM-DD"}];
const QR_STRATEGY_OPTS  = [{value:"uuid",label:"Secure UUID"},{value:"encrypted",label:"Encrypted Token"},{value:"signed",label:"Signed JWT"}];
const RETENTION_OPTS    = [{value:"90",label:"90 days"},{value:"180",label:"6 months"},{value:"365",label:"1 year"},{value:"730",label:"2 years"},{value:"0",label:"Indefinite"}];
const BACKUP_FREQ_OPTS  = [{value:"daily",label:"Daily"},{value:"weekly",label:"Weekly"},{value:"monthly",label:"Monthly"}];
const EXPORT_FORMAT_OPTS= [{value:"csv",label:"CSV"},{value:"xlsx",label:"Excel (.xlsx)"},{value:"json",label:"JSON"}];
const FISCAL_YEAR_OPTS  = [2024,2025,2026,2027,2028,2029].map(y=>({value:`${y}-01`,label:`FY ${y}/${y+1}`}));
const LANG_OPTS         = [{value:"en",label:"English"},{value:"fr",label:"French"}];

// ─── Shared styles ────────────────────────────────────────────────────────────
const inp: React.CSSProperties = {
  width:"100%", padding:"9px 12px", borderRadius:9,
  border:`1.5px solid ${C.border}`, fontSize:12,
  color:C.primaryDark, fontFamily:"inherit", outline:"none",
  boxSizing:"border-box", background:"#fff",
  transition:"border-color 0.15s, box-shadow 0.15s",
};
const lbl: React.CSSProperties = {
  fontSize:10, fontWeight:700, letterSpacing:"0.08em",
  textTransform:"uppercase", color:C.outerGreen, display:"block", marginBottom:5,
};

// ─── Tabs ─────────────────────────────────────────────────────────────────────
type Tab = "organisation" | "attendance" | "security" | "qr" | "data";

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "organisation", label: "Organisation",  icon: Building2 },
  { id: "attendance",   label: "Attendance",    icon: Clock     },
  { id: "security",     label: "Security",      icon: Shield    },
  { id: "qr",           label: "QR & Tokens",   icon: QrCode    },
  { id: "data",         label: "Data & Storage",icon: Database  },
];

// ─── Components ───────────────────────────────────────────────────────────────
function Toggle({ on, onChange }: { on: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      onClick={onChange}
      style={{ width:42, height:24, borderRadius:12, border:"none", cursor:"pointer", background:on?C.primary:C.border, position:"relative", flexShrink:0, transition:"background 0.2s", outline:"none" }}
      aria-checked={on} role="switch"
    >
      <span style={{ position:"absolute", top:4, left:on?22:4, width:16, height:16, borderRadius:"50%", background:"#fff", transition:"left 0.18s", boxShadow:"0 1px 3px rgba(0,0,0,0.18)" }} />
    </button>
  );
}

function ToggleRow({ label, sublabel, on, onChange, tag }: { label: string; sublabel?: string; on: boolean; onChange: () => void; tag?: string }) {
  return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:16, padding:"13px 0", borderBottom:`1px solid ${C.surface2}` }}>
      <div style={{ flex:1 }}>
        <div style={{ display:"flex", alignItems:"center", gap:7 }}>
          <span style={{ fontSize:13, fontWeight:600, color:C.primaryDark }}>{label}</span>
          {tag && <span style={{ fontSize:9, fontWeight:700, letterSpacing:"0.07em", textTransform:"uppercase" as const, padding:"2px 6px", borderRadius:4, background:on?"#ecfdf5":C.surface2, color:on?C.primary:C.outerGreen }}>{tag}</span>}
        </div>
        {sublabel && <div style={{ fontSize:11, color:C.outerGreen, marginTop:2, lineHeight:1.5 }}>{sublabel}</div>}
      </div>
      <Toggle on={on} onChange={onChange} />
    </div>
  );
}

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <label style={lbl}>{label}</label>
      {children}
      {hint && <div style={{ fontSize:11, color:C.outerGreen, marginTop:4, lineHeight:1.5 }}>{hint}</div>}
    </div>
  );
}

function GhostBtn({ icon: Icon, children, onClick, danger }: { icon: React.ElementType; children: React.ReactNode; onClick?: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ display:"inline-flex", alignItems:"center", gap:7, padding:"8px 14px", borderRadius:9, border:`1px solid ${danger?"rgba(220,38,38,0.3)":C.border}`, background:danger?"#fef2f2":C.surface2, fontSize:12, fontWeight:600, cursor:"pointer", color:danger?C.red:C.outerGreen, fontFamily:"inherit" }}
    >
      <Icon size={12} /> {children}
    </button>
  );
}

function StatusPill({ active, label }: { active: boolean; label: string }) {
  return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:4, padding:"2px 8px", borderRadius:100, fontSize:10, fontWeight:700, background:active?"#ecfdf5":C.surface2, color:active?C.primary:C.outerGreen, border:`1px solid ${active?"rgba(22,163,74,0.2)":C.border}` }}>
      <span style={{ width:5, height:5, borderRadius:"50%", background:"currentColor" }} />
      {label}
    </span>
  );
}

function InfoBox({ children, type = "info" }: { children: React.ReactNode; type?: "info" | "warning" | "success" }) {
  const styles = {
    info:    { bg:C.surface2,   border:C.border,        color:C.outerGreen, icon:Info         },
    warning: { bg:C.amberBg,    border:C.amberBorder,   color:C.amber,      icon:AlertTriangle},
    success: { bg:"#ecfdf5",    border:"rgba(22,163,74,0.2)", color:C.primary, icon:CheckCircle2},
  }[type];
  const Icon = styles.icon;
  return (
    <div style={{ padding:"11px 14px", borderRadius:10, background:styles.bg, border:`1px solid ${styles.border}`, display:"flex", gap:8, alignItems:"flex-start" }}>
      <Icon size={13} color={styles.color} style={{ flexShrink:0, marginTop:1 }} />
      <span style={{ fontSize:11, color:styles.color, lineHeight:1.6 }}>{children}</span>
    </div>
  );
}

// Stat card for quick status row
function StatChip({ icon: Icon, label, value, active }: { icon: React.ElementType; label: string; value: string; active?: boolean }) {
  return (
    <div style={{ background:"#fff", borderRadius:12, border:`1px solid ${C.border}`, padding:"12px 16px", display:"flex", alignItems:"center", gap:12, boxShadow:"0 1px 2px rgba(15,23,42,0.04)" }}>
      <div style={{ width:36, height:36, borderRadius:10, background:active?"#ecfdf5":C.surface2, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
        <Icon size={15} color={active?C.primary:C.outerGreen} />
      </div>
      <div>
        <div style={{ fontSize:10, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase" as const, color:C.outerGreen }}>{label}</div>
        <div style={{ fontSize:13, fontWeight:700, color:C.primaryDark, marginTop:2 }}>{value}</div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { data: settings, mutate: mutateSettings } = useSWR<{ key: string; value: unknown }[]>("/api/settings", fetcher);

  const settingsMap = useMemo(
    () => new Map((Array.isArray(settings) ? settings : []).map(s => [s.key, s.value])),
    [settings]
  );

  const getSetting = <T,>(key: string, fallback: T): T =>
    settingsMap.has(key) ? (settingsMap.get(key) as T) : fallback;

  // ── State ─────────────────────────────────────────────────────────────────
  const [activeTab,      setActiveTab]      = useState<Tab>("organisation");
  const [dirty,          setDirty]          = useState(false);
  const [saved,          setSaved]          = useState(false);
  const [showPwd,        setShowPwd]        = useState(false);
  const [pwdVal,         setPwdVal]         = useState("");
  const [toast,          setToast]          = useState<{ type: "success"|"info"|"warning"; text: string } | null>(null);

  // Settings values
  const [orgName,        setOrgName]        = useState<string|null>(null);
  const [timezone,       setTimezone]       = useState<string|null>(null);
  const [dateFormat,     setDateFormat]     = useState<string|null>(null);
  const [fiscalStart,    setFiscalStart]    = useState<string|null>(null);
  const [language,       setLanguage]       = useState<string|null>(null);
  const [supportEmail,   setSupportEmail]   = useState<string|null>(null);
  const [supportPhone,   setSupportPhone]   = useState<string|null>(null);
  const [workStart,      setWorkStart]      = useState<string|null>(null);
  const [workEnd,        setWorkEnd]        = useState<string|null>(null);
  const [cutoff,         setCutoff]         = useState<string|null>(null);
  const [lateWindow,     setLateWindow]     = useState<string|null>(null);
  const [weekends,       setWeekends]       = useState<boolean|null>(null);
  const [twoFactor,      setTwoFactor]      = useState<boolean|null>(null);
  const [ipLock,         setIpLock]         = useState<boolean|null>(null);
  const [sessionExp,     setSessionExp]     = useState<string|null>(null);
  const [pwdStrength,    setPwdStrength]    = useState(0); // 0-4
  const [tokenExpiry,    setTokenExpiry]    = useState<string|null>(null);
  const [autoRegen,      setAutoRegen]      = useState<boolean|null>(null);
  const [qrStrategy,     setQrStrategy]     = useState<string|null>(null);
  const [networkBaseUrl, setNetworkBaseUrl] = useState<string|null>(null);
  const [retention,      setRetention]      = useState<string|null>(null);
  const [backupFreq,     setBackupFreq]     = useState<string|null>(null);
  const [backupTime,     setBackupTime]     = useState<string|null>(null);
  const [exportFormat,   setExportFormat]   = useState<string|null>(null);
  const [auditEnabled,   setAuditEnabled]   = useState<boolean|null>(null);
  const [maintenanceMode,setMaintenanceMode]= useState<boolean|null>(null);

  // Resolved values
  const orgNameValue       = orgName       ?? getSetting("org_name",                    "DVLA Ghana");
  const timezoneValue      = timezone      ?? getSetting("org_timezone",                "Africa/Accra");
  const dateFormatValue    = dateFormat    ?? getSetting("org_date_format",             "DD/MM/YYYY");
  const fiscalStartValue   = fiscalStart   ?? getSetting("org_fiscal_start",           "2026-01");
  const languageValue      = language      ?? getSetting("org_language",               "en");
  const supportEmailValue  = supportEmail  ?? getSetting("org_support_email",          "info@dvla.gov.gh");
  const supportPhoneValue  = supportPhone  ?? getSetting("org_support_phone",          "+233 203 225 948");
  const workStartValue     = workStart     ?? getSetting("attendance_work_start",       "08:00");
  const workEndValue       = workEnd       ?? getSetting("attendance_work_end",         "17:00");
  const cutoffValue        = cutoff        ?? getSetting("attendance_cutoff",           "08:30");
  const lateWindowValue    = lateWindow    ?? getSetting("attendance_late_window",      "15");
  const weekendsValue      = weekends      ?? getSetting("attendance_weekends",         false);
  const twoFactorValue     = twoFactor     ?? getSetting("security_two_factor",         true);
  const ipLockValue        = ipLock        ?? getSetting("security_ip_lock",            false);
  const sessionExpValue    = sessionExp    ?? getSetting("security_session_hours",      "8");
  const tokenExpiryValue   = tokenExpiry   ?? getSetting("qr_token_expiry_days",       "90");
  const autoRegenValue     = autoRegen     ?? getSetting("qr_auto_regenerate",         false);
  const qrStrategyValue    = qrStrategy    ?? getSetting("qr_strategy",                "encrypted");
  const networkBaseUrlValue= networkBaseUrl ?? getSetting("network_base_url", "");
  const retentionValue     = retention     ?? getSetting("data_retention_days",        "365");
  const backupFreqValue    = backupFreq    ?? getSetting("data_backup_frequency",      "daily");
  const backupTimeValue    = backupTime    ?? getSetting("data_backup_time",           "02:00");
  const exportFormatValue  = exportFormat  ?? getSetting("data_export_format",        "csv");
  const auditEnabledValue  = auditEnabled  ?? getSetting("security_audit_log",        true);
  const maintenanceModeValue=maintenanceMode?? getSetting("maintenance_mode",         false);

  const mark = () => setDirty(true);
  const notify = (text: string, type: "success"|"info"|"warning" = "info") => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3000);
  };

  // Password strength scorer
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
      notify("Scanner base URL must start with http:// or https://", "warning"); return;
    }
    await fetch("/api/settings", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body: JSON.stringify({ updates: [
        { key:"org_name",                    value:orgNameValue,         category:"organisation" },
        { key:"org_timezone",                value:timezoneValue,        category:"organisation" },
        { key:"org_date_format",             value:dateFormatValue,      category:"organisation" },
        { key:"org_fiscal_start",            value:fiscalStartValue,     category:"organisation" },
        { key:"org_language",                value:languageValue,        category:"organisation" },
        { key:"org_support_email",           value:supportEmailValue,    category:"organisation" },
        { key:"org_support_phone",           value:supportPhoneValue,    category:"organisation" },
        { key:"attendance_work_start",       value:workStartValue,       category:"attendance"   },
        { key:"attendance_work_end",         value:workEndValue,         category:"attendance"   },
        { key:"attendance_cutoff",           value:cutoffValue,          category:"attendance"   },
        { key:"attendance_late_window",      value:lateWindowValue,      category:"attendance"   },
        { key:"attendance_weekends",         value:weekendsValue,        category:"attendance"   },
        { key:"security_two_factor",         value:twoFactorValue,       category:"security"     },
        { key:"security_ip_lock",            value:ipLockValue,          category:"security"     },
        { key:"security_session_hours",      value:sessionExpValue,      category:"security"     },
        { key:"security_audit_log",          value:auditEnabledValue,    category:"security"     },
        { key:"qr_token_expiry_days",        value:tokenExpiryValue,     category:"qr"           },
        { key:"qr_auto_regenerate",          value:autoRegenValue,       category:"qr"           },
        { key:"qr_strategy",                 value:qrStrategyValue,      category:"qr"           },
        { key:"network_base_url",            value:networkBaseUrlValue,  category:"qr"           },
        { key:"data_retention_days",         value:retentionValue,       category:"data"         },
        { key:"data_backup_frequency",       value:backupFreqValue,      category:"data"         },
        { key:"data_backup_time",            value:backupTimeValue,      category:"data"         },
        { key:"data_export_format",          value:exportFormatValue,    category:"data"         },
        { key:"maintenance_mode",            value:maintenanceModeValue, category:"organisation" },
      ]})
    });
    mutateSettings();
    if (typeof window !== "undefined") {
      try {
        if (trimUrl) window.localStorage.setItem("network_base_url", trimUrl.replace(/\/+$/, ""));
        else window.localStorage.removeItem("network_base_url");
      } catch { /* ignore */ }
    }
    setSaved(true); setDirty(false);
    notify("Settings saved successfully.", "success");
    setTimeout(() => setSaved(false), 2500);
  };

  const exportRows = [
    {Section:"Organisation",  Key:"Name",               Value:orgNameValue},
    {Section:"Organisation",  Key:"Timezone",           Value:timezoneValue},
    {Section:"Attendance",    Key:"WorkStart",          Value:workStartValue},
    {Section:"Attendance",    Key:"Cutoff",             Value:cutoffValue},
    {Section:"Organisation",  Key:"FiscalStart",        Value:fiscalStartValue},
    {Section:"Organisation",  Key:"Language",           Value:languageValue},
    {Section:"Organisation",  Key:"SupportEmail",       Value:supportEmailValue},
    {Section:"Organisation",  Key:"SupportPhone",       Value:supportPhoneValue},
    {Section:"QR",            Key:"NetworkBaseUrl",     Value:networkBaseUrlValue || "—"},
    {Section:"Security",      Key:"TwoFactor",          Value:twoFactorValue?"Enabled":"Disabled"},
    {Section:"QR",            Key:"TokenExpiryDays",    Value:tokenExpiryValue},
    {Section:"Data",          Key:"BackupFrequency",    Value:backupFreqValue},
  ];

  const handleAuditExport = async () => {
    try {
      const res = await fetch("/api/audit");
      if (!res.ok) throw new Error("Failed to fetch audit log");
      const data = await res.json();
      const rows = (Array.isArray(data) ? data : []).map((r) => {
        const ts = typeof r.timestamp === "number" || typeof r.timestamp === "string" ? new Date(r.timestamp) : null;
        return {
          Id: String(r._id ?? r.id ?? ""),
          Date: ts ? ts.toLocaleDateString("en-GB") : "—",
          Time: ts ? ts.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "—",
          Actor: r.actor ?? "—",
          Action: r.action ?? "—",
          Type: r.type ?? "—",
          Level: r.level ?? "—",
          Status: r.status ?? "—",
          IP: r.ipAddress ?? "—",
          Detail: r.detail ?? ""
        };
      });
      if (rows.length === 0) {
        notify("No audit records available to export.", "warning");
        return;
      }
      const base = `audit-log-${new Date().toISOString().slice(0, 10)}`;
      downloadCsv(rows, `${base}.csv`);
      notify("Audit log exported.");
    } catch {
      notify("Unable to export audit log.", "warning");
    }
  };

  const handleBackupExport = () => {
    const base = `settings-backup-${new Date().toISOString().slice(0,10)}`;
    if (exportFormatValue === "xlsx") {
      downloadXlsx(exportRows, `${base}.xlsx`, "Settings");
    } else if (exportFormatValue === "json") {
      const blob = new Blob([JSON.stringify(exportRows, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${base}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      downloadCsv(exportRows, `${base}.csv`);
    }
    notify("Backup exported.");
  };

  // ── Password strength bar ─────────────────────────────────────────────────
  const strengthColor = ["#e2e8f0","#dc2626","#f97316","#eab308","#16a34a"][pwdStrength];
  const strengthLabel = ["","Weak","Fair","Good","Strong"][pwdStrength];

  // ── Tab content ───────────────────────────────────────────────────────────
  const renderTab = () => {
    switch (activeTab) {

      case "organisation": return (
        <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
          <Field label="Organisation Name">
            <input style={inp} value={orgNameValue} onChange={e=>{setOrgName(e.target.value);mark();}} />
          </Field>
          <Field label="Timezone">
            <Dropdown value={timezoneValue} options={TIMEZONE_OPTS} onChange={v=>{setTimezone(v);mark();}} icon={<Globe size={13}/>} size="md" fullWidth align="left" />
          </Field>
          <Field label="Date Format">
            <Dropdown value={dateFormatValue} options={DATE_FORMAT_OPTS} onChange={v=>{setDateFormat(v);mark();}} size="md" fullWidth align="left" />
          </Field>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
            <Field label="Fiscal Year">
              <Dropdown value={fiscalStartValue} options={FISCAL_YEAR_OPTS} onChange={v=>{setFiscalStart(v);mark();}} size="md" fullWidth align="left" />
            </Field>
            <Field label="Default Language">
              <Dropdown value={languageValue} options={LANG_OPTS} onChange={v=>{setLanguage(v);mark();}} size="md" fullWidth align="left" />
            </Field>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
            <Field label="Support Email">
              <input type="email" style={inp} value={supportEmailValue} onChange={e=>{setSupportEmail(e.target.value);mark();}} />
            </Field>
            <Field label="Support Phone">
              <input type="tel" style={inp} value={supportPhoneValue} onChange={e=>{setSupportPhone(e.target.value);mark();}} />
            </Field>
          </div>
          <div style={{ padding:"14px 16px", borderRadius:12, background:C.surface2, border:`1px solid ${C.border}`, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <div>
              <div style={{ fontSize:12, fontWeight:700, color:C.primaryDark }}>Maintenance Mode</div>
              <div style={{ fontSize:11, color:C.outerGreen, marginTop:2 }}>Temporarily disable scanning for all employees</div>
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              {maintenanceModeValue && <StatusPill active={false} label="Active" />}
              <Toggle on={maintenanceModeValue} onChange={()=>{setMaintenanceMode(v=>!(v??maintenanceModeValue));mark();}} />
            </div>
          </div>
          {maintenanceModeValue && (
            <InfoBox type="warning">Maintenance mode is <strong>on</strong> — employees cannot check in until it is disabled.</InfoBox>
          )}
        </div>
      );

      case "attendance": return (
        <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
            <Field label="Work Start Time">
              <input type="time" value={workStartValue} onChange={e=>{setWorkStart(e.target.value);mark();}} style={inp} />
            </Field>
            <Field label="Work End Time">
              <input type="time" value={workEndValue} onChange={e=>{setWorkEnd(e.target.value);mark();}} style={inp} />
            </Field>
            <Field label="Late Cut-Off Time" hint="Check-ins after this time are marked Late">
              <input type="time" value={cutoffValue} onChange={e=>{setCutoff(e.target.value);mark();}} style={inp} />
            </Field>
            <Field label="Grace Period (minutes)">
              <input type="number" min={0} max={60} value={lateWindowValue} onChange={e=>{setLateWindow(e.target.value);mark();}} style={inp} />
            </Field>
          </div>
          {/* Visual timeline */}
          <div style={{ padding:"16px", borderRadius:12, background:C.surface, border:`1px solid ${C.border}` }}>
            <div style={{ fontSize:10, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase" as const, color:C.outerGreen, marginBottom:12 }}>Day Timeline Preview</div>
            <div style={{ position:"relative", height:28 }}>
              <div style={{ position:"absolute", inset:"10px 0", borderRadius:100, background:C.surface2 }} />
              {/* Work window */}
              <div style={{ position:"absolute", top:10, left:"33%", right:"17%", bottom:10, borderRadius:100, background:"rgba(22,163,74,0.18)" }} />
              {/* Cutoff marker */}
              <div style={{ position:"absolute", top:4, left:"38%", bottom:4, width:2, borderRadius:1, background:C.amber }} />
              <div style={{ position:"absolute", top:-2, left:"38%", fontSize:9, fontWeight:700, color:C.amber, whiteSpace:"nowrap" as const, transform:"translateX(-50%)" }}>Cutoff {cutoffValue}</div>
              {/* Labels */}
              <div style={{ position:"absolute", bottom:-18, left:"33%", fontSize:9, color:C.outerGreen, transform:"translateX(-50%)" }}>{workStartValue}</div>
              <div style={{ position:"absolute", bottom:-18, right:"17%", fontSize:9, color:C.outerGreen, transform:"translateX(50%)" }}>{workEndValue}</div>
            </div>
            <div style={{ marginTop:22, fontSize:10, color:C.outerGreen }}>Green = work hours · Amber marker = late cut-off</div>
          </div>
          <ToggleRow label="Count weekends" sublabel="Include Saturday & Sunday in attendance calculations" on={weekendsValue} onChange={()=>{setWeekends(v=>!(v??weekendsValue));mark();}} />
        </div>
      );

      case "security": return (
        <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
          <Field label="Session expiry (hours)">
            <input type="number" min={1} max={72} value={sessionExpValue} onChange={e=>{setSessionExp(e.target.value);mark();}} style={inp} />
          </Field>
          <Field label="Change Admin Password">
            <div style={{ position:"relative" }}>
              <input
                type={showPwd?"text":"password"} placeholder="New password…"
                value={pwdVal}
                onChange={e=>{setPwdVal(e.target.value);setPwdStrength(scorePwd(e.target.value));mark();}}
                style={{ ...inp, paddingRight:38 }}
              />
              <button type="button" onClick={()=>setShowPwd(v=>!v)} style={{ position:"absolute", right:10, top:"50%", transform:"translateY(-50%)", border:"none", background:"none", cursor:"pointer", padding:0 }}>
                {showPwd ? <EyeOff size={14} color={C.outerGreen}/> : <Eye size={14} color={C.outerGreen}/>}
              </button>
            </div>
            {pwdVal && (
              <div style={{ marginTop:8 }}>
                <div style={{ display:"flex", gap:4, marginBottom:4 }}>
                  {[1,2,3,4].map(i=>(
                    <div key={i} style={{ flex:1, height:3, borderRadius:100, background:i<=pwdStrength?strengthColor:C.surface2, transition:"background 0.2s" }} />
                  ))}
                </div>
                <div style={{ fontSize:10, fontWeight:600, color:strengthColor }}>{strengthLabel}</div>
              </div>
            )}
          </Field>
          <InfoBox type="info">
            Passwords must be at least 8 characters and include uppercase, numbers, and a special character.
          </InfoBox>

          <div style={{ marginTop: 4 }}>
            <ToggleRow
              label="Multi-Factor Authentication"
              sublabel="Require a secondary verification code for administrative logins"
              on={twoFactorValue}
              onChange={() => { setTwoFactor(v => !(v ?? twoFactorValue)); mark(); }}
              tag="Strong Security"
            />
            <ToggleRow
              label="IP Access Restriction"
              sublabel="Limit administrative access to whitelisted IP addresses only"
              on={ipLockValue}
              onChange={() => { setIpLock(v => !(v ?? ipLockValue)); mark(); }}
            />
            <ToggleRow
              label="Detailed Audit Logging"
              sublabel="Record all administrative actions for security review"
              on={auditEnabledValue}
              onChange={() => { setAuditEnabled(v => !(v ?? auditEnabledValue)); mark(); }}
            />
          </div>

          <div style={{ display:"flex", gap:9, marginTop: 4 }}>
            <GhostBtn icon={Activity} onClick={handleAuditExport}>Download Audit Log</GhostBtn>
          </div>
        </div>
      );

      case "qr": return (
        <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
          <ToggleRow label="Auto-regenerate on expiry" sublabel="Automatically issue new tokens when existing ones expire" on={autoRegenValue} onChange={()=>{setAutoRegen(v=>!(v??autoRegenValue));mark();}} />
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
            <Field label="Token Expiry (days)">
              <input type="number" min={1} max={365} value={tokenExpiryValue} onChange={e=>{setTokenExpiry(e.target.value);mark();}} style={inp} />
            </Field>
            <Field label="Default QR Strategy">
              <Dropdown value={qrStrategyValue} options={QR_STRATEGY_OPTS} onChange={v=>{setQrStrategy(v);mark();}} size="md" fullWidth align="left" />
            </Field>
          </div>
          <Field label="Scanner Base URL" hint="Used when generating QR links on a local network. Set to your machine's IP, e.g. http://10.5.0.2:3000">
            <input type="text" placeholder="http://10.5.0.2:3000" value={networkBaseUrlValue} onChange={e=>{setNetworkBaseUrl(e.target.value);mark();}} style={inp} />
          </Field>
          {/* Strategy explainer cards */}
          <div>
            <div style={{ fontSize:10, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase" as const, color:C.outerGreen, marginBottom:10 }}>Strategy Comparison</div>
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {[
                { id:"uuid",      icon:Fingerprint, label:"Secure UUID",     desc:"Simple unique identifier — fast, no decryption needed. Best for internal networks." },
                { id:"encrypted", icon:Lock,        label:"Encrypted Token", desc:"AES-encrypted payload — cannot be decoded without the server key." },
                { id:"signed",    icon:ShieldCheck, label:"Signed JWT",      desc:"Tamper-proof JWT with expiry — verifiable without a DB call." },
              ].map(s => {
                const Icon = s.icon;
                const active = qrStrategyValue === s.id;
                return (
                  <div key={s.id} onClick={()=>{setQrStrategy(s.id);mark();}} style={{ display:"flex", gap:12, padding:"12px 14px", borderRadius:10, border:`1.5px solid ${active?C.primary:C.border}`, background:active?"#f0fdf4":"#fff", cursor:"pointer", transition:"all 0.15s" }}>
                    <div style={{ width:32, height:32, borderRadius:8, background:active?"rgba(22,163,74,0.12)":C.surface2, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                      <Icon size={14} color={active?C.primary:C.outerGreen} />
                    </div>
                    <div>
                      <div style={{ fontSize:12, fontWeight:700, color:active?C.primary:C.primaryDark }}>{s.label}</div>
                      <div style={{ fontSize:11, color:C.outerGreen, marginTop:2, lineHeight:1.5 }}>{s.desc}</div>
                    </div>
                    {active && <CheckCircle2 size={16} color={C.primary} style={{ marginLeft:"auto", flexShrink:0 }} />}
                  </div>
                );
              })}
            </div>
          </div>
          <InfoBox type="warning">Expiry changes apply to <strong>new tokens only</strong>. Existing tokens keep their original expiry date.</InfoBox>
        </div>
      );

      case "data": return (
        <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
            <Field label="Retention Period">
              <Dropdown value={retentionValue} options={RETENTION_OPTS} onChange={v=>{setRetention(v);mark();}} size="md" fullWidth align="left" />
            </Field>
            <Field label="Backup Frequency">
              <Dropdown value={backupFreqValue} options={BACKUP_FREQ_OPTS} onChange={v=>{setBackupFreq(v);mark();}} size="md" fullWidth align="left" />
            </Field>
            <Field label="Backup Time">
              <input type="time" value={backupTimeValue} onChange={e=>{setBackupTime(e.target.value);mark();}} style={inp} />
            </Field>
            <Field label="Export Format">
              <Dropdown value={exportFormatValue} options={EXPORT_FORMAT_OPTS} onChange={v=>{setExportFormat(v);mark();}} size="md" fullWidth align="left" />
            </Field>
          </div>
          <div style={{ display:"flex", gap:9, flexWrap:"wrap" }}>
            <GhostBtn icon={Download} onClick={handleBackupExport}>Download Backup</GhostBtn>
          </div>
          <InfoBox type="info">Backups are encrypted at rest and stored securely. Retention policy applies to attendance logs only — employee records are kept indefinitely.</InfoBox>
        </div>
      );
    }
  };

  return (
    <>
      <style>{`
        @keyframes fadeUp { from { opacity:0; transform:translateY(8px) } to { opacity:1; transform:none } }
        .settings-input:focus { border-color: ${C.primary} !important; box-shadow: 0 0 0 3px rgba(22,163,74,0.12) !important; }
        .tab-btn:hover { background: ${C.surface2} !important; }
      `}</style>

      <div style={{ display:"flex", flexDirection:"column", gap:20 }}>

        {/* ── Header ── */}
        <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", flexWrap:"wrap", gap:14 }}>
          <div>
            <div style={{ display:"flex", alignItems:"center", gap:9, marginBottom:6 }}>
              <div style={{ width:34, height:34, borderRadius:9, background:C.surface2, border:`1px solid ${C.border}`, display:"flex", alignItems:"center", justifyContent:"center" }}>
                <Settings size={16} color={C.primary} />
              </div>
              <h1 style={{ fontSize:22, fontWeight:800, color:C.primaryDark, margin:0, letterSpacing:"-0.03em" }}>Settings</h1>
            </div>
            <p style={{ fontSize:12, color:C.outerGreen, margin:0 }}>Configure organisation, attendance rules, security, QR tokens, notifications, and data preferences.</p>
          </div>
          <div style={{ display:"flex", gap:9 }}>
            <button onClick={handleBackupExport} style={{ display:"flex", alignItems:"center", gap:7, padding:"9px 15px", borderRadius:9, cursor:"pointer", border:`1px solid ${C.border}`, background:"#fff", color:C.primaryDark, fontSize:12, fontWeight:600, fontFamily:"inherit" }}>
              <Download size={13} /> Export Backup
            </button>
            <button onClick={handleSave} disabled={!dirty} style={{ display:"flex", alignItems:"center", gap:7, padding:"9px 18px", borderRadius:9, cursor:dirty?"pointer":"not-allowed", border:"none", background:saved?"#15803d":dirty?C.primary:C.border, color:"#fff", fontSize:12, fontWeight:700, fontFamily:"inherit", transition:"background 0.2s", opacity:dirty?1:0.65 }}>
              {saved ? <><CheckCircle2 size={13}/> Saved!</> : <><Save size={13}/> Save Changes</>}
            </button>
          </div>
        </div>

        {/* ── Toast ── */}
        {toast && (
          <div style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 16px", borderRadius:10, background:toast.type==="success"?"#ecfdf5":toast.type==="warning"?C.amberBg:C.surface2, border:`1px solid ${toast.type==="success"?"rgba(22,163,74,0.2)":toast.type==="warning"?C.amberBorder:C.border}`, animation:"fadeUp 0.2s ease" }}>
            {toast.type==="success"?<CheckCircle2 size={14} color={C.primary}/>:toast.type==="warning"?<AlertTriangle size={14} color={C.amber}/>:<Info size={14} color={C.outerGreen}/>}
            <span style={{ fontSize:12, fontWeight:600, color:toast.type==="success"?C.primary:toast.type==="warning"?C.amber:C.outerGreen }}>{toast.text}</span>
            <button onClick={()=>setToast(null)} style={{ marginLeft:"auto", border:"none", background:"none", cursor:"pointer", padding:2 }}><X size={12} color={C.outerGreen}/></button>
          </div>
        )}

        {/* ── Status chips ── */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))", gap:10 }}>
          <StatChip icon={ShieldCheck} label="AUTH"          value={twoFactorValue?"Enabled":"Disabled"} active={twoFactorValue} />
          <StatChip icon={Database}    label="Backup"        value={`${backupFreqValue} · ${backupTimeValue}`} active />
          <StatChip icon={KeyRound}    label="Token Expiry"  value={`${tokenExpiryValue} days`} active />
          <StatChip icon={Wifi}        label="Maintenance"   value={maintenanceModeValue?"Active":"Normal"} active={!maintenanceModeValue} />
        </div>

        {/* ── Tab nav + content ── */}
        <div style={{ background:"#fff", borderRadius:16, border:`1px solid ${C.border}`, overflow:"hidden", boxShadow:"0 1px 3px rgba(15,23,42,0.05)" }}>
          {/* Tab bar */}
          <div style={{ display:"flex", borderBottom:`1px solid ${C.surface2}`, overflowX:"auto", padding:"0 4px" }}>
            {TABS.map(tab => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  className="tab-btn"
                  onClick={()=>setActiveTab(tab.id)}
                  style={{ display:"flex", alignItems:"center", gap:7, padding:"13px 18px", border:"none", background:"transparent", cursor:"pointer", fontSize:12, fontWeight:active?700:500, color:active?C.primary:C.outerGreen, borderBottom:`2px solid ${active?C.primary:"transparent"}`, marginBottom:-1, whiteSpace:"nowrap" as const, transition:"color 0.12s", fontFamily:"inherit", flexShrink:0 }}
                >
                  <Icon size={13} />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab body */}
          <div style={{ padding:"24px 24px 28px" }}>
            {renderTab()}
          </div>
        </div>

      </div>
    </>
  );
}
