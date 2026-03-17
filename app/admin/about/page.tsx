"use client";

import type { ElementType, ReactNode } from "react";
import {
  QrCode, ShieldCheck, Users, Phone, Globe, Mail,
  ChevronRight, BadgeCheck, CalendarDays, Bell,
  TrendingUp, Lock, Clock, Zap, FileText,
  AlertTriangle, Activity, ScanLine, Fingerprint,
} from "lucide-react";
import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";
import { useMemo } from "react";

// ─── Tokens ───────────────────────────────────────────────────────────────────
const C = {
  primaryDark: "#0f172a",
  primary:     "#16a34a",
  outerGreen:  "#475569",
  surface:     "#f8fafc",
  surface2:    "#f1f5f9",
  border:      "#e2e8f0",
};

const VERSION = "1.0.0";
const BUILD   = "2026.02.19";

// ─── Static data ──────────────────────────────────────────────────────────────
const FEATURES = [
  { icon: ScanLine,     label: "Instant QR Check-In",      desc: "Employees scan a unique token-based QR code to record attendance in under a second — no app download required.",                 color: C.primary,     bg: "#ecfdf5"  },
  { icon: Users,        label: "Employee Management",       desc: "Add, edit, suspend, and manage all personnel records. Track service periods and departments from one dashboard.",                  color: C.outerGreen,  bg: C.surface2 },
  { icon: Activity,     label: "Live Attendance Feed",      desc: "Real-time check-in stream as it happens. See who's present, late, or absent the moment a scan is recorded.",                     color: "#0ea5e9",     bg: "#f0f9ff"  },
  { icon: Clock,        label: "Late & Absence Detection",  desc: "Configurable cut-off time automatically flags late arrivals and marks absent employees with no scan.",                             color: "#d97706",     bg: "#fffbeb"  },
  { icon: TrendingUp,   label: "Reports & Analytics",       desc: "Department-level attendance rates, trend charts, and exportable CSV/Excel reports across any date range.",                        color: "#7c3aed",     bg: "#f5f3ff"  },
  { icon: Bell,         label: "Smart Alerts",              desc: "Configurable notifications for absences, late arrivals, and system events via email or in-app alerts.",                           color: "#dc2626",     bg: "#fef2f2"  },
  { icon: ShieldCheck,  label: "Audit Trail",               desc: "Every admin action, login event, and data change is immutably logged with timestamps and actor info.",                            color: "#0f766e",     bg: "#f0fdfa"  },
  { icon: Fingerprint,  label: "Token-Based Security",      desc: "QR tokens carry no raw personal data. Each token is hashed, rotatable, and expires on schedule.",                                color: C.primaryDark, bg: C.surface2 },
];

const HOW_IT_WORKS = [
  { step: "01", title: "Employee is registered",    desc: "Admin adds the employee — a unique QR token is generated and attached to their profile."              },
  { step: "02", title: "QR code is shared",         desc: "The employee receives their personal QR code via print, email, or the in-app QR viewer."               },
  { step: "03", title: "Employee scans on arrival", desc: "At the start of the day, the employee scans their QR code at any device running AttendQR."             },
  { step: "04", title: "Record is created",         desc: "The system logs the check-in with time, device, IP, and automatically computes attendance status."      },
  { step: "05", title: "Admin reviews dashboard",   desc: "Real-time dashboard reflects presence, late arrivals, and absences across all departments."             },
];

const SECURITY = [
  { icon: Lock,          label: "No raw data in QR",       desc: "Tokens are opaque identifiers — scanning reveals nothing without server-side lookup."  },
  { icon: ShieldCheck,   label: "Immutable audit log",     desc: "Every system event is write-once and tamper-evident."                                   },
  { icon: Zap,           label: "Auto-expiring tokens",    desc: "QR tokens can be rotated or invalidated instantly from the admin dashboard."            },
  { icon: AlertTriangle, label: "Late & absence alerting", desc: "Threshold-based alerts fire automatically without manual monitoring."                   },
];

const LINKS = [
  { icon: Globe,    label: "DVLA Website",   sub: "www.dvla.gov.gh",     href: "https://www.dvla.gov.gh/"          },
  { icon: Phone,    label: "Call support",   sub: "+233 203 225 948",    href: "tel:+233203225948"                  },
  { icon: Mail,     label: "Email support",  sub: "info@dvla.gov.gh",    href: "mailto:info@dvla.gov.gh"            },
  { icon: FileText, label: "Documentation",  sub: "AttendQR user guide", href: "https://www.dvla.gov.gh/attendqr"  },
];

type StatsSummary = {
  totalEmployees: number;
  attendanceRate: number;
  totalScansToday: number;
  absentToday: number;
};

// ─── Sub-components ───────────────────────────────────────────────────────────
function StatCard({ value, label, icon: Icon, accent = false }: {
  value: string; label: string; icon: ElementType; accent?: boolean;
}) {
  return (
    <div style={{
      flex: 1, minWidth: 160,
      display: "flex", alignItems: "center", gap: 14,
      padding: "18px 20px", borderRadius: 14,
      background: accent ? "linear-gradient(135deg,#ecfdf5,#d1fae5)" : "#fff",
      border: `1px solid ${accent ? "rgba(22,163,74,0.22)" : C.border}`,
      boxShadow: "0 1px 3px rgba(15,23,42,0.05)",
    }}>
      <div style={{ width: 42, height: 42, borderRadius: 12, flexShrink: 0, background: accent ? "rgba(22,163,74,0.14)" : C.surface2, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Icon size={18} color={C.primary} strokeWidth={2} />
      </div>
      <div>
        <div style={{ fontSize: 24, fontWeight: 800, color: C.primaryDark, lineHeight: 1, letterSpacing: "-0.03em" }}>{value}</div>
        <div style={{ fontSize: 11, color: C.outerGreen, marginTop: 3 }}>{label}</div>
      </div>
    </div>
  );
}

function FeatureCard({ icon: Icon, label, desc, color, bg }: {
  icon: ElementType; label: string; desc: string; color: string; bg: string;
}) {
  return (
    <div style={{ display: "flex", gap: 14, padding: "15px 16px", borderRadius: 13, background: "#fff", border: `1px solid ${C.border}` }}>
      <div style={{ width: 38, height: 38, borderRadius: 10, background: bg, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Icon size={16} color={color} />
      </div>
      <div>
        <div style={{ fontWeight: 700, fontSize: 12, color: C.primaryDark, marginBottom: 4 }}>{label}</div>
        <div style={{ fontSize: 11, color: C.outerGreen, lineHeight: 1.65 }}>{desc}</div>
      </div>
    </div>
  );
}

function Card({ children, style }: { children: ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ background: "#fff", borderRadius: 16, border: `1px solid ${C.border}`, overflow: "hidden", boxShadow: "0 1px 3px rgba(15,23,42,0.04)", ...style }}>
      {children}
    </div>
  );
}

function CardHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <div style={{ padding: "14px 20px", borderBottom: `1px solid ${C.surface2}` }}>
      <div style={{ fontWeight: 700, fontSize: 14, color: C.primaryDark }}>{title}</div>
      {sub && <div style={{ fontSize: 11, color: C.outerGreen, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function AboutPage() {
  const { data: statsData } = useSWR<StatsSummary>("/api/attendance/summary", fetcher);

  const stats = useMemo(() => [
    { icon: Users,        value: String(statsData?.totalEmployees  ?? 0),   label: "Employees registered",  accent: false },
    { icon: ShieldCheck,  value: `${statsData?.attendanceRate      ?? 0}%`, label: "Attendance compliance", accent: true  },
    { icon: CalendarDays, value: String(statsData?.totalScansToday ?? 0),   label: "Scans recorded today",  accent: false },
    { icon: Bell,         value: String(statsData?.absentToday     ?? 0),   label: "Absent today",          accent: false },
  ], [statsData]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>

      {/* ── Page header ── */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 14 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 6 }}>
            <div style={{ width: 34, height: 34, borderRadius: 9, background: C.surface2, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <QrCode size={16} color={C.primary} />
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: C.primaryDark, margin: 0, letterSpacing: "-0.03em" }}>About AttendQR</h1>
          </div>
          <p style={{ fontSize: 12, color: C.outerGreen, margin: 0 }}>System overview, features, security, and contact information.</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 5, background: "#ecfdf5", border: "1px solid rgba(22,163,74,0.2)", borderRadius: 100, padding: "5px 13px", fontSize: 11, fontWeight: 700, color: C.primary }}>
            v{VERSION}
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 5, background: C.surface2, border: `1px solid ${C.border}`, borderRadius: 100, padding: "5px 13px", fontSize: 11, fontWeight: 600, color: C.outerGreen }}>
            Build {BUILD}
          </span>
        </div>
      </div>

      {/* ── Identity hero card ── */}
      <Card>
        <div style={{ padding: "28px", display: "flex", alignItems: "flex-start", gap: 22, flexWrap: "wrap" }}>
          <div style={{ width: 72, height: 72, borderRadius: 20, background: "#ecfdf5", border: "2px solid rgba(22,163,74,0.18)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <QrCode size={36} color={C.primary} />
          </div>
          <div style={{ flex: 1, minWidth: 240 }}>
            <div style={{ fontSize: 21, fontWeight: 800, color: C.primaryDark, letterSpacing: "-0.03em", marginBottom: 6 }}>AttendQR</div>
            <p style={{ fontSize: 12, color: C.outerGreen, lineHeight: 1.75, margin: 0, maxWidth: 560 }}>
              A secure, QR-driven attendance management system built for the DVLA National Service Personnel.
              Employees clock in instantly by scanning a personal QR code while administrators gain real-time oversight
              of attendance records, full audit trails, and intelligent alerts for late arrivals and absences.
              The platform is designed to be fast, reliable, and zero-friction for every member of staff.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
              {[
                { icon: ShieldCheck, label: "Token-based QR"      },
                { icon: Lock,        label: "Tamper-proof logs"    },
                { icon: Zap,         label: "Real-time tracking"   },
                { icon: FileText,    label: "Export-ready reports" },
              ].map(({ icon: Icon, label }) => (
                <span key={label} style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "5px 11px", borderRadius: 8, background: C.surface2, border: `1px solid ${C.border}`, fontSize: 11, fontWeight: 600, color: C.outerGreen }}>
                  <Icon size={11} color={C.primary} />{label}
                </span>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 11, padding: "12px 16px", borderRadius: 13, background: C.surface, border: `1px solid ${C.border}`, flexShrink: 0 }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: C.primaryDark, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, flexShrink: 0 }}>IT</div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: C.primaryDark }}>DVLA IT TEAM</div>
              <div style={{ fontSize: 10, color: C.outerGreen }}>Project </div>
            </div>
            <BadgeCheck size={15} color={C.primary} />
          </div>
        </div>
      </Card>

      {/* ── Live stats ── */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        {stats.map((s) => <StatCard key={s.label} {...s} />)}
      </div>

      {/* ── How it works ── */}
      <Card>
        <CardHead title="How It Works" sub="The full check-in flow from registration to dashboard" />
        <div style={{ padding: "20px" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {HOW_IT_WORKS.map((step, i) => (
              <div key={step.step} style={{ display: "flex", gap: 16 }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
                  <div style={{ width: 36, height: 36, borderRadius: "50%", background: i === 0 ? C.primary : C.surface2, border: `2px solid ${i === 0 ? C.primary : C.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, color: i === 0 ? "#fff" : C.outerGreen }}>
                    {step.step}
                  </div>
                  {i < HOW_IT_WORKS.length - 1 && (
                    <div style={{ width: 2, flex: 1, minHeight: 28, background: `linear-gradient(to bottom, ${C.border}, transparent)`, margin: "3px 0" }} />
                  )}
                </div>
                <div style={{ paddingBottom: i < HOW_IT_WORKS.length - 1 ? 20 : 0, paddingTop: 6 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: C.primaryDark, marginBottom: 3 }}>{step.title}</div>
                  <div style={{ fontSize: 11, color: C.outerGreen, lineHeight: 1.65 }}>{step.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* ── Features grid ── */}
      <Card>
        <CardHead title="Core Features" sub="Everything included out of the box" />
        <div style={{ padding: "16px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 10 }}>
          {FEATURES.map((f) => <FeatureCard key={f.label} {...f} />)}
        </div>
      </Card>

      {/* ── Security + Links ── */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <Card>
          <CardHead title="Security & Privacy" sub="Commitments built into the system" />
          <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: 10 }}>
            {SECURITY.map(({ icon: Icon, label, desc }) => (
              <div key={label} style={{ display: "flex", gap: 13, padding: "13px 14px", borderRadius: 11, background: C.surface, border: `1px solid ${C.border}` }}>
                <div style={{ width: 34, height: 34, borderRadius: 9, background: "#ecfdf5", border: "1px solid rgba(22,163,74,0.15)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Icon size={15} color={C.primary} />
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: C.primaryDark, marginBottom: 3 }}>{label}</div>
                  <div style={{ fontSize: 11, color: C.outerGreen, lineHeight: 1.6 }}>{desc}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHead title="Links & Support" sub="Get in touch or read the docs" />
          <div style={{ padding: "6px 0" }}>
            {LINKS.map((lk, i) => {
              const Icon = lk.icon;
              return (
                <a
                  key={lk.label}
                  href={lk.href}
                  target={lk.href.startsWith("http") ? "_blank" : undefined}
                  rel={lk.href.startsWith("http") ? "noopener noreferrer" : undefined}
                  style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 20px", textDecoration: "none", borderBottom: i < LINKS.length - 1 ? `1px solid ${C.surface2}` : "none", transition: "background 0.1s" }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = C.surface)}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                >
                  <div style={{ width: 34, height: 34, borderRadius: 9, background: C.surface2, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <Icon size={14} color={C.outerGreen} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: C.primaryDark }}>{lk.label}</div>
                    <div style={{ fontSize: 10, color: C.outerGreen }}>{lk.sub}</div>
                  </div>
                  <ChevronRight size={13} color={C.border} />
                </a>
              );
            })}
          </div>
          <div style={{ margin: "0 16px 16px", padding: "12px 14px", borderRadius: 10, background: "#ecfdf5", border: "1px solid rgba(22,163,74,0.18)", display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: C.primary, flexShrink: 0, boxShadow: "0 0 0 3px rgba(22,163,74,0.2)" }} />
            <span style={{ fontSize: 11, color: C.outerGreen }}>System is <strong style={{ color: C.primary }}>operational</strong> · All services running normally</span>
          </div>
        </Card>
      </div>

      {/* ── Footer ── */}
      <div style={{ padding: "14px 20px", borderRadius: 14, background: C.surface, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <span style={{ fontSize: 11, color: C.outerGreen }}>© 2026 AttendQR · v{VERSION} · Build {BUILD}</span>
        <span style={{ fontSize: 11, color: C.outerGreen }}>Built for DVLA NSS · All rights reserved</span>
      </div>

    </div>
  );
}
