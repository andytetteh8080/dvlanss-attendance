"use client";

import { useMemo, useState, type CSSProperties, type ReactNode, type ElementType } from "react";
import {
  BarChart3, Download, FileSpreadsheet, CalendarDays, Clock,
  UserX, Mail, TrendingUp, TrendingDown, Building2,
  Sparkles, ArrowUpRight, Users, CheckCircle2, UserPlus,
} from "lucide-react";
import { downloadCsv, downloadXlsx } from "../../utils/export";
import useSWR from "swr";
import { DateRangePicker, type DateRange } from "@/components/datepicker";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const C = {
  primaryDark: "#0f172a",
  primary:     "#16a34a",
  outerGreen:  "#475569",
  golden:      "#facc15",
  red:         "#dc2626",
  surface:     "#f8fafc",
  surface2:    "#f1f5f9",
  border:      "#e2e8f0",
};

type Period     = "today" | "week" | "month" | "custom";
type DailyPoint = { date: string; percentage: number };
type DeptRow    = { departmentName: string; present: number; late: number; absent: number; total: number; attendanceRate: number; trend?: number };
type GenderRow  = { gender: string; present: number; late: number; absent: number; total: number; attendanceRate: number; trend?: number };
type DailyStat  = { date: string; present: number; late: number; absent: number; attendanceRate: number };
type LateRow    = { date: string; staffId: string; name: string; department: string; checkIn: string };
type AbsenceRow = { date: string; staffId: string; name: string; department: string };
type ExportRow  = Record<string, string | number>;

function fmtDate(raw: string) {
  const d = new Date(raw.includes("T") ? raw : `${raw}T00:00:00`);
  return isNaN(d.getTime()) ? raw : d.toLocaleDateString("en-GB", { day:"2-digit", month:"short" });
}

function periodRange(p: Period, custom?: DateRange): { startDate: string; endDate: string } {
  if (p === "custom" && custom?.from) {
    const start = custom.from.toISOString().slice(0, 10);
    const end   = custom.to ? custom.to.toISOString().slice(0, 10) : start;
    return { startDate: start, endDate: end };
  }
  const today = new Date();
  const end   = today.toISOString().slice(0, 10);
  if (p === "today") return { startDate: end, endDate: end };
  if (p === "week")  { const d = new Date(today); d.setDate(d.getDate() - 6); return { startDate: d.toISOString().slice(0, 10), endDate: end }; }
  const d = new Date(today.getFullYear(), today.getMonth(), 1);
  return { startDate: d.toISOString().slice(0, 10), endDate: end };
}

// ─── SVG charts ───────────────────────────────────────────────────────────────
function AreaSparkline({ values, labels }: { values: number[]; labels: string[] }) {
  if (values.length < 2) return <EmptyChart label="Not enough trend data yet." />;
  const W = 460, H = 90, padX = 6, padY = 8, botPad = 20;
  const max = Math.max(...values, 1), min = Math.min(...values, 0), range = max - min || 1;
  const xs  = values.map((_, i) => padX + (i / (values.length - 1)) * (W - padX * 2));
  const ys  = values.map((v)    => padY + ((max - v) / range) * (H - padY - botPad));
  const line = xs.map((x, i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${ys[i].toFixed(1)}`).join(" ");
  const area = `${line} L${xs[xs.length-1].toFixed(1)},${H-botPad} L${xs[0].toFixed(1)},${H-botPad} Z`;
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ overflow:"visible", display:"block" }}>
      <defs><linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={C.primary} stopOpacity="0.15" /><stop offset="100%" stopColor={C.primary} stopOpacity="0" /></linearGradient></defs>
      {[0,25,50,75,100].map(v => { const y = padY + ((max - v) / range) * (H - padY - botPad); if (y < padY-2 || y > H-botPad+2) return null; return <line key={v} x1={padX} x2={W-padX} y1={y} y2={y} stroke={C.surface2} strokeWidth="1" />; })}
      <path d={area} fill="url(#sparkGrad)" />
      <path d={line} fill="none" stroke={C.primary} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {xs.map((x, i) => (<g key={i}><circle cx={x} cy={ys[i]} r="3.5" fill="#fff" stroke={C.primary} strokeWidth="1.5" /><text x={x} y={H-5} textAnchor="middle" fontSize="9" fill={C.outerGreen} fontWeight="600">{labels[i]}</text></g>))}
    </svg>
  );
}

function GroupedBar({ daily }: { daily: DailyStat[] }) {
  if (!daily?.length) return <EmptyChart label="No daily data for this period." />;
  const W = 500, H = 120, padT = 10, padB = 28, padX = 18;
  const innerW = W - padX*2, innerH = H - padT - padB, slotW = innerW / daily.length;
  const barW = Math.max(Math.min(slotW * 0.22, 16), 5), gap = 2;
  const max = Math.max(...daily.flatMap(d => [d.present, d.late, d.absent]), 1);
  const ticks = [0, Math.ceil(max / 2), max];
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display:"block", overflow:"visible" }}>
      {ticks.map(t => { const y = padT + innerH - (t/max)*innerH; return (<g key={t}><line x1={padX} x2={W-padX} y1={y} y2={y} stroke={C.surface2} strokeWidth="1" /><text x={padX-4} y={y+3.5} textAnchor="end" fontSize="8" fill={C.outerGreen}>{t}</text></g>); })}
      {daily.map((d, i) => { const cx = padX + i*slotW + slotW/2; const bars = [{v:d.present,color:C.primary,x:cx-barW-gap},{v:d.late,color:C.golden,x:cx},{v:d.absent,color:C.red,x:cx+barW+gap}]; return (<g key={i}>{bars.map((b,j) => { const bh = Math.max((b.v/max)*innerH, b.v>0?2:0); return <rect key={j} x={b.x-barW/2} y={padT+innerH-bh} width={barW} height={bh} rx={2.5} fill={b.color} opacity={0.9} />; })}<text x={cx} y={H-10} textAnchor="middle" fontSize="9" fill={C.outerGreen} fontWeight="600">{fmtDate(d.date)}</text></g>); })}
    </svg>
  );
}

function Donut({ present, late, absent }: { present: number; late: number; absent: number }) {
  const total = present + late + absent || 1, R = 50, stroke = 16, cx = 62, cy = 62;
  const segs = [{v:present,color:C.primary},{v:late,color:C.golden},{v:absent,color:C.red}];
  let angle = -Math.PI / 2;
  const arcs = segs.map(s => { const sweep = (s.v/total)*2*Math.PI; const x1=cx+R*Math.cos(angle),y1=cy+R*Math.sin(angle); angle+=sweep; const x2=cx+R*Math.cos(angle),y2=cy+R*Math.sin(angle); return {d:`M${x1.toFixed(2)} ${y1.toFixed(2)} A${R} ${R} 0 ${sweep>Math.PI?1:0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,color:s.color,sweep}; });
  return (
    <svg width={124} height={124} viewBox="0 0 124 124">
      <circle cx={cx} cy={cy} r={R} fill="none" stroke={C.surface2} strokeWidth={stroke} />
      {arcs.map((a,i) => a.sweep>0.015 ? <path key={i} d={a.d} fill="none" stroke={a.color} strokeWidth={stroke} strokeLinecap="butt" /> : null)}
      <text x={cx} y={cy-7}  textAnchor="middle" fontSize="20" fontWeight="800" fill={C.primaryDark}>{Math.round(((present+late)/total)*100)}%</text>
      <text x={cx} y={cy+10} textAnchor="middle" fontSize="9"  fontWeight="700" fill={C.outerGreen} letterSpacing="0.06em">RATE</text>
    </svg>
  );
}

function EmptyChart({ label }: { label: string }) {
  return <div style={{ display:"flex", alignItems:"center", justifyContent:"center", minHeight:80, color:C.outerGreen, fontSize:12 }}>{label}</div>;
}

// ─── KPI Card — valueColor overrides number color for the rate card ───────────
function KpiCard({ label, value, sub, icon: Icon, color, bg, border, valueColor }: {
  label: string; value: number; sub: string; icon: ElementType;
  color: string; bg: string; border: string; valueColor?: string;
}) {
  return (
    <div style={{ padding:"18px 20px", borderRadius:14, background:bg, border:`1px solid ${border}`, display:"flex", flexDirection:"column", gap:12, boxShadow:"0 1px 2px rgba(15,23,42,0.04)" }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <span style={{ fontSize:10, fontWeight:700, letterSpacing:"0.09em", textTransform:"uppercase" as const, color }}>{label}</span>
        <div style={{ width:30, height:30, borderRadius:8, background:`${color}18`, display:"flex", alignItems:"center", justifyContent:"center" }}>
          <Icon size={13} color={color} />
        </div>
      </div>
      <div style={{ fontSize:34, fontWeight:800, color: valueColor ?? C.primaryDark, lineHeight:1, letterSpacing:"-0.04em" }}>
        {label === "Attendance Rate" ? `${value}%` : value.toLocaleString()}
      </div>
      <div style={{ fontSize:11, color, fontWeight:500 }}>{sub}</div>
    </div>
  );
}

function ExportCard({ title, desc, icon: Icon, format, accent, accentBg, onExport }: {
  title: string; desc: string; icon: ElementType; format: string; accent: string; accentBg: string; onExport: () => void;
}) {
  return (
    <div style={{ borderRadius:12, padding:"14px 16px", background:"#fff", border:`1px solid ${C.border}`, display:"flex", flexDirection:"column", gap:12 }}>
      <div style={{ display:"flex", alignItems:"flex-start", gap:10 }}>
        <div style={{ width:32, height:32, borderRadius:8, flexShrink:0, background:accentBg, display:"flex", alignItems:"center", justifyContent:"center" }}><Icon size={14} color={accent} /></div>
        <div><div style={{ fontSize:13, fontWeight:700, color:C.primaryDark }}>{title}</div><div style={{ fontSize:11, color:C.outerGreen, marginTop:2, lineHeight:1.5 }}>{desc}</div></div>
      </div>
      <button onClick={onExport} style={{ display:"flex", alignItems:"center", gap:6, alignSelf:"flex-start", padding:"6px 12px", borderRadius:7, cursor:"pointer", border:`1px solid ${accent}44`, background:accentBg, color:accent, fontSize:11, fontWeight:700, fontFamily:"inherit" }}>
        <Download size={11} /> Export {format}
      </button>
    </div>
  );
}

function DeptBar({ name, present, total, trend, icon: Icon }: { name: string; present: number; total: number; trend: number; icon?: ElementType }) {
  const pct = total > 0 ? Math.round((present/total)*100) : 0, isUp = trend > 0;
  const barColor = pct >= 90 ? C.primary : pct >= 75 ? C.golden : C.red;
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <div style={{ display:"flex", alignItems:"center", gap:5 }}>
          {Icon && <Icon size={10} color={C.outerGreen} />}
          <span style={{ fontSize:12, fontWeight:600, color:C.primaryDark }}>{name}</span>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          {trend !== 0 && <span style={{ display:"flex", alignItems:"center", gap:2, fontSize:10, fontWeight:700, color:isUp?C.primary:C.red }}>{isUp?<TrendingUp size={9}/>:<TrendingDown size={9}/>}{isUp?"+":""}{trend}%</span>}
          <span style={{ fontSize:11, color:C.outerGreen }}>{present}/{total} · <strong style={{ color:C.primaryDark }}>{pct}%</strong></span>
        </div>
      </div>
      <div style={{ height:7, borderRadius:100, background:C.surface2, overflow:"hidden" }}><div style={{ height:"100%", width:`${pct}%`, background:barColor, borderRadius:100, transition:"width 0.5s ease" }} /></div>
    </div>
  );
}

function Card({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div style={{ background:"#fff", borderRadius:16, border:`1px solid ${C.border}`, overflow:"hidden", boxShadow:"0 1px 3px rgba(15,23,42,0.05)", ...style }}>{children}</div>;
}
function CardHead({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div style={{ padding:"14px 20px", borderBottom:`1px solid ${C.surface2}`, display:"flex", alignItems:"center", justifyContent:"space-between", gap:12 }}>
      <div><div style={{ fontSize:14, fontWeight:700, color:C.primaryDark }}>{title}</div>{sub && <div style={{ fontSize:11, color:C.outerGreen, marginTop:2 }}>{sub}</div>}</div>
      {action}
    </div>
  );
}

function LateTable({ rows }: { rows: LateRow[] }) {
  if (!rows.length) return <div style={{ padding:"28px 20px", textAlign:"center", color:C.outerGreen, fontSize:12 }}>No late arrivals in this period.</div>;
  return (
    <div style={{ overflowX:"auto" }}>
      <table style={{ width:"100%", minWidth:400, borderCollapse:"collapse", fontSize:12 }}>
        <thead><tr style={{ background:C.surface }}>{["Date","Employee","Dept","Check-In"].map(h=><th key={h} style={{ padding:"8px 14px", textAlign:"left", fontSize:10, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase" as const, color:C.outerGreen, whiteSpace:"nowrap" as const }}>{h}</th>)}</tr></thead>
        <tbody>{rows.slice(0,6).map((r,i)=>(
          <tr key={i} style={{ borderTop:`1px solid ${C.surface2}` }}>
            <td style={{ padding:"9px 14px", color:C.outerGreen, whiteSpace:"nowrap" as const }}>{fmtDate(r.date)}</td>
            <td style={{ padding:"9px 14px" }}><div style={{ fontWeight:600, color:C.primaryDark }}>{r.name}</div><div style={{ fontSize:10, color:C.outerGreen }}>{r.staffId}</div></td>
            <td style={{ padding:"9px 14px", color:C.outerGreen }}>{r.department}</td>
            <td style={{ padding:"9px 14px" }}><span style={{ display:"inline-flex", alignItems:"center", gap:4, padding:"3px 8px", borderRadius:100, background:"#FFFDE7", border:"1px solid #facc15", color:"#7A5C00", fontSize:11, fontWeight:600 }}><Clock size={10}/>{r.checkIn}</span></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function AbsenceTable({ rows }: { rows: AbsenceRow[] }) {
  if (!rows.length) return <div style={{ padding:"28px 20px", textAlign:"center", color:C.outerGreen, fontSize:12 }}>No absences in this period.</div>;
  return (
    <div style={{ overflowX:"auto" }}>
      <table style={{ width:"100%", minWidth:360, borderCollapse:"collapse", fontSize:12 }}>
        <thead><tr style={{ background:C.surface }}>{["Date","Employee","Department"].map(h=><th key={h} style={{ padding:"8px 14px", textAlign:"left", fontSize:10, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase" as const, color:C.outerGreen }}>{h}</th>)}</tr></thead>
        <tbody>{rows.slice(0,6).map((r,i)=>(
          <tr key={i} style={{ borderTop:`1px solid ${C.surface2}` }}>
            <td style={{ padding:"9px 14px", color:C.outerGreen, whiteSpace:"nowrap" as const }}>{fmtDate(r.date)}</td>
            <td style={{ padding:"9px 14px" }}><div style={{ fontWeight:600, color:C.primaryDark }}>{r.name}</div><div style={{ fontSize:10, color:C.outerGreen }}>{r.staffId}</div></td>
            <td style={{ padding:"9px 14px", color:C.outerGreen }}>{r.department}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

const EXPORT_CARDS = [
  { title:"Daily Summary",  desc:"Present, late and absent counts per day.",    icon:CalendarDays,    format:"CSV",   accent:C.primary,    accentBg:"#E8F5E9" },
  { title:"Monthly Report", desc:"Full attendance breakdown by department.",     icon:FileSpreadsheet, format:"Excel", accent:C.outerGreen, accentBg:"#F0F4E8" },
  { title:"Late Arrivals",  desc:"All employees who checked in after cut-off.",  icon:Clock,           format:"CSV",   accent:"#7A5C00",    accentBg:"#FFFDE7" },
  { title:"Absence Report", desc:"Employees with no scan on selected days.",     icon:UserX,           format:"CSV",   accent:C.red,        accentBg:"#FFEBEE" },
];

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function ReportsPage() {
  const [period,    setPeriod]    = useState<Period>("week");
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);

  const { startDate, endDate } = periodRange(period, dateRange);

  const { data: weeklyTrend  } = useSWR<DailyPoint[]>("/api/attendance/trend", fetcher);
  const { data: rangeSummary } = useSWR<{ present:number; late:number; absent:number; byDepartment:DeptRow[]; byGender:GenderRow[]; daily:DailyStat[] }>(`/api/attendance/range-summary?startDate=${startDate}&endDate=${endDate}`, fetcher);
  const { data: lateArrivals } = useSWR<LateRow[]>(`/api/attendance/late-arrivals?startDate=${startDate}&endDate=${endDate}`, fetcher);
  const { data: absenceRows  } = useSWR<AbsenceRow[]>(`/api/attendance/absence-report?startDate=${startDate}&endDate=${endDate}`, fetcher);

  const trendValues = useMemo(() => (Array.isArray(weeklyTrend)?weeklyTrend:[]).map(p=>p.percentage), [weeklyTrend]);
  const trendLabels = useMemo(() => (Array.isArray(weeklyTrend)?weeklyTrend:[]).map(p=>new Date(p.date).toLocaleDateString("en-GB",{weekday:"short"})), [weeklyTrend]);
  const avgRate     = useMemo(() => trendValues.length ? Math.round(trendValues.reduce((a,b)=>a+b,0)/trendValues.length) : 0, [trendValues]);

  const presentCount = rangeSummary?.present ?? 0;
  const lateCount    = rangeSummary?.late    ?? 0;
  const absentCount  = absenceRows?.length   ?? rangeSummary?.absent ?? 0;
  const totalCount   = presentCount + lateCount + absentCount;
  const attendRate   = totalCount > 0 ? Math.round(((presentCount+lateCount)/totalCount)*100) : 0;

  const deptRows  = useMemo(() => (Array.isArray(rangeSummary?.byDepartment)?rangeSummary!.byDepartment:[]).map(d=>({name:d.departmentName,present:d.present+d.late,total:d.total,trend:d.trend??0})), [rangeSummary]);
  const genderRows = useMemo(() => (Array.isArray(rangeSummary?.byGender)?rangeSummary!.byGender:[]).map(g=>({name:g.gender,present:g.present+g.late,total:g.total,trend:g.trend??0})), [rangeSummary]);
  const dailyData = useMemo(() => Array.isArray(rangeSummary?.daily)?rangeSummary!.daily:[], [rangeSummary]);

  const handleExport = (title: string, format: string) => {
    const safe = title.toLowerCase().replace(/\s+/g, "-");
    let rows: ExportRow[] = [];
    if (title === "Daily Summary") {
      rows = dailyData.map((d) => ({ Date: d.date, Present: d.present, Late: d.late, Absent: d.absent, "Rate %": d.attendanceRate }));
  
      rows = (lateArrivals ?? []).map((r) => ({ Date: r.date, ID: r.staffId, Name: r.name, Department: r.department, "Check-In": r.checkIn }));
    } else if (title === "Absence Report") {
      rows = (absenceRows ?? []).map((r) => ({ Date: r.date, ID: r.staffId, Name: r.name, Department: r.department, Status: "Absent" }));
    }

    if (format === "Excel") {
      downloadXlsx(rows, `${safe}.xlsx`, title);
    } else {
      downloadCsv(rows, `${safe}.csv`);
    }
  };

  // ── Rate card always light blue, text color matches health of rate ──────────
  const rateBg     = "#e0f2fe";           // always sky-100
  const rateBorder = "#bae6fd";           // always sky-200
  const rateLabel  = "#0369a1";           // sky-700 — label + icon color
  const rateValue  = attendRate === 0 ? C.primaryDark
                   : attendRate >= 80 ? "#0f4c22"
                   : attendRate >= 60 ? "#92400e"
                   :                   "#991b1b";

  const periodLabel = period==="today"?"Today":period==="week"?"Last 7 days":period==="month"?"This month":"Custom range";

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20, background:C.surface, padding:"18px 20px 28px", borderRadius:18, maxWidth:1240, margin:"0 auto" }}>

      {/* ── Header ── */}
      <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", flexWrap:"wrap", gap:16 }}>
        <div>
          <div style={{ display:"flex", alignItems:"center", gap:9, marginBottom:6 }}>
            <div style={{ width:34, height:34, borderRadius:9, background:C.surface2, border:`1px solid ${C.border}`, display:"flex", alignItems:"center", justifyContent:"center" }}>
              <BarChart3 size={16} color={C.primary} />
            </div>
            <h1 style={{ fontSize:22, fontWeight:800, color:C.primaryDark, margin:0, letterSpacing:"-0.03em" }}>Reports & Analytics</h1>
          </div>
          <p style={{ fontSize:12, color:C.outerGreen, margin:0 }}>Generate exports and review attendance summaries across all departments.</p>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
          <a href="/admin/employees" style={{ display:"flex", alignItems:"center", gap:7, padding:"9px 14px", borderRadius:9, cursor:"pointer", border:`1px solid ${C.border}`, background:"#fff", color:C.primaryDark, fontSize:12, fontWeight:600, fontFamily:"inherit", textDecoration:"none", boxShadow:"0 1px 2px rgba(15,23,42,0.04)" }}>
            <UserPlus size={13} /> Add Employee
          </a>
          <button style={{ display:"flex", alignItems:"center", gap:7, padding:"9px 14px", borderRadius:9, cursor:"pointer", border:`1px solid ${C.border}`, background:"#fff", color:C.primaryDark, fontSize:12, fontWeight:600, fontFamily:"inherit", boxShadow:"0 1px 2px rgba(15,23,42,0.04)" }}>
            <Mail size={13} /> Email Reports
          </button>
        </div>
      </div>

      {/* ── Period controls ── */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:12 }}>
        <div style={{ display:"flex", gap:3, background:C.surface2, borderRadius:10, padding:3, border:`1px solid ${C.border}` }}>
          {(["today","week","month"] as Period[]).map(p => (
            <button key={p} onClick={()=>{setPeriod(p);setDateRange(undefined);}}
              style={{ padding:"5px 13px", borderRadius:7, border:"none", cursor:"pointer", background:period===p?"#fff":"transparent", color:period===p?C.primaryDark:C.outerGreen, fontSize:11, fontWeight:600, fontFamily:"inherit", boxShadow:period===p?"0 1px 3px rgba(15,23,42,0.08)":"none", transition:"all 0.12s", whiteSpace:"nowrap" as const }}>
              {p==="today"?"Today":p==="week"?"Last 7 days":"This month"}
            </button>
          ))}
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8, padding:"3px 3px 3px 10px", borderRadius:10, background:period==="custom"?"#f0fdf4":C.surface2, border:`1px solid ${period==="custom"?"rgba(22,163,74,0.3)":C.border}`, transition:"all 0.12s" }}>
          <span style={{ fontSize:11, fontWeight:600, color:period==="custom"?C.primary:C.outerGreen, whiteSpace:"nowrap" as const }}>Custom</span>
          <DateRangePicker
            value={dateRange??null}
            onChange={range=>{setDateRange(range);setPeriod(range?.from?"custom":"week");}}
            mode="range" placeholder="Pick dates…" size="sm" align="right"
          />
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(160px, 1fr))", gap:12 }}>
        <KpiCard label="Total Scans"     value={totalCount}   sub="Logged in period"                icon={Users}        color={C.outerGreen} bg={C.surface2} border={C.border}            />
        <KpiCard label="Present"         value={presentCount} sub={`On time · ${periodLabel}`}       icon={CheckCircle2} color={C.primary}    bg="#f0fdf4"    border="rgba(22,163,74,0.2)" />
        <KpiCard label="Late"            value={lateCount}    sub="After cut-off time"              icon={Clock}        color="#92400e"       bg="#fffbeb"    border="#fde68a"             />
        <KpiCard label="Absent"          value={absentCount}  sub="No scan recorded"                icon={UserX}        color={C.red}         bg="#fef2f2"    border="rgba(220,38,38,0.2)" />
        {/* ── Attendance Rate — always light blue card, number color reflects health ── */}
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

      {/* ── Trend + Donut ── */}
      <div style={{ display:"flex", flexWrap:"wrap", gap:14 }}>
        <Card style={{ flex:"1 1 320px" }}>
          <CardHead title="Attendance Trend" sub="Daily attendance rate — last 7 check-in days"
            action={<div style={{ display:"flex", alignItems:"center", gap:5, padding:"4px 10px", borderRadius:8, background:"rgba(22,163,74,0.08)", border:"1px solid rgba(22,163,74,0.18)" }}><Sparkles size={11} color={C.primary}/><span style={{ fontSize:12, fontWeight:700, color:C.primary }}>{avgRate}% avg</span></div>}
          />
          <div style={{ padding:"16px 20px 12px" }}><AreaSparkline values={trendValues} labels={trendLabels} /></div>
        </Card>
        <Card style={{ width:220, flexShrink:0, display:"flex", flexDirection:"column" }}>
          <CardHead title="Split" sub={periodLabel} />
          <div style={{ padding:"16px 20px 20px", display:"flex", flexDirection:"column", alignItems:"center", gap:14, flex:1 }}>
            <Donut present={presentCount} late={lateCount} absent={absentCount} />
            <div style={{ width:"100%", display:"flex", flexDirection:"column", gap:7 }}>
              {[{label:"Present",value:presentCount,color:C.primary},{label:"Late",value:lateCount,color:C.golden},{label:"Absent",value:absentCount,color:C.red}].map(s=>(
                <div key={s.label} style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                  <div style={{ display:"flex", alignItems:"center", gap:6 }}><div style={{ width:8, height:8, borderRadius:2, background:s.color }}/><span style={{ fontSize:11, color:C.outerGreen }}>{s.label}</span></div>
                  <span style={{ fontSize:12, fontWeight:700, color:s.color }}>{s.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* ── Daily bar chart ── */}
      <Card>
        <CardHead title="Daily Breakdown" sub="Present · Late · Absent per day in selected period" />
        <div style={{ padding:"16px 20px" }}>
          <GroupedBar daily={dailyData} />
          {dailyData.length > 0 && (
            <div style={{ display:"flex", gap:16, marginTop:10, paddingTop:10, borderTop:`1px solid ${C.surface2}` }}>
              {[{label:"Present",color:C.primary},{label:"Late",color:C.golden},{label:"Absent",color:C.red}].map(l=>(
                <div key={l.label} style={{ display:"flex", alignItems:"center", gap:5 }}><div style={{ width:10, height:10, borderRadius:3, background:l.color }}/><span style={{ fontSize:11, color:C.outerGreen, fontWeight:500 }}>{l.label}</span></div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* ── Export + Department ── */}
      <div style={{ display:"flex", flexWrap:"wrap", gap:16 }}>
        <Card style={{ flex:"1 1 360px" }}>
          <CardHead title="Export Attendance" sub={`Download reports for ${periodLabel.toLowerCase()}`} />
          <div style={{ padding:"16px 20px", display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(200px, 1fr))", gap:12 }}>
            {EXPORT_CARDS.map(card=><ExportCard key={card.title} {...card} onExport={()=>handleExport(card.title,card.format)} />)}
          </div>
        </Card>
        <Card style={{ flex:"1 1 240px", display:"flex", flexDirection:"column" }}>
          <CardHead title="By Department" sub="Attendance rate with trend" />
          <div style={{ padding:"16px 20px", flex:1, display:"flex", flexDirection:"column", gap:14 }}>
            {deptRows.length===0 ? <EmptyChart label="No department data." /> : deptRows.map(d=><DeptBar key={d.name} {...d} icon={Building2} />)}
          </div>
          <div style={{ padding:"10px 20px", borderTop:`1px solid ${C.surface2}`, display:"flex", gap:12 }}>
            {[{label:"≥ 90%",color:C.primary},{label:"75–89%",color:C.golden},{label:"< 75%",color:C.red}].map(l=>(
              <div key={l.label} style={{ display:"flex", alignItems:"center", gap:5 }}><div style={{ width:8, height:8, borderRadius:2, background:l.color }}/><span style={{ fontSize:10, color:C.outerGreen, fontWeight:500 }}>{l.label}</span></div>
            ))}
          </div>
        </Card>
        <Card style={{ flex:"1 1 240px", display:"flex", flexDirection:"column" }}>
          <CardHead title="By Gender" sub="Attendance rate with trend" />
          <div style={{ padding:"16px 20px", flex:1, display:"flex", flexDirection:"column", gap:14 }}>
            {genderRows.length===0 ? <EmptyChart label="No gender data." /> : genderRows.map(g=><DeptBar key={g.name} {...g} icon={Users} />)}
          </div>
        </Card>
      </div>

      {/* ── Late arrivals + Absences ── */}
      <div style={{ display:"flex", flexWrap:"wrap", gap:16 }}>
        <Card style={{ flex:"1 1 300px" }}>
          <CardHead title="Late Arrivals" sub={`${lateArrivals?.length??0} record${(lateArrivals?.length??0)!==1?"s":""} · ${periodLabel}`}
            action={lateArrivals?.length ? <button onClick={()=>handleExport("Late Arrivals","CSV")} style={{ display:"flex", alignItems:"center", gap:5, padding:"5px 10px", borderRadius:7, border:`1px solid ${C.border}`, background:C.surface, color:C.primaryDark, fontSize:11, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}><Download size={10}/> CSV</button> : undefined}
          />
          <LateTable rows={lateArrivals??[]} />
          {(lateArrivals?.length??0) > 6 && (
            <div style={{ padding:"10px 14px", borderTop:`1px solid ${C.surface2}`, display:"flex", justifyContent:"flex-end" }}>
              <button onClick={()=>handleExport("Late Arrivals","CSV")} style={{ display:"flex", alignItems:"center", gap:4, background:"none", border:"none", color:C.primary, fontSize:11, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>
                Export all {lateArrivals!.length} records <ArrowUpRight size={11}/>
              </button>
            </div>
          )}
        </Card>
        <Card style={{ flex:"1 1 300px" }}>
          <CardHead title="Absences" sub={`${absenceRows?.length??0} record${(absenceRows?.length??0)!==1?"s":""} · ${periodLabel}`}
            action={absenceRows?.length ? <button onClick={()=>handleExport("Absence Report","CSV")} style={{ display:"flex", alignItems:"center", gap:5, padding:"5px 10px", borderRadius:7, border:`1px solid ${C.border}`, background:C.surface, color:C.primaryDark, fontSize:11, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}><Download size={10}/> CSV</button> : undefined}
          />
          <AbsenceTable rows={absenceRows??[]} />
          {(absenceRows?.length??0) > 6 && (
            <div style={{ padding:"10px 14px", borderTop:`1px solid ${C.surface2}`, display:"flex", justifyContent:"flex-end" }}>
              <button onClick={()=>handleExport("Absence Report","CSV")} style={{ display:"flex", alignItems:"center", gap:4, background:"none", border:"none", color:C.primary, fontSize:11, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>
                Export all {absenceRows!.length} records <ArrowUpRight size={11}/>
              </button>
            </div>
          )}
        </Card>
      </div>

    </div>
  );
}
