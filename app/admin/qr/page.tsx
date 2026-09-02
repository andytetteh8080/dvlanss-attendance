"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  QrCode,
  Download,
  Printer,
  RefreshCw,
  Copy,
  CheckCircle2,
  AlertTriangle,
  Search,
  X,
  ChevronDown,
  Users,
  Mail,
  Flame,
  TrendingUp,
  CalendarDays,
} from "lucide-react";
import useSWR from "swr";
import { C } from "../../../lib/colors";
import { avatarColor, getInitials } from "../../../lib/avatar";
import { getBaseUrl } from "../../../lib/baseUrl";
import { DVLA_DEPARTMENT } from "../../../lib/dvlaDepartment";
import { DVLA_STATION } from "../../../lib/dvlaStation";

type Employee = {
  staffId: string;
  name: string;
  avatar: string;
  departmentName: string;
  stationName?: string;
  email?: string;
  gender?: string;
  phone?: string;
  qrToken?: string;
};

const fetcher = (url: string) => fetch(url).then((r) => r.json());

function getDeptCode(name: string) {
  const dept = DVLA_DEPARTMENT.find((d) => d.name === name);
  return dept?.code || name;
}

function getStationCode(name: string) {
  const station = DVLA_STATION.find((s) => s.name === name);
  return station?.code || name;
}

function RegenModal({
  onClose,
  onConfirm,
  employeeName,
}: {
  onClose: () => void;
  onConfirm: () => void;
  employeeName: string;
}) {
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, []);

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(15,23,42,0.6)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        animation: "fade-in 0.2s ease-out",
      }}
    >
      <style>{`@keyframes fade-in { from { opacity: 0 } to { opacity: 1 } }`}</style>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 400,
          background: "#fff",
          borderRadius: 20,
          padding: 24,
          boxShadow:
            "0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)",
          maxHeight: "calc(100vh - 32px)",
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            marginBottom: 16,
          }}
        >
          <div
            style={{
              width: 50,
              height: 50,
              borderRadius: 15,
              background: "#fffbeb",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <RefreshCw size={24} color="#d97706" />
          </div>
        </div>

        <div
          style={{
            fontWeight: 800,
            fontSize: 16,
            color: C.primaryDark,
            marginBottom: 10,
            textAlign: "center",
          }}
        >
          Regenerate QR Token?
        </div>
        <div
          style={{
            fontSize: 13,
            color: C.outerGreen,
            marginBottom: 20,
            lineHeight: 1.6,
            textAlign: "center",
          }}
        >
          This will permanently{" "}
          <strong style={{ color: "#ef4444" }}>revoke</strong> the current QR
          code for{" "}
          <strong style={{ color: C.primaryDark }}>{employeeName}</strong> and
          issue a new one.
        </div>

        <div style={{ display: "flex", gap: 12 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              flex: 1,
              padding: "10px",
              borderRadius: 10,
              border: `1.5px solid ${C.border}`,
              background: "#fff",
              color: C.primaryDark,
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            style={{
              flex: 1,
              padding: "10px",
              borderRadius: 10,
              border: "none",
              background: "#d97706",
              color: "#fff",
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            Regenerate
          </button>
        </div>
      </div>
    </div>
  );
}

type EmployeePickerProps = {
  employees: Employee[];
  selected: Employee | null;
  onSelect: (emp: Employee) => void;
};

function EmployeePicker({
  employees,
  selected,
  onSelect,
}: EmployeePickerProps) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return employees.filter((e) => {
      const deptCode = getDeptCode(e.departmentName).toLowerCase();
      return (
        e.name.toLowerCase().includes(q) ||
        e.staffId.toLowerCase().includes(q) ||
        e.departmentName.toLowerCase().includes(q) ||
        deptCode.includes(q)
      );
    });
  }, [employees, search]);

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "10px 12px",
          borderRadius: 10,
          border: `2px solid ${open ? C.primary : C.border}`,
          background: "#fff",
          cursor: "pointer",
          textAlign: "left",
          transition: "all 0.15s",
        }}
      >
        {selected ? (
          <>
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                flexShrink: 0,
                background: avatarColor(selected.staffId),
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 10,
                fontWeight: 700,
              }}
            >
              {getInitials(selected.name)}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: C.primaryDark,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {selected.name}
              </div>
              <div style={{ fontSize: 10, color: C.outerGreen, marginTop: 1 }}>
                {selected.staffId} · {getDeptCode(selected.departmentName)} · {getStationCode(selected.stationName || "")}
              </div>
            </div>
          </>
        ) : (
          <span style={{ fontSize: 12, color: C.outerGreen, flex: 1 }}>
            Find an employee…
          </span>
        )}
        <ChevronDown
          size={14}
          color={C.outerGreen}
          style={{
            flexShrink: 0,
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 0.15s",
          }}
        />
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 8px)",
            left: 0,
            right: 0,
            zIndex: 100,
            background: "#fff",
            borderRadius: 14,
            border: `1px solid ${C.border}`,
            boxShadow: "0 12px 40px rgba(0,0,0,0.15)",
            animation: "fadeUp 0.15s ease",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "10px 12px",
              borderBottom: `1px solid ${C.surface2}`,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <Search size={13} color={C.outerGreen} />
            <input
              type="text"
              autoComplete="off"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID or department…"
              style={{
                flex: 1,
                border: "none",
                outline: "none",
                fontSize: 12,
                color: C.primaryDark,
                background: "none",
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                style={{
                  border: "none",
                  background: "none",
                  cursor: "pointer",
                  display: "flex",
                }}
              >
                <X size={13} color={C.outerGreen} />
              </button>
            )}
          </div>

          <div style={{ maxHeight: 220, overflowY: "auto" }}>
            {filtered.length === 0 ? (
              <div
                style={{
                  padding: "20px",
                  textAlign: "center",
                  fontSize: 12,
                  color: C.outerGreen,
                }}
              >
                No employees matched.
              </div>
            ) : (
              filtered.map((emp) => {
                const isSelected = selected?.staffId === emp.staffId;
                return (
                  <button
                    key={emp.staffId}
                    type="button"
                    onClick={() => {
                      onSelect(emp);
                      setOpen(false);
                      setSearch("");
                    }}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "9px 12px",
                      border: "none",
                      textAlign: "left",
                      cursor: "pointer",
                      background: isSelected ? "#ecfdf5" : "transparent",
                      transition: "background 0.1s",
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected)
                        e.currentTarget.style.background = C.surface;
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected)
                        e.currentTarget.style.background = isSelected
                          ? "#ecfdf5"
                          : "transparent";
                    }}
                  >
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        flexShrink: 0,
                        background: avatarColor(emp.staffId),
                        color: "#fff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 10,
                        fontWeight: 700,
                      }}
                    >
                      {getInitials(emp.name)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: C.primaryDark,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {emp.name}
                      </div>
                      <div
                        style={{
                          fontSize: 10,
                          color: C.outerGreen,
                          marginTop: 1,
                        }}
                      >
                        {emp.staffId} · {getDeptCode(emp.departmentName)} · {getStationCode(emp.stationName || "")}
                      </div>
                    </div>
                    {isSelected && <CheckCircle2 size={13} color={C.primary} />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function QrManagementPage() {
  const [selectedEmp, setSelectedEmp] = useState<Employee | null>(null);
  const [copied, setCopied] = useState(false);
  const [showRegen, setShowRegen] = useState(false);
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

  const qrRef = useRef<HTMLDivElement>(null);

  const { data: employeesRaw, mutate: mutateEmployees } = useSWR(
    "/api/employees",
    fetcher,
  );

  const employees = useMemo(
    () => (Array.isArray(employeesRaw) ? employeesRaw : []),
    [employeesRaw],
  );

  const employee = selectedEmp;

  const { data: historyData } = useSWR(
    employee ? `/api/history?staffId=${employee.staffId}` : null,
    fetcher,
  );

  const streak = useMemo(() => {
    if (!historyData?.logs) return 0;
    let s = 0;
    for (const log of historyData.logs) {
      if (log.status === "Present" || log.status === "Late") {
        s++;
      } else if (log.status === "Absent") {
        break;
      }
    }
    return s;
  }, [historyData]);

  const punctuality = historyData?.stats?.punctualityRate ?? 0;
  const serviceMonths = historyData?.employee?.serviceMonths ?? 0;
  const avgCheckIn = historyData?.stats?.avgCheckIn ?? null;

  const todayStatus = useMemo(() => {
    if (!historyData?.logs) return "Absent";
    const today = new Date().toISOString().split("T")[0];
    const todayLog = historyData.logs.find((log: { date: string }) => log.date === today);
    return todayLog ? todayLog.status : "Absent";
  }, [historyData]);

  async function copyText(value: string): Promise<boolean> {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch {}
    try {
      const input = document.createElement("textarea");
      input.value = value;
      input.style.position = "fixed";
      input.style.opacity = "0";
      input.style.pointerEvents = "none";
      document.body.appendChild(input);
      input.focus();
      input.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(input);
      return ok;
    } catch {
      return false;
    }
  }

  const qrUrl = employee?.qrToken
    ? `${getBaseUrl()}/checkin/${employee.qrToken}`
    : "";

  async function handleCopy() {
    if (!qrUrl) return;
    const ok = await copyText(qrUrl);
    if (!ok) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleRegen() {
    if (!employee) return;
    try {
      const res = await fetch(
        `/api/employees/${employee.staffId}/regenerate-qr`,
        { method: "POST" },
      );
      if (!res.ok) throw new Error("Failed to regenerate token");
      const result = await res.json();
      await mutateEmployees();
      if (result.success && result.qrToken) {
        setSelectedEmp((prev) =>
          prev ? { ...prev, qrToken: result.qrToken } : null,
        );
      }
      setShowRegen(false);
      notify("Token successfully regenerated.", "success");
    } catch (error: unknown) {
      console.error(error);
      setShowRegen(false);
      notify("Failed to regenerate token.", "warning");
    }
  }

  function handleDownload() {
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas || !employee) return;
    const url = canvas
      .toDataURL("image/png")
      .replace("image/png", "image/octet-stream");
    const a = document.createElement("a");
    a.href = url;
    a.download = `QR-${employee.staffId}.png`;
    a.click();
    notify("QR code downloaded.", "success");
  }

  function handlePrint() {
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas || !employee) return;
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>DVLA ID Card — ${employee.name}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@500;700;800&display=swap');
          body {
            margin: 0; padding: 0;
            display: flex; flex-direction: column; align-items: center; justify-content: center;
            min-height: 100vh; background: #e2e8f0; font-family: 'DM Sans', sans-serif;
            -webkit-print-color-adjust: exact; print-color-adjust: exact;
          }
          .card { width: 340px; height: 215px; background: #ffffff; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.15); border: 1px solid #cbd5e1; overflow: hidden; display: flex; flex-direction: column; position: relative; }
          .header { background: #16a34a; color: #ffffff; padding: 10px 14px; border-bottom: 4px solid #facc15; display: flex; align-items: center; gap: 12px; }
          .header img { height: 32px; object-fit: contain; }
          .header-title { font-size: 11px; font-weight: 800; line-height: 1.2; }
          .header-sub { font-size: 9px; font-weight: 700; opacity: 0.9; margin-top: 2px; }
          .body { display: flex; flex: 1; padding: 12px; gap: 14px; }
          .left-col { display: flex; flex-direction: column; align-items: center; gap: 6px; width: 100px; }
          .qr-box { width: 86px; height: 86px; background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 4px; display: flex; align-items: center; justify-content: center; }
          .qr-box img { width: 100%; height: 100%; object-fit: contain; }
          .nss-badge { font-size: 9.5px; font-weight: 800; background: #0f172a; color: #fff; padding: 4px 6px; border-radius: 4px; width: 100%; text-align: center; box-sizing: border-box; }
          .right-col { flex: 1; display: flex; flex-direction: column; gap: 8px; justify-content: flex-start; }
          .field { display: flex; flex-direction: column; gap: 2px; }
          .field-label { font-size: 8px; font-weight: 700; color: #64748b; text-transform: uppercase; }
          .field-value { font-size: 12px; font-weight: 700; color: #0f172a; }
          .name-value { font-size: 15px; font-weight: 800; color: #0f172a; }
          .footer-bar { position: absolute; bottom: 0; left: 0; right: 0; height: 8px; background: repeating-linear-gradient(45deg, #16a34a, #16a34a 10px, #facc15 10px, #facc15 20px, #dc2626 20px, #dc2626 30px); }
          @media print { body { background: #fff; padding: 0; } .card { box-shadow: none; margin: 0; } }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="header">
            <img src="/dvlalogo.png" />
            <div class="header-text">
              <div class="header-title">DRIVER AND VEHICLE LICENSING AUTHORITY</div>
              <div class="header-sub">NATIONAL SERVICE PERSONNEL</div>
            </div>
          </div>
          <div class="body">
            <div class="left-col">
              <div class="qr-box"><img src="${canvas.toDataURL("image/png")}" /></div>
              <div class="nss-badge">${employee.staffId}</div>
            </div>
            <div class="right-col">
              <div class="field">
                <div class="field-label">Full Name</div>
                <div class="field-value name-value">${employee.name}</div>
              </div>
              <div style="display: flex; gap: 12px;">
                <div class="field" style="flex: 1;"><div class="field-label">Gender</div><div class="field-value">${employee.gender || "—"}</div></div>
                <div class="field" style="flex: 1;"><div class="field-label">Phone</div><div class="field-value">${employee.phone || "—"}</div></div>
              </div>
              <div class="field">
                <div class="field-label">Dept / Station</div>
                <div class="field-value">${getDeptCode(employee.departmentName)} / ${getStationCode(employee.stationName || "")}</div>
              </div>
            </div>
          </div>
          <div class="footer-bar"></div>
        </div>
      </body>
      </html>
    `);
    win.document.close();
    setTimeout(() => win.print(), 250);
  }

  const btnBase: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    padding: "8px 10px",
    borderRadius: 9,
    cursor: "pointer",
    fontSize: 12,
    fontWeight: 600,
    border: `1px solid ${C.border}`,
    transition: "all 0.1s",
  };

  return (
    <>
      <style>{`
        @keyframes toastFadeUp { from { opacity: 0; transform: translate(-50%, 12px); } to { opacity: 1; transform: translate(-50%, 0); } }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        
        .main-grid {
          display: grid;
          grid-template-columns: 340px 1fr;
          gap: 20px;
          align-items: start;
        }

        .metrics-grid {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr;
          gap: 16px;
          width: 100%;
          max-width: 800px;
        }

        @media (max-width: 1024px) {
          .main-grid {
            grid-template-columns: 1fr;
          }
          .id-card-container {
            transform: scale(1);
            margin-bottom: 20px;
          }
          .metrics-grid {
            grid-template-columns: 1fr 1fr;
            max-width: 600px;
          }
        }

        @media (max-width: 640px) {
          .metrics-grid {
            grid-template-columns: 1fr;
            gap: 10px;
            max-width: 100%;
          }
          .id-card-container {
            transform: scale(0.85);
            margin-bottom: 10px;
          }
          .main-grid {
            gap: 14px;
          }
        }
      `}</style>

      {showRegen && employee && (
        <RegenModal
          employeeName={employee.name}
          onClose={() => setShowRegen(false)}
          onConfirm={() => { void handleRegen(); }}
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
            animation: "fadeUp 0.3s cubic-bezier(.16,1,.3,1)",
          }}
        >
          {toast.type === "success" && <CheckCircle2 size={16} />}
          {toast.type === "warning" && <AlertTriangle size={16} />}
          {toast.text}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div className="page-header" style={{ marginBottom: 4 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                background: C.surface2,
                border: `1.5px solid ${C.border}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <QrCode size={15} color={C.primary} />
            </div>
            <h1 style={{ fontSize: 20, fontWeight: 800, color: C.primaryDark, margin: 0, letterSpacing: "-0.03em" }}>
              QR Management
            </h1>
          </div>
          <p style={{ fontSize: 12, color: C.outerGreen, margin: 0 }}>
            Issue and manage secure access tokens for NSS personnel.
          </p>
        </div>

        <div className="main-grid">
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>

            <div
              style={{
                background: "#fff",
                borderRadius: 14,
                border: `1px solid ${C.border}`,
                position: "relative",
                zIndex: 20,
                boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
              }}
            >
              <div
                style={{
                  padding: "10px 14px",
                  borderBottom: `1px solid ${C.surface2}`,
                  fontSize: 12,
                  fontWeight: 700,
                  color: C.primaryDark,
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                }}
              >
                <Users size={13} color={C.primary} /> Find Personnel
              </div>
              <div style={{ padding: "12px 14px" }}>
                <EmployeePicker
                  employees={employees}
                  selected={employee}
                  onSelect={setSelectedEmp}
                />
              </div>
            </div>

            {}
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
                  padding: 16,
                  textAlign: "center",
                  borderBottom: `1px solid ${C.surface2}`,
                  background: C.surface,
                  position: "relative",
                }}
              >
                <div
                  ref={qrRef}
                  style={{
                    background: "#fff",
                    padding: 10,
                    borderRadius: 14,
                    border: `2px solid ${C.border}`,
                    display: "inline-block",
                    boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
                  }}
                >
                  {employee?.qrToken ? (
                    <QRCodeCanvas
                      value={qrUrl}
                      size={130}
                      level="H"
                      fgColor={C.primaryDark}
                      bgColor="#ffffff"
                      marginSize={2}
                    />
                  ) : (
                    <div
                      style={{
                        width: 130,
                        height: 130,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: C.surface,
                        borderRadius: 10,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 10,
                          opacity: 0.5,
                        }}
                      >
                        <div
                          style={{
                            width: 48,
                            height: 48,
                            borderRadius: "50%",
                            background: C.surface2,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Users size={24} color={C.outerGreen} />
                        </div>
                        <div
                          style={{
                            fontSize: 10,
                            fontWeight: 600,
                            color: C.outerGreen,
                            textAlign: "center",
                            lineHeight: 1.4,
                          }}
                        >
                          Select Personnel
                          <br />
                          to view QR
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div
                style={{
                  padding: 16,
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div
                  style={{
                    borderRadius: 10,
                    background: C.primaryDark,
                    padding: "8px 10px",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <code
                    style={{
                      fontSize: 10,
                      color: "#86efac",
                      fontFamily: "monospace",
                      flex: 1,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {qrUrl || "waiting for selection..."}
                  </code>
                  <button
                    onClick={handleCopy}
                    disabled={!employee?.qrToken}
                    style={{
                      background: "none",
                      border: "none",
                      padding: 2,
                      cursor: employee?.qrToken ? "pointer" : "default",
                      color: copied ? "#eab308" : "rgba(255,255,255,0.4)",
                    }}
                  >
                    {copied ? <CheckCircle2 size={14} /> : <Copy size={14} />}
                  </button>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 8,
                  }}
                >
                  <button
                    onClick={handleDownload}
                    disabled={!employee?.qrToken}
                    style={{
                      ...btnBase,
                      background: "#fff",
                      color: C.primaryDark,
                      opacity: employee?.qrToken ? 1 : 0.5,
                      padding: "8px",
                      fontSize: 12,
                    }}
                  >
                    <Download size={13} /> Download QR
                  </button>
                  <button
                    onClick={handlePrint}
                    disabled={!employee?.qrToken}
                    style={{
                      ...btnBase,
                      background: "#fff",
                      color: C.primaryDark,
                      opacity: employee?.qrToken ? 1 : 0.5,
                      padding: "8px",
                      fontSize: 12,
                    }}
                  >
                    <Printer size={13} /> Print ID
                  </button>
                </div>

                <button
                  onClick={() => setShowRegen(true)}
                  disabled={!employee}
                  style={{
                    ...btnBase,
                    background: employee ? "#fffbeb" : "#f1f5f9",
                    border: `1px solid ${employee ? "#fde68a" : C.border}`,
                    color: employee ? "#d97706" : C.outerGreen,
                    fontWeight: 700,
                    opacity: employee ? 1 : 0.5,
                    padding: "10px",
                  }}
                >
                  <RefreshCw size={13} /> Regenerate Token
                </button>

                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: 10,
                    background: "#fffbeb",
                    border: "1px solid #fde68a",
                    display: "flex",
                    gap: 10,
                  }}
                >
                  <RefreshCw
                    size={14}
                    color="#d97706"
                    style={{ flexShrink: 0, marginTop: 1 }}
                  />
                  <div
                    style={{
                      fontSize: 11,
                      color: "#92400e",
                      lineHeight: 1.5,
                    }}
                  >
                    Regenerating a token permanently revokes the previous QR
                    code. Old physical tags will stop working immediately.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {}
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {employee ? (
              <>
                <div
                  style={{
                    background: "#fff",
                    borderRadius: 20,
                    border: `1.5px solid ${C.surface2}`,
                    padding: 20,
                    display: "flex",
                    flexDirection: "column",
                    gap: 16,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: 14,
                        background: avatarColor(employee.staffId),
                        color: "#fff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 18,
                        fontWeight: 800,
                        flexShrink: 0,
                      }}
                    >
                      {getInitials(employee.name)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 16, fontWeight: 800, color: C.primaryDark }}>
                        {employee.name}
                      </div>
                      <div style={{ fontSize: 11, color: C.outerGreen, marginTop: 2 }}>
                        {employee.staffId} · {getDeptCode(employee.departmentName)} · {getStationCode(employee.stationName || "")}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 12,
                        background: C.surface,
                        border: `1px solid ${C.border}`,
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      <span style={{ fontSize: 10, fontWeight: 700, color: C.outerGreen, textTransform: "uppercase" }}>
                        Department
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: C.primaryDark }}>
                        {employee.departmentName}
                      </span>
                    </div>
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 12,
                        background: C.surface,
                        border: `1px solid ${C.border}`,
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      <span style={{ fontSize: 10, fontWeight: 700, color: C.outerGreen, textTransform: "uppercase" }}>
                        Gender
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: C.primaryDark }}>
                        {employee.gender || "—"}
                      </span>
                    </div>
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 12,
                        background: C.surface,
                        border: `1px solid ${C.border}`,
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      <span style={{ fontSize: 10, fontWeight: 700, color: C.outerGreen, textTransform: "uppercase" }}>
                        Phone
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: C.primaryDark }}>
                        {employee.phone || "—"}
                      </span>
                    </div>
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 12,
                        background: C.surface,
                        border: `1px solid ${C.border}`,
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      <span style={{ fontSize: 10, fontWeight: 700, color: C.outerGreen, textTransform: "uppercase" }}>
                        Email
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: C.primaryDark, wordBreak: "break-all" }}>
                        {employee.email || "—"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="metrics-grid">
                  {}
                  <div
                    style={{
                      padding: 16,
                      borderRadius: 16,
                      background: "#fff",
                      border: `1.5px solid ${C.surface2}`,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          background: "#fef2f2",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Flame size={14} color="#ef4444" />
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 700, color: C.outerGreen }}>
                        Attendance Streak
                      </span>
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: C.primaryDark }}>
                      {streak} Days
                    </div>
                  </div>

                  {}
                  <div
                    style={{
                      padding: 16,
                      borderRadius: 16,
                      background: "#fff",
                      border: `1.5px solid ${C.surface2}`,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          background: todayStatus === "Late" ? "#fffbeb" : todayStatus === "Absent" ? "#fef2f2" : "#f0fdf4",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          border: todayStatus === "Late" ? "1px solid #fde047" : todayStatus === "Absent" ? "1px solid #fecaca" : "1px solid #86efac",
                        }}
                      >
                        {todayStatus === "Late" ? (
                          <svg
                            width={14}
                            height={14}
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#d97706"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                            <line x1="12" y1="9" x2="12" y2="13" />
                            <line x1="12" y1="17" x2="12.01" y2="17" />
                          </svg>
                        ) : todayStatus === "Absent" ? (
                          <svg
                            width={14}
                            height={14}
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#ef4444"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <circle cx="12" cy="12" r="10" />
                            <line x1="15" y1="9" x2="9" y2="15" />
                            <line x1="9" y1="9" x2="15" y2="15" />
                          </svg>
                        ) : (
                          <svg
                            width={14}
                            height={14}
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#15803d"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                            <path d="m9 12 2 2 4-4" />
                          </svg>
                        )}
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 700, color: C.outerGreen }}>
                        Today&apos;s Status
                      </span>
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: todayStatus === "Late" ? "#d97706" : todayStatus === "Absent" ? "#ef4444" : "#15803d" }}>
                      {todayStatus}
                    </div>
                  </div>

                  {}
                  <div
                    style={{
                      padding: 16,
                      borderRadius: 16,
                      background: "#fff",
                      border: `1.5px solid ${C.surface2}`,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          background: "#ecfdf5",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <TrendingUp size={14} color="#10b981" />
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 700, color: C.outerGreen }}>
                        Punctuality Rate
                      </span>
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: C.primaryDark }}>
                      {punctuality}%
                    </div>
                  </div>

                  {}
                  <div
                    style={{
                      padding: 16,
                      borderRadius: 16,
                      background: "#fff",
                      border: `1.5px solid ${C.surface2}`,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          background: "#f0f9ff",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <svg
                          width={14}
                          height={14}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#0284c7"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 6v6l4 2" />
                          <circle cx="12" cy="12" r="10" />
                        </svg>
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 700, color: C.outerGreen }}>
                        Average Check-in
                      </span>
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: C.primaryDark }}>
                      {avgCheckIn || "—"}
                    </div>
                  </div>

                  {}
                  <div
                    style={{
                      padding: 16,
                      borderRadius: 16,
                      background: "#fff",
                      border: `1.5px solid ${C.surface2}`,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          background: "#eff6ff",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <CalendarDays size={14} color="#3b82f6" />
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 700, color: C.outerGreen }}>
                        Service Period
                      </span>
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: C.primaryDark }}>
                      {serviceMonths} Months
                    </div>
                  </div>

                  {}
                  <div
                    style={{
                      padding: 16,
                      borderRadius: 16,
                      background: "#fff",
                      border: `1.5px solid ${C.surface2}`,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          background: "#f3f4f6",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Mail size={14} color="#4b5563" />
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 700, color: C.outerGreen }}>
                        Email Address
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: C.primaryDark,
                        wordBreak: "break-all",
                      }}
                    >
                      {employee.email || "Not Provided"}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div
                style={{
                  background: "#fff",
                  borderRadius: 24,
                  border: `1px dashed ${C.border}`,
                  height: "100%",
                  minHeight: 500,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  color: C.outerGreen,
                  padding: 40,
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 18,
                    background: C.surface,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 16,
                  }}
                >
                  <QrCode size={28} color={C.border} />
                </div>
                <div style={{ fontSize: 15, fontWeight: 800, color: C.primaryDark, marginBottom: 6 }}>
                  No Personnel Selected
                </div>
                <div style={{ fontSize: 12, lineHeight: 1.6, maxWidth: 260 }}>
                  Search and select an employee from the left panel to manage their QR code and view their personnel profile.
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </>
  );
}