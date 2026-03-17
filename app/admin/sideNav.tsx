"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
    LayoutDashboard,
    Users,
    QrCode,
    CalendarCheck,
    BarChart3,
    ShieldCheck,
    ChevronRight,
    ClipboardList,
    Cog,
    Info,
    LogOut,
    Settings,
} from "lucide-react";

// ─── Design Tokens ──────────────────────────────────────────────────────────────
const C = {
    bg: "#f0f4f8",
    surface: "#ffffff",
    surfaceHover: "#f8fafc",
    border: "#e2e8f0",
    borderStrong: "#cbd5e1",
    primaryDark: "#0f172a",
    primary: "#16a34a",
    primaryLight: "#86efac",
    primaryGhost: "rgba(22,163,74,0.09)",
    primaryGhostHover: "rgba(22,163,74,0.16)",
    muted: "#64748b",
    mutedLight: "#94a3b8",
    danger: "#dc2626",
    dangerGhost: "rgba(220,38,38,0.07)",
    sidebarW: 240,
    sidebarCollapsedW: 64,
};

// ─── Nav Items ──────────────────────────────────────────────────────────────────
const navItems = [
    { href: "/admin",            label: "Dashboard",  icon: LayoutDashboard },
    { href: "/admin/employees",  label: "Employees",  icon: Users           },
    { href: "/admin/qr",         label: "QR Codes",   icon: QrCode          },
    { href: "/admin/attendance", label: "Attendance", icon: CalendarCheck   },
    { href: "/admin/reports",    label: "Reports",    icon: BarChart3       },
    { href: "/admin/history",    label: "Records",    icon: ClipboardList   },
    { href: "/admin/settings",   label: "Settings",   icon: Cog             },
    { href: "/admin/audit",      label: "Audit Logs", icon: ShieldCheck     },
    { href: "/admin/about",      label: "About",      icon: Info            },
];

// ─── Component ──────────────────────────────────────────────────────────────────
export default function SideNav({ children }: { children: ReactNode }) {
    const pathname = usePathname();
    const router   = useRouter();

    const [menuOpen,   setMenuOpen]   = useState(false);
    const [signingOut, setSigningOut] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    const COLLAPSE_KEY = "admin_sidebar_collapsed";

    const collapsed = useSyncExternalStore(
        (onStoreChange) => {
            if (typeof window === "undefined") return () => {};
            const onStorage = (e: StorageEvent) => { if (e.key === COLLAPSE_KEY) onStoreChange(); };
            const onCustom  = () => onStoreChange();
            window.addEventListener("storage", onStorage);
            window.addEventListener(COLLAPSE_KEY, onCustom as EventListener);
            return () => {
                window.removeEventListener("storage", onStorage);
                window.removeEventListener(COLLAPSE_KEY, onCustom as EventListener);
            };
        },
        () => { try { return window.localStorage.getItem(COLLAPSE_KEY) === "1"; } catch { return false; } },
        () => false
    );

    const setCollapsed = (v: boolean) => {
        try {
            window.localStorage.setItem(COLLAPSE_KEY, v ? "1" : "0");
            window.dispatchEvent(new Event(COLLAPSE_KEY));
        } catch {}
    };

    // Toggle collapsed on logo click
    const handleLogoClick = () => setCollapsed(!collapsed);

    // Close profile menu on outside click
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);

    const handleSignOut = async () => {
        setSigningOut(true);
        setMenuOpen(false);
        try { router.push("/login"); } catch { setSigningOut(false); }
    };

    const sideW = collapsed ? C.sidebarCollapsedW : C.sidebarW;

    return (
        <div style={{ minHeight: "100vh", background: C.bg, fontFamily: "'DM Sans', sans-serif" }}>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
                *, *::before, *::after { box-sizing: border-box; }

                .sidebar-link {
                    display: flex; align-items: center;
                    padding: 9px 10px; border-radius: 10px;
                    text-decoration: none; font-size: 13px; font-weight: 600;
                    color: ${C.muted}; transition: background 0.14s, color 0.14s;
                    white-space: nowrap; overflow: hidden; position: relative;
                }
                .sidebar-link:hover  { background: ${C.surfaceHover}; color: ${C.primaryDark}; }
                .sidebar-link.active { background: ${C.primaryGhost};  color: ${C.primaryDark}; }
                .sidebar-link.active:hover { background: ${C.primaryGhostHover}; }

                .header-btn {
                    width: 36px; height: 36px; border-radius: 10px;
                    border: 1.5px solid ${C.border}; background: ${C.surface};
                    display: flex; align-items: center; justify-content: center;
                    cursor: pointer; color: ${C.muted}; position: relative;
                    transition: background 0.14s, border-color 0.14s, color 0.14s;
                }
                .header-btn:hover {
                    background: ${C.surfaceHover}; border-color: ${C.borderStrong}; color: ${C.primaryDark};
                }

                .menu-item-btn {
                    width: 100%; text-align: left; padding: 9px 11px; border-radius: 8px;
                    border: none; background: transparent; cursor: pointer;
                    font-size: 12.5px; font-weight: 600; color: ${C.primaryDark};
                    display: flex; align-items: center; gap: 8px;
                    transition: background 0.12s; font-family: inherit;
                }
                .menu-item-btn:hover { background: ${C.surfaceHover}; }
                .menu-item-btn.danger { color: ${C.danger}; }
                .menu-item-btn.danger:hover { background: ${C.dangerGhost}; }
                .menu-item-btn:disabled { opacity: 0.6; cursor: not-allowed; }

                .logout-sidebar-btn {
                    width: 100%; text-align: left; padding: 10px 12px; border-radius: 10px;
                    border: 1.5px solid ${C.border}; background: transparent; cursor: pointer;
                    font-size: 12.5px; font-weight: 700; color: ${C.danger};
                    display: flex; align-items: center; gap: 9px; font-family: inherit;
                    white-space: nowrap; overflow: hidden;
                    transition: background 0.14s, border-color 0.14s;
                }
                .logout-sidebar-btn:hover {
                    background: ${C.dangerGhost}; border-color: rgba(220,38,38,0.3);
                }
                .logout-sidebar-btn:disabled { opacity: 0.6; cursor: not-allowed; }

                .logout-icon-btn {
                    width: 100%; height: 40px; border-radius: 10px;
                    border: 1.5px solid ${C.border}; background: transparent; cursor: pointer;
                    display: flex; align-items: center; justify-content: center;
                    color: ${C.danger}; transition: background 0.14s, border-color 0.14s;
                }
                .logout-icon-btn:hover {
                    background: ${C.dangerGhost}; border-color: rgba(220,38,38,0.3);
                }
                .logout-icon-btn:disabled { opacity: 0.6; cursor: not-allowed; }

                /* Logo toggle button */
                .logo-toggle-btn {
                    display: flex; align-items: center; justify-content: center;
                    border: none; background: transparent; padding: 0; cursor: pointer;
                    border-radius: 10px; transition: opacity 0.14s;
                    flex-shrink: 0;
                }
                .logo-toggle-btn:hover { opacity: 0.8; }

                ::-webkit-scrollbar { width: 4px; }
                ::-webkit-scrollbar-track { background: transparent; }
                ::-webkit-scrollbar-thumb { background: ${C.border}; border-radius: 10px; }
                ::-webkit-scrollbar-thumb:hover { background: ${C.borderStrong}; }
            `}</style>

            <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>

                {/* ── Sidebar ───────────────────────────────────────────────── */}
                <aside style={{
                    width: sideW, flexShrink: 0,
                    display: "flex", flexDirection: "column",
                    background: C.surface, borderRight: `1px solid ${C.border}`,
                    transition: "width 0.2s cubic-bezier(0.4,0,0.2,1)",
                    overflow: "hidden", position: "relative", zIndex: 10,
                }}>

                    {/* ── Brand row — logo always acts as toggle ── */}
                    <div style={{
                        height: 60,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: collapsed ? "center" : "flex-start",
                        padding: collapsed ? "0" : "0 14px",
                        gap: 10,
                        borderBottom: `1px solid ${C.border}`,
                        flexShrink: 0,
                        overflow: "hidden",
                        transition: "padding 0.2s cubic-bezier(0.4,0,0.2,1)",
                    }}>
                        {collapsed ? (
                            /* Collapsed → just the logo, click to expand */
                            <button
                                className="logo-toggle-btn"
                                onClick={handleLogoClick}
                                title="Expand sidebar"
                                aria-label="Expand sidebar"
                            >
                                <div style={{
                                    width: 36, height: 36, borderRadius: 9,
                                    overflow: "hidden", background: "#fff",
                                    border: `1px solid ${C.border}`,
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                }}>
                                    <Image
                                        src="https://www.dvla.gov.gh/images/new_logo.png"
                                        alt="DVLA Ghana"
                                        width={36} height={36}
                                        style={{ objectFit: "contain", width: "100%", height: "100%" }}
                                        priority
                                    />
                                </div>
                            </button>
                        ) : (
                            /* Expanded → logo + text, click logo to collapse */
                            <button
                                className="logo-toggle-btn"
                                onClick={handleLogoClick}
                                title="Collapse sidebar"
                                aria-label="Collapse sidebar"
                            >
                                <div style={{
                                    width: 36, height: 36, borderRadius: 9,
                                    overflow: "hidden", background: "#fff",
                                    border: `1px solid ${C.border}`,
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                    flexShrink: 0,
                                }}>
                                    <Image
                                        src="https://www.dvla.gov.gh/images/new_logo.png"
                                        alt="DVLA Ghana"
                                        width={36} height={36}
                                        style={{ objectFit: "contain", width: "100%", height: "100%" }}
                                        priority
                                    />
                                </div>
                                <div style={{ overflow: "hidden", minWidth: 0, marginLeft: 9 }}>
                                    <div style={{
                                        fontSize: 13, fontWeight: 800, color: C.primaryDark,
                                        letterSpacing: "-0.01em", whiteSpace: "nowrap",
                                        overflow: "hidden", textOverflow: "ellipsis",
                                    }}>
                                        DVLA NSS
                                    </div>
                                    <div style={{ fontSize: 10, fontWeight: 600, color: C.primary, marginTop: 1 }}>
                                        Admin Platform
                                    </div>
                                </div>
                            </button>
                        )}
                    </div>

                    {/* Section label */}
                    <div style={{ padding: collapsed ? "14px 8px 6px" : "16px 14px 6px", overflow: "hidden" }}>
                        {!collapsed && (
                            <span style={{
                                fontSize: 9, fontWeight: 800,
                                letterSpacing: "0.13em", textTransform: "uppercase",
                                color: C.mutedLight,
                            }}>
                                Main Menu
                            </span>
                        )}
                    </div>

                    {/* ── Nav links ── */}
                    <nav style={{
                        flex: 1, overflowY: "auto", overflowX: "hidden",
                        padding: "0 8px", display: "flex", flexDirection: "column", gap: 2,
                    }}>
                        {navItems.map((item) => {
                            const active = item.href === "/admin"
                                ? pathname === "/admin"
                                : pathname.startsWith(item.href);
                            const Icon = item.icon;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`sidebar-link${active ? " active" : ""}`}
                                    title={collapsed ? item.label : undefined}
                                    aria-label={collapsed ? item.label : undefined}
                                    style={{
                                        justifyContent: collapsed ? "center" : "space-between",
                                        padding: collapsed ? "9px 0" : "9px 10px",
                                    }}
                                >
                                    <span style={{
                                        display: "flex", alignItems: "center",
                                        gap: collapsed ? 0 : 10, minWidth: 0,
                                    }}>
                                        <span style={{
                                            display: "flex", alignItems: "center", justifyContent: "center",
                                            width: 18, height: 18, flexShrink: 0,
                                            color: active ? C.primary : "inherit",
                                        }}>
                                            <Icon size={16} strokeWidth={active ? 2.5 : 2} />
                                        </span>
                                        {!collapsed && (
                                            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                                                {item.label}
                                            </span>
                                        )}
                                    </span>
                                    {!collapsed && active && (
                                        <ChevronRight size={12} strokeWidth={2.5} style={{ color: C.primary, flexShrink: 0 }} />
                                    )}
                                </Link>
                            );
                        })}
                    </nav>

                    {/* ── Sidebar Footer: Sign Out ── */}
                    <div style={{ padding: "10px 8px 14px", borderTop: `1px solid ${C.border}` }}>
                        {collapsed ? (
                            <button
                                className="logout-icon-btn"
                                onClick={handleSignOut}
                                disabled={signingOut}
                                title="Sign Out"
                                aria-label="Sign Out"
                            >
                                <LogOut size={15} />
                            </button>
                        ) : (
                            <button
                                className="logout-sidebar-btn"
                                onClick={handleSignOut}
                                disabled={signingOut}
                            >
                                <LogOut size={15} style={{ flexShrink: 0 }} />
                                <span>{signingOut ? "Signing out…" : "Sign Out"}</span>
                                <ShieldCheck size={12} style={{ marginLeft: "auto", flexShrink: 0, color: C.mutedLight }} />
                            </button>
                        )}
                    </div>
                </aside>

                {/* ── Main Content ──────────────────────────────────────────── */}
                <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>

                    {/* Top Header */}
                    <header style={{
                        height: 60, display: "flex", alignItems: "center",
                        justifyContent: "space-between", padding: "0 24px",
                        background: C.surface, borderBottom: `1px solid ${C.border}`,
                        flexShrink: 0, gap: 16,
                    }}>
                        <span style={{ fontSize: 16, fontWeight: 800, color: C.primaryDark, whiteSpace: "nowrap" }}>
                            DVLA NSS Attendance Management System
                        </span>

                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            {/* Profile + dropdown */}
                            <div ref={menuRef} style={{ position: "relative" }}>
                                <button
                                    onClick={() => setMenuOpen((v) => !v)}
                                    aria-haspopup="menu"
                                    aria-expanded={menuOpen}
                                    style={{
                                        display: "flex", alignItems: "center", gap: 9,
                                        border: "none", background: "transparent",
                                        cursor: "pointer", padding: 0,
                                    }}
                                >
                                    <div style={{ textAlign: "right" }}>
                                        <div style={{ fontSize: 12, fontWeight: 700, color: C.primaryDark, lineHeight: 1.3 }}>Admin</div>
                                        <div style={{ fontSize: 10, color: C.mutedLight, fontWeight: 500 }}>System Owner</div>
                                    </div>
                                    <div style={{
                                        width: 36, height: 36, borderRadius: 10,
                                        background: C.primaryDark, color: C.primaryLight,
                                        display: "flex", alignItems: "center", justifyContent: "center",
                                        fontSize: 11, fontWeight: 800, letterSpacing: "0.04em",
                                    }}>
                                        AD
                                    </div>
                                </button>

                                {menuOpen && (
                                    <div role="menu" style={{
                                        position: "absolute", right: 0, top: 46,
                                        background: C.surface, border: `1px solid ${C.border}`,
                                        borderRadius: 13, boxShadow: "0 12px 30px rgba(15,23,42,0.1)",
                                        padding: "6px", width: 190, zIndex: 50,
                                    }}>
                                        <div style={{ padding: "8px 10px 10px", marginBottom: 4, borderBottom: `1px solid ${C.border}` }}>
                                            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                                                <div style={{
                                                    width: 32, height: 32, borderRadius: 8,
                                                    background: C.primaryDark, color: C.primaryLight,
                                                    display: "flex", alignItems: "center", justifyContent: "center",
                                                    fontSize: 10, fontWeight: 800,
                                                }}>AD</div>
                                                <div>
                                                    <div style={{ fontSize: 12, fontWeight: 700, color: C.primaryDark }}>Admin</div>
                                                    <div style={{ fontSize: 10, color: C.mutedLight }}>System Owner</div>
                                                </div>
                                            </div>
                                        </div>
                                        <button
                                            role="menuitem"
                                            className="menu-item-btn"
                                            onClick={() => { setMenuOpen(false); router.push("/admin/settings"); }}
                                        >
                                            <Settings size={14} /> Settings
                                        </button>
                                        <button
                                            role="menuitem"
                                            className="menu-item-btn danger"
                                            onClick={handleSignOut}
                                            disabled={signingOut}
                                        >
                                            <LogOut size={14} />
                                            {signingOut ? "Signing out…" : "Sign Out"}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </header>

                    {/* Page content */}
                    <main style={{ flex: 1, overflowY: "auto", padding: "28px 32px", background: C.bg }}>
                        <div style={{ maxWidth: 1140, margin: "0 auto", width: "100%" }}>
                            {children}
                        </div>
                    </main>
                </div>
            </div>
        </div>
    );
}