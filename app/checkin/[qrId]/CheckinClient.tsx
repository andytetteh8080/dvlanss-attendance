"use client";

import { useEffect, useMemo, useState } from "react";
import { C } from "../../../lib/tokens";

type ScanSuccess = {
    status: "checked_in" | "already_checked_in";
    logId: string;
    employeeName: string;
    staffId: string;
    date: string;
    checkIn: string;
    attendanceStatus: "Present" | "Late";
};

type ScanError = {
    status: "error";
    code: "INVALID" | "INTERNAL";
    message: string;
};

type ScanResult = ScanSuccess | ScanError;

const labelStyle: React.CSSProperties = {
    fontSize: 10,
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
        return () => { cancelled = true; };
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
        if (result.status !== "error") {
            title =
                result.status === "checked_in"
                    ? "You're checked in"
                    : "Already checked in";
            detail =
                result.status === "checked_in"
                    ? `Your attendance has been recorded at ${result.checkIn}.`
                    : `You already checked in at ${result.checkIn} on ${result.date}.`;
            attendanceStatus = result.attendanceStatus;
            staffId = result.staffId;
            employeeName = result.employeeName;
            checkIn = result.checkIn;
            date = result.date;
        } else {
            title =
                result.code === "INVALID"
                    ? "Invalid QR code"
                    : "Something went wrong";
            detail =
                result.code === "INVALID"
                    ? "This QR code could not be recognised or may have expired. Please contact your HR administrator."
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

            <main style={{
                height: "100dvh",
                display: "flex",
                flexDirection: "column",
                background: C.surface,
                fontFamily: "inherit",
                overflow: "hidden",
            }}>

                {/* ── Header ── */}
                <header style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "13px 18px",
                    borderBottom: `0.5px solid ${C.border}`,
                    background: "#fff",
                    flexShrink: 0,
                }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src="https://www.dvla.gov.gh/images/new_logo.png"
                            alt="DVLA"
                            style={{ width: 32, height: 32, objectFit: "contain" }}
                        />
                        <span style={{ fontSize: 13, fontWeight: 600, color: C.primaryDark }}>
                            DVLA NSSA
                        </span>
                    </div>
                    <span style={{
                        fontSize: 11,
                        color: C.outerGreen,
                        background: C.surface2,
                        border: `0.5px solid ${C.border}`,
                        borderRadius: 100,
                        padding: "3px 10px",
                    }}>
                        Attendance System
                    </span>
                </header>

                {/* ── Body ── */}
                <div style={{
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
                }}>

                    {/* ── Zone 1: Icon + badge + title — pushed slightly down ── */}
                    <div style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        paddingTop: 36,
                        flexShrink: 0,
                    }}>
                        {/* Circle */}
                        <div style={{
                            width: 108,
                            height: 108,
                            borderRadius: "50%",
                            background: loading
                                ? "#fff"
                                : isSuccess
                                ? "#ecfdf5"
                                : "#fef2f2",
                            border: `1.5px solid ${
                                loading ? C.border : isSuccess ? C.primaryLight : "#fecaca"
                            }`,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            marginBottom: 16,
                            position: "relative" as const,
                            transition: "background 0.3s, border-color 0.3s",
                        }}>
                            {loading ? (
                                <div className="ck-spinner" />
                            ) : (
                                <div
                                    className={`ck-icon${animate ? " show" : ""}`}
                                    style={{ display: "flex" }}
                                >
                                    {isSuccess ? (
                                        <svg width={54} height={54} viewBox="0 0 54 54" fill="none">
                                            <polyline
                                                points="11,28 22,40 43,16"
                                                stroke={C.primary}
                                                strokeWidth="4.5"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            />
                                        </svg>
                                    ) : (
                                        <svg width={54} height={54} viewBox="0 0 54 54" fill="none">
                                            <line x1="16" y1="16" x2="38" y2="38" stroke={C.red} strokeWidth="4.5" strokeLinecap="round" />
                                            <line x1="38" y1="16" x2="16" y2="38" stroke={C.red} strokeWidth="4.5" strokeLinecap="round" />
                                        </svg>
                                    )}
                                </div>
                            )}

                            {/* Live indicator dot */}
                            {!loading && isSuccess && (
                                <div style={{
                                    position: "absolute",
                                    bottom: 4,
                                    right: 4,
                                    width: 22,
                                    height: 22,
                                    borderRadius: "50%",
                                    background: "#fff",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                }}>
                                    <div style={{
                                        width: 14,
                                        height: 14,
                                        borderRadius: "50%",
                                        background: "#22c55e",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}>
                                        <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#fff" }} />
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Status badge */}
                        {!loading && (
                            <div
                                className={`ck-fade${animate ? " show" : ""}`}
                                style={{ marginBottom: 12 }}
                            >
                                {attendanceStatus ? (
                                    <span style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: 6,
                                        padding: "4px 12px",
                                        borderRadius: 100,
                                        fontSize: 11,
                                        fontWeight: 500,
                                        background: attendanceStatus === "Late" ? "#fef3c7" : "#ecfdf5",
                                        color: attendanceStatus === "Late" ? "#b45309" : C.primary,
                                        border: `0.5px solid ${attendanceStatus === "Late" ? "#fcd34d" : C.primaryLight}`,
                                    }}>
                                        <span style={{ width: 6, height: 6, borderRadius: "50%", background: "currentColor" }} />
                                        {attendanceStatus}
                                    </span>
                                ) : isError ? (
                                    <span style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: 6,
                                        padding: "4px 12px",
                                        borderRadius: 100,
                                        fontSize: 11,
                                        fontWeight: 500,
                                        background: "#fef2f2",
                                        color: C.red,
                                        border: `0.5px solid #fecaca`,
                                    }}>
                                        <span style={{ width: 6, height: 6, borderRadius: "50%", background: "currentColor" }} />
                                        Check-in Failed
                                    </span>
                                ) : null}
                            </div>
                        )}

                        {/* Title + message */}
                        <div
                            className={`ck-fade${animate ? " show" : ""}`}
                            style={{ textAlign: "center" }}
                        >
                            {loading ? (
                                <>
                                    <p style={{ fontSize: 15, fontWeight: 600, color: C.primaryDark, margin: "0 0 4px" }}>
                                        Checking you in…
                                    </p>
                                    <p style={{ fontSize: 13, color: C.outerGreen, margin: 0 }}>
                                        Please wait a moment
                                    </p>
                                </>
                            ) : (
                                <>
                                    {isSuccess && (
                                        <p style={{ fontSize: 13, color: C.outerGreen, margin: "0 0 4px" }}>
                                            Welcome,{" "}
                                            <span style={{ color: C.primaryDark, fontWeight: 600 }}>
                                                {employeeName}
                                            </span>
                                        </p>
                                    )}
                                    <h1 style={{
                                        fontSize: 22,
                                        fontWeight: 700,
                                        color: C.primaryDark,
                                        margin: "0 0 6px",
                                        lineHeight: 1.3,
                                    }}>
                                        {title}
                                    </h1>
                                    <p style={{
                                        fontSize: 13,
                                        color: C.outerGreen,
                                        lineHeight: 1.65,
                                        margin: 0,
                                    }}>
                                        {detail}
                                    </p>
                                </>
                            )}
                        </div>
                    </div>

                    {/* ── Zone 2: Info cards — vertically centred ── */}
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
                            {/* Check-in time */}
                            <div style={infoRowStyle}>
                                <div style={iconBoxStyle("#e0f2fe")}>
                                    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="#0369a1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                                    </svg>
                                </div>
                                <div>
                                    <p style={labelStyle}>Check-in time</p>
                                    <p style={{ fontSize: 14, fontWeight: 600, color: C.primaryDark, margin: 0 }}>{checkIn}</p>
                                </div>
                            </div>

                            {/* Date */}
                            <div style={infoRowStyle}>
                                <div style={iconBoxStyle(C.surface2, C.border)}>
                                    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <rect x="3" y="4" width="18" height="18" rx="2" />
                                        <line x1="16" y1="2" x2="16" y2="6" />
                                        <line x1="8" y1="2" x2="8" y2="6" />
                                        <line x1="3" y1="10" x2="21" y2="10" />
                                    </svg>
                                </div>
                                <div>
                                    <p style={labelStyle}>Date</p>
                                    <p style={{ fontSize: 14, fontWeight: 600, color: C.primaryDark, margin: 0 }}>{date}</p>
                                </div>
                            </div>

                            {/* NSS ID */}
                            <div style={infoRowStyle}>
                                <div style={iconBoxStyle(C.amberBg)}>
                                    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={C.amber} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                                        <circle cx="12" cy="7" r="4" />
                                    </svg>
                                </div>
                                <div>
                                    <p style={labelStyle}>NSS ID</p>
                                    <p style={{ fontSize: 14, fontWeight: 600, color: C.primaryDark, margin: 0 }}>{staffId}</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Spacer so footer pins to bottom on error/loading states */}
                    {!isSuccess && <div style={{ flex: 1 }} />}

                    {/* ── Zone 3: Footer — always pinned to bottom ── */}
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
                            <p style={{ fontSize: 11, color: C.outerGreen, lineHeight: 1.6, margin: 0 }}>
                                Scan your badge QR code to check in.<br />
                                For issues, contact your HR or system administrator.
                            </p>
                        </div>
                    )}
                </div>
            </main>
        </>
    );
}