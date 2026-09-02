"use client";

import { useEffect, useMemo, useState } from "react";
import { Flame } from "lucide-react";
import { C } from "../../../lib/colors";
import Image from "next/image";

type ScanSuccess = {
  status: "checked_in" | "checked_out" | "already_checked_out";
  logId: string;
  employeeName: string;
  staffId: string;
  date: string;
  checkIn: string;
  checkOut?: string;
  attendanceStatus: "Present" | "Late";
  streak: number;
};

type ScanError = {
  status: "error";
  code: "INVALID" | "INTERNAL" | "MAINTENANCE" | "DEVICE_LOCKED";
  message: string;
};

type ScanResult = ScanSuccess | ScanError;

const labelStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 500,
  letterSpacing: "0.06em",
  textTransform: "uppercase" as const,
  color: C.outerGreen,
  margin: 0,
  marginBottom: 2,
};

const infoRowStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "11px 14px",
  background: C.surface2,
  border: `0.5px solid ${C.border}`,
  borderRadius: 10,
};

const iconBoxStyle = (bg: string, border?: string): React.CSSProperties => ({
  width: 34,
  height: 34,
  borderRadius: 8,
  background: bg,
  border: border ? `0.5px solid ${border}` : undefined,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
});

export default function CheckinClient({
  qrToken,
  ipAddress,
  userAgent,
}: {
  qrToken: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [animate, setAnimate] = useState(false);

  const deviceInfo = useMemo(() => {
    const ua =
      (userAgent && userAgent.trim()) ||
      (typeof navigator !== "undefined" ? navigator.userAgent : "");
    return (ua || "").slice(0, 200);
  }, [userAgent]);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const res = await fetch("/api/checkin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            qrToken,
            ipAddress: ipAddress?.trim() || undefined,
            device: deviceInfo || undefined,
          }),
        });
        const data = await res.json();
        if (!cancelled) {
          setResult(res.ok ? (data as ScanResult) : (data as ScanError));
        }
      } catch {
        if (!cancelled)
          setResult({ status: "error", code: "INTERNAL", message: "" });
      } finally {
        if (!cancelled) {
          setLoading(false);
          setTimeout(() => setAnimate(true), 30);
        }
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [deviceInfo, ipAddress, qrToken]);

  const isSuccess = result !== null && result.status !== "error";
  const isError = result?.status === "error";

  let title = "";
  let detail = "";
  let attendanceStatus: ScanSuccess["attendanceStatus"] | null = null;
  let staffId = "";
  let employeeName = "";
  let checkIn = "";
  let date = "";

  if (result) {
    let displayDate = result.status !== "error" ? result.date : "";
    if (displayDate) {
      const d = new Date(displayDate);
      if (!isNaN(d.getTime())) {
        displayDate = d.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
      }
    }

    if (result.status !== "error") {
      title =
        result.status === "checked_in"
          ? "You're checked in"
          : result.status === "checked_out"
            ? "You're checked out"
            : "Already checked out";
      detail =
        result.status === "checked_in"
          ? `Your attendance has been recorded at ${result.checkIn}.`
          : result.status === "checked_out"
            ? `Your checkout has been recorded at ${result.checkOut}.`
            : `You already checked out at ${result.checkOut} on ${displayDate}.`;
      attendanceStatus = result.attendanceStatus;
      staffId = result.staffId;
      employeeName = result.employeeName;
      checkIn = result.checkIn;
      date = displayDate;
    } else {
      title =
        result.code === "INVALID"
          ? "Invalid QR code"
          : result.code === "MAINTENANCE"
            ? "System Maintenance"
            : result.code === "DEVICE_LOCKED"
              ? "Device Restriction"
              : "Something went wrong";
      detail =
        result.code === "INVALID"
          ? "This QR code could not be recognised or may have expired. Please contact your HR administrator."
          : result.code === "MAINTENANCE"
            ? "The attendance system is currently under maintenance. Check-ins are temporarily disabled."
            : result.code === "DEVICE_LOCKED"
              ? "This device has already been used to check in for another staff member today. Please use your own device."
              : "An unexpected error occurred. Please try again or contact your system administrator.";
    }
  }

  return (
    <>
      <style>{`
                html, body { height: 100%; margin: 0; padding: 0; overflow: hidden; }

                .ck-spinner {
                    width: 56px; height: 56px;
                    border-radius: 50%;
                    border: 3px solid ${C.primaryLight};
                    border-top-color: ${C.primary};
                    animation: ck-spin 0.75s linear infinite;
                }
                @keyframes ck-spin { to { transform: rotate(360deg); } }

                .ck-icon {
                    opacity: 0;
                    transform: scale(0.5);
                    transition: opacity 0.4s ease, transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
                }
                .ck-icon.show { opacity: 1; transform: scale(1); }

                .ck-fade {
                    opacity: 0;
                    transform: translateY(10px);
                    transition: opacity 0.4s ease, transform 0.4s ease;
                }
                .ck-fade.show { opacity: 1; transform: translateY(0); }
            `}</style>

      <main
        style={{
          position: "fixed",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          background: C.surface,
          fontFamily: "inherit",
          overflow: "hidden",
        }}
      >
        {}
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "13px 18px",
            borderBottom: `0.5px solid ${C.border}`,
            background: "#fff",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {}
            <Image
              src="/dvlalogo.png"
              alt="DVLA"
              width={32}
              height={32}
              style={{ objectFit: "contain" }}
            />
            <span
              style={{ fontSize: 13, fontWeight: 600, color: C.primaryDark }}
            >
              DVLA NSSA
            </span>
          </div>
          {isSuccess ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                background: "#fff",
                padding: "4px 10px",
                borderRadius: 100,
                border: `1px solid ${C.border}`,
                boxShadow: "0 2px 6px rgba(15,23,42,0.06)",
              }}
            >
              <Flame size={16} fill="#f97316" color="#ea580c" />
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 0,
                  alignItems: "flex-start",
                  lineHeight: 1.1,
                }}
              >
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 800,
                    color: C.primaryDark,
                    letterSpacing: "-0.02em",
                  }}
                >
                  {(result as ScanSuccess).streak || 0}
                </span>
                <span
                  style={{
                    fontSize: 9,
                    fontWeight: 700,
                    color: C.outerGreen,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    marginTop: -1,
                  }}
                >
                  Streak
                </span>
              </div>
            </div>
          ) : (
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: C.outerGreen,
                background: C.surface2,
                border: `0.5px solid ${C.border}`,
                borderRadius: 100,
                padding: "4px 12px",
              }}
            >
              Attendance System
            </span>
          )}
        </header>

        {}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            padding: "0 20px 20px",
            overflow: "hidden",
            maxWidth: 420,
            width: "100%",
            margin: "0 auto",
            alignSelf: "center",
            boxSizing: "border-box" as const,
          }}
        >
          {}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              marginTop: 16,
            }}
          >
            {}
            <div style={{ position: "relative", marginBottom: 20 }}>
              {!loading && (
                <div
                  style={{
                    width: 120,
                    height: 120,
                    borderRadius: "50%",
                    background: isError ? "#fef2f2" : "#f0fdf4",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: isError
                      ? "inset 0 0 0 6px #fee2e2, 0 6px 24px rgba(220, 38, 38, 0.15)"
                      : "inset 0 0 0 6px #dcfce7, 0 6px 24px rgba(22, 163, 74, 0.15)",
                  }}
                >
                  {isError ? (
                    <svg
                      width={64}
                      height={64}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={C.red}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <line x1="15" y1="9" x2="9" y2="15" />
                      <line x1="9" y1="9" x2="15" y2="15" />
                    </svg>
                  ) : (
                    <svg
                      className="ck-checkmark"
                      width={64}
                      height={64}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={C.primary}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </div>
              )}

              {}
            </div>

            {}
            {!loading && (
              <div
                className={`ck-fade${animate ? " show" : ""}`}
                style={{ marginBottom: 12 }}
              >
                {attendanceStatus ? (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "4px 14px",
                      borderRadius: 100,
                      fontSize: 12,
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      background:
                        attendanceStatus === "Late" ? "#fffbeb" : "#f0fdf4",
                      color:
                        attendanceStatus === "Late" ? "#d97706" : "#15803d",
                      border: `1px solid ${attendanceStatus === "Late" ? "#fde047" : "#86efac"}`,
                      boxShadow:
                        attendanceStatus === "Late"
                          ? "0 2px 10px rgba(217,119,6,0.15)"
                          : "0 4px 12px rgba(21,128,61,0.15)",
                    }}
                  >
                    {attendanceStatus}
                  </span>
                ) : isError ? (
                  <span
                    style={{
                      display: "inline-block",
                      padding: "4px 14px",
                      borderRadius: 100,
                      fontSize: 12,
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      background: "#fef2f2",
                      color: C.red,
                      border: "1px solid #fecaca",
                    }}
                  >
                    Scan Failed
                  </span>
                ) : null}
              </div>
            )}

            {}
            <div
              className={`ck-fade${animate ? " show" : ""}`}
              style={{ textAlign: "center", maxWidth: 320 }}
            >
              {loading ? (
                <>
                  <p
                    style={{
                      fontSize: 17,
                      fontWeight: 600,
                      color: C.primaryDark,
                      margin: "0 0 6px",
                    }}
                  >
                    Checking you in…
                  </p>
                  <p style={{ fontSize: 15, color: C.outerGreen, margin: 0 }}>
                    Please wait a moment
                  </p>
                </>
              ) : (
                <>
                  {isSuccess && (
                    <p
                      style={{
                        fontSize: 15,
                        color: C.outerGreen,
                        margin: "0 0 6px",
                      }}
                    >
                      Welcome,{" "}
                      <span style={{ color: C.primaryDark, fontWeight: 600 }}>
                        {employeeName}
                      </span>
                    </p>
                  )}
                  <h1
                    style={{
                      fontSize: 23,
                      fontWeight: 800,
                      color: C.primaryDark,
                      margin: "0 0 6px",
                      lineHeight: 1.25,
                      letterSpacing: "-0.02em",
                    }}
                  >
                    {title}
                  </h1>
                  <p
                    style={{
                      fontSize: 14,
                      color: isError ? C.red : C.outerGreen,
                      lineHeight: 1.5,
                      margin: 0,
                    }}
                  >
                    {detail}
                  </p>
                </>
              )}
            </div>
          </div>

          {}
          {isSuccess && !loading && (
            <div
              className={`ck-fade${animate ? " show" : ""}`}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                gap: 8,
                paddingTop: 8,
              }}
            >
              {}
              <div style={infoRowStyle}>
                <div style={iconBoxStyle("#e0f2fe")}>
                  <svg
                    width={15}
                    height={15}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#0369a1"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                </div>
                <div>
                  <p style={labelStyle}>Check-in time</p>
                  <p
                    style={{
                      fontSize: 16,
                      fontWeight: 700,
                      color: C.primaryDark,
                      margin: 0,
                    }}
                  >
                    {checkIn}
                  </p>
                </div>
              </div>

              {(result as ScanSuccess).checkOut && (
                <div style={infoRowStyle}>
                  <div style={iconBoxStyle("#e0f2fe")}>
                    <svg
                      width={15}
                      height={15}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#0369a1"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                  </div>
                  <div>
                    <p style={labelStyle}>Check-out time</p>
                    <p
                      style={{
                        fontSize: 16,
                        fontWeight: 700,
                        color: C.primaryDark,
                        margin: 0,
                      }}
                    >
                      {(result as ScanSuccess).checkOut}
                    </p>
                  </div>
                </div>
              )}

              {}
              <div style={infoRowStyle}>
                <div style={iconBoxStyle(C.surface2, C.border)}>
                  <svg
                    width={15}
                    height={15}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#475569"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                </div>
                <div>
                  <p style={labelStyle}>Date</p>
                  <p
                    style={{
                      fontSize: 16,
                      fontWeight: 700,
                      color: C.primaryDark,
                      margin: 0,
                    }}
                  >
                    {date}
                  </p>
                </div>
              </div>

              {}
              <div style={infoRowStyle}>
                <div
                  style={iconBoxStyle(
                    attendanceStatus === "Late" ? "#fffbeb" : "#f0fdf4",
                    attendanceStatus === "Late" ? "#fde047" : "#86efac",
                  )}
                >
                  {attendanceStatus === "Late" ? (
                    <svg
                      width={15}
                      height={15}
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
                  ) : (
                    <svg
                      width={15}
                      height={15}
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
                <div>
                  <p style={labelStyle}>Status</p>
                  <p
                    style={{
                      fontSize: 16,
                      fontWeight: 800,
                      color:
                        attendanceStatus === "Late" ? "#d97706" : "#15803d",
                      margin: 0,
                      textTransform: "uppercase",
                      letterSpacing: "0.02em",
                    }}
                  >
                    {attendanceStatus}
                  </p>
                </div>
              </div>

              {}
              <div style={infoRowStyle}>
                <div style={iconBoxStyle(C.amberBg)}>
                  <svg
                    width={15}
                    height={15}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={C.amber}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </div>
                <div>
                  <p style={labelStyle}>NSS ID</p>
                  <p
                    style={{
                      fontSize: 16,
                      fontWeight: 700,
                      color: C.primaryDark,
                      margin: 0,
                    }}
                  >
                    {staffId}
                  </p>
                </div>
              </div>
            </div>
          )}

          {}
          {!isSuccess && <div style={{ flex: 1 }} />}

          {}
          {!loading && (
            <div
              className={`ck-fade${animate ? " show" : ""}`}
              style={{
                flexShrink: 0,
                paddingTop: 14,
                borderTop: `0.5px solid ${C.border}`,
                textAlign: "center",
                marginTop: 20,
              }}
            >
              <p
                style={{
                  fontSize: 12,
                  fontWeight: 500,
                  color: C.outerGreen,
                  lineHeight: 1.6,
                  margin: 0,
                }}
              >
                Scan your badge QR code to check in.
                <br />
                For issues, contact your HR or system administrator.
              </p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
