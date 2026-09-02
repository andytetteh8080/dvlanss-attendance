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
  LogOut,
  Settings,
  Menu,
} from "lucide-react";
import { C } from "@/lib/colors";

const navItems = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/employees", label: "Employees", icon: Users },
  { href: "/admin/qr", label: "QR Codes", icon: QrCode },
  { href: "/admin/attendance", label: "Attendance", icon: CalendarCheck },
  { href: "/admin/reports", label: "Reports", icon: BarChart3 },
  { href: "/admin/history", label: "Records", icon: ClipboardList },
  { href: "/admin/audit", label: "History Logs", icon: ShieldCheck },
];

export default function SideNav({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 1024);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "auto";
    }
  }, [mobileMenuOpen]);

  const COLLAPSE_KEY = "admin_sidebar_collapsed";

  const collapsed = useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === "undefined") return () => {};
      const onStorage = (e: StorageEvent) => {
        if (e.key === COLLAPSE_KEY) onStoreChange();
      };
      const onCustom = () => onStoreChange();
      window.addEventListener("storage", onStorage);
      window.addEventListener(COLLAPSE_KEY, onCustom as EventListener);
      return () => {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(COLLAPSE_KEY, onCustom as EventListener);
      };
    },
    () => {
      try {
        return window.localStorage.getItem(COLLAPSE_KEY) === "1";
      } catch {
        return false;
      }
    },
    () => false,
  );

  const setCollapsed = (v: boolean) => {
    try {
      window.localStorage.setItem(COLLAPSE_KEY, v ? "1" : "0");
      window.dispatchEvent(new Event(COLLAPSE_KEY));
    } catch {}
  };

  const handleLogoClick = () => setCollapsed(!collapsed);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node))
        setMenuOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSignOut = async () => {
    setSigningOut(true);
    setMenuOpen(false);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
    } catch {
      setSigningOut(false);
    }
  };

  const effectiveCollapsed = isMobile ? false : collapsed;
  const sideW = effectiveCollapsed ? C.sidebarCollapsedW : C.sidebarW;

  return (
    <div
      style={{
        minHeight: "100vh",
        background: C.bg,
        fontFamily: "'DM Sans', sans-serif",
      }}
    >
      <style>{`
                @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
                *, *::before, *::after { box-sizing: border-box; }

                .sidebar-link {
                    display: flex; align-items: center;
                    padding: 9px 10px; border-radius: 10px;
                    text-decoration: none; font-size: 13px; font-weight: 600;
                    color: rgba(255,255,255,0.7); transition: background 0.14s, color 0.14s;
                    white-space: nowrap; overflow: hidden; position: relative;
                }
                .sidebar-link:hover  { background: rgba(255,255,255,0.1); color: #fff; }
                .sidebar-link.active { background: #fff;  color: ${C.primary}; }
                .sidebar-link.active:hover { background: #fff; }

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
                    border: 1.5px solid rgba(255, 255, 255, 0.2); background: transparent; cursor: pointer;
                    font-size: 12.5px; font-weight: 700; color: #fff;
                    display: flex; align-items: center; gap: 9px; font-family: inherit;
                    white-space: nowrap; overflow: hidden;
                    transition: background 0.14s, border-color 0.14s, color 0.14s;
                }
                .logout-sidebar-btn:hover {
                    background: rgba(255, 255, 255, 0.1); border-color: rgba(255, 255, 255, 0.4);
                    color: #fff;
                }
                .logout-sidebar-btn:disabled { opacity: 0.6; cursor: not-allowed; }

                .logout-icon-btn {
                    width: 100%; height: 40px; border-radius: 10px;
                    border: 1.5px solid rgba(255, 255, 255, 0.2); background: transparent; cursor: pointer;
                    display: flex; align-items: center; justify-content: center;
                    color: #fff; transition: background 0.14s, border-color 0.14s, color 0.14s;
                }
                .logout-icon-btn:hover {
                    background: rgba(255, 255, 255, 0.1); border-color: rgba(255, 255, 255, 0.4);
                    color: #fff;
                }
                .logout-icon-btn:disabled { opacity: 0.6; cursor: not-allowed; }

                .logo-toggle-btn {
                    display: flex; align-items: center; justify-content: center;
                    border: none; background: transparent; padding: 0; cursor: pointer;
                    border-radius: 10px; transition: opacity 0.14s;
                    flex-shrink: 0;
                }
                .logo-toggle-btn:hover { opacity: 0.8; }

                .mobile-hamburger {
                    display: none;
                    width: 38px; height: 38px; border-radius: 10px;
                    border: 1.5px solid ${C.border}; background: ${C.surface};
                    align-items: center; justify-content: center;
                    cursor: pointer; color: ${C.primaryDark};
                    transition: background 0.14s;
                }
                .mobile-hamburger:hover { background: ${C.surfaceHover}; }

                .mobile-overlay {
                    display: none;
                    position: fixed; inset: 0; background: rgba(0,0,0,0.4);
                    backdrop-filter: blur(4px); z-index: 45;
                    animation: fadeIn 0.2s ease-out;
                }

                @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }

                @media (max-width: 1024px) {
                    #app-sidebar {
                        position: fixed !important;
                        left: -100% !important;
                        top: 0; bottom: 0;
                        transition: left 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
                        width: 280px !important;
                        z-index: 50 !important;
                    }
                    #app-sidebar.mobile-open {
                        left: 0 !important;
                    }
                    .mobile-hamburger { display: flex; }
                    .mobile-overlay.mobile-open { display: block; }
                    .top-header-title { display: none !important; }
                    main { 
                        padding: 16px !important; 
                        width: 100% !important;
                        max-width: 100vw !important;
                        overflow-x: hidden !important;
                    }
                    .admin-content-root {
                        width: 100% !important;
                        max-width: 100vw !important;
                        overflow-x: hidden !important;
                    }
                }

                @media (min-width: 1600px) {
                    main {
                        padding: 40px 60px !important;
                    }
                }

                ::-webkit-scrollbar { width: 4px; }
                ::-webkit-scrollbar-track { background: transparent; }
                ::-webkit-scrollbar-thumb { background: ${C.border}; border-radius: 10px; }
                ::-webkit-scrollbar-thumb:hover { background: ${C.borderStrong}; }
            `}</style>

      <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
        {}
        <div
          className={`mobile-overlay${mobileMenuOpen ? " mobile-open" : ""}`}
          onClick={() => setMobileMenuOpen(false)}
        />

        {}
        <aside
          id="app-sidebar"
          className={mobileMenuOpen ? "mobile-open" : ""}
          style={{
            width: sideW,
            flexShrink: 0,
            display: "flex",
            flexDirection: "column",
            background: C.primary,
            borderRight: `1px solid rgba(255,255,255,0.1)`,
            transition: "width 0.2s cubic-bezier(0.4,0,0.2,1)",
            overflow: "hidden",
            position: "relative",
            zIndex: 10,
          }}
        >
          {}
          <div
            style={{
              height: 60,
              display: "flex",
              alignItems: "center",
              justifyContent: effectiveCollapsed ? "center" : "flex-start",
              padding: effectiveCollapsed ? "0" : "0 14px",
              gap: 10,
              borderBottom: `1px solid ${C.border}`,
              flexShrink: 0,
              overflow: "hidden",
              transition: "padding 0.2s cubic-bezier(0.4,0,0.2,1)",
            }}
          >
            {effectiveCollapsed ? (
              <button
                className="logo-toggle-btn"
                onClick={handleLogoClick}
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <Image
                  src="/dvlalogo.png"
                  alt="DVLA"
                  width={32}
                  height={32}
                  style={{ objectFit: "contain" }}
                  priority
                />
              </button>
            ) : (
              <button
                className="logo-toggle-btn"
                onClick={isMobile ? undefined : handleLogoClick}
                title={isMobile ? "DVLA NSS" : "Collapse sidebar"}
                aria-label={isMobile ? "DVLA NSS" : "Collapse sidebar"}
                style={{ gap: 12, cursor: isMobile ? "default" : "pointer" }}
              >
                <Image
                  src="/dvlalogo.png"
                  alt="DVLA"
                  width={34}
                  height={34}
                  style={{ objectFit: "contain" }}
                  priority
                />
                <div style={{ textAlign: "left" }}>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 800,
                      color: "#fff",
                      letterSpacing: "-0.02em",
                      lineHeight: 1.1,
                    }}
                  >
                    DVLA NSS
                  </div>
                  <div
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      color: "rgba(255,255,255,0.8)",
                      marginTop: 2,
                      letterSpacing: "0.02em",
                    }}
                  >
                    Admin Platform
                  </div>
                </div>
              </button>
            )}
          </div>

          {}
          <div
            style={{
              padding: effectiveCollapsed ? "14px 8px 6px" : "16px 14px 6px",
              overflow: "hidden",
            }}
          >
            {!effectiveCollapsed && (
              <span
                style={{
                  fontSize: 9,
                  fontWeight: 800,
                  letterSpacing: "0.13em",
                  textTransform: "uppercase",
                  color: "rgba(255,255,255,0.5)",
                }}
              >
                Main Menu
              </span>
            )}
          </div>

          {}
          <nav
            style={{
              flex: 1,
              overflowY: "auto",
              overflowX: "hidden",
              padding: "0 8px",
              display: "flex",
              flexDirection: "column",
              gap: 2,
            }}
          >
            {navItems.map((item) => {
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`sidebar-link${active ? " active" : ""}`}
                  onClick={() => setMobileMenuOpen(false)}
                  title={effectiveCollapsed ? item.label : undefined}
                  aria-label={effectiveCollapsed ? item.label : undefined}
                  style={{
                    justifyContent: effectiveCollapsed
                      ? "center"
                      : "space-between",
                    padding: effectiveCollapsed ? "9px 0" : "9px 10px",
                  }}
                >
                  <span
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: effectiveCollapsed ? 0 : 10,
                      minWidth: 0,
                    }}
                  >
                    <span
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 18,
                        height: 18,
                        flexShrink: 0,
                        color: active ? C.primary : "inherit",
                      }}
                    >
                      <Icon size={16} strokeWidth={active ? 2.5 : 2} />
                    </span>
                    {!effectiveCollapsed && (
                      <span
                        style={{ overflow: "hidden", textOverflow: "ellipsis" }}
                      >
                        {item.label}
                      </span>
                    )}
                  </span>
                  {!effectiveCollapsed && active && (
                    <ChevronRight
                      size={12}
                      strokeWidth={2.5}
                      style={{ color: C.primary, flexShrink: 0 }}
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {}
          <div
            style={{
              padding: "10px 8px 14px",
              borderTop: `1px solid ${C.border}`,
            }}
          >
            {effectiveCollapsed ? (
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
                <ShieldCheck
                  size={12}
                  style={{
                    marginLeft: "auto",
                    flexShrink: 0,
                    opacity: 0.5,
                  }}
                />
              </button>
            )}
          </div>
        </aside>

        {}
        <div
          className="admin-content-root"
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            overflowY: "auto",
            WebkitOverflowScrolling: "touch",
            background: "#f8fafc",
          }}
        >
          {}
          <header
            style={{
              height: 60,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 24px",
              background: C.surface,
              borderBottom: `1px solid ${C.border}`,
              flexShrink: 0,
              gap: 16,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button
                className="mobile-hamburger"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
              >
                <Menu size={20} />
              </button>
              <span
                className="top-header-title"
                style={{
                  fontSize: 16,
                  fontWeight: 800,
                  color: C.primaryDark,
                  whiteSpace: "nowrap",
                }}
              >
                DVLA NSS Attendance Management System
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div ref={menuRef} style={{ position: "relative" }}>
                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 9,
                    border: "none",
                    background: "transparent",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  <div style={{ textAlign: "right" }}>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: C.primaryDark,
                        lineHeight: 1.3,
                      }}
                    >
                      Admin
                    </div>
                    <div
                      style={{
                        fontSize: 10,
                        color: C.mutedLight,
                        fontWeight: 500,
                      }}
                    >
                      System Owner
                    </div>
                  </div>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      background: C.primaryDark,
                      color: C.primaryLight,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 11,
                      fontWeight: 800,
                      letterSpacing: "0.04em",
                    }}
                  >
                    AD
                  </div>
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    style={{
                      position: "absolute",
                      right: 0,
                      top: 46,
                      background: C.surface,
                      border: `1px solid ${C.border}`,
                      borderRadius: 13,
                      boxShadow: "0 12px 30px rgba(15,23,42,0.1)",
                      padding: "6px",
                      width: 190,
                      zIndex: 50,
                    }}
                  >
                    <div
                      style={{
                        padding: "8px 10px 10px",
                        marginBottom: 4,
                        borderBottom: `1px solid ${C.border}`,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 9,
                        }}
                      >
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            background: C.primaryDark,
                            color: C.primaryLight,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 10,
                            fontWeight: 800,
                          }}
                        >
                          AD
                        </div>
                        <div>
                          <div
                            style={{
                              fontSize: 12,
                              fontWeight: 700,
                              color: C.primaryDark,
                            }}
                          >
                            Admin
                          </div>
                          <div style={{ fontSize: 10, color: C.mutedLight }}>
                            System Owner
                          </div>
                        </div>
                      </div>
                    </div>
                    <button
                      role="menuitem"
                      className="menu-item-btn"
                      onClick={() => {
                        setMenuOpen(false);
                        router.push("/admin/settings");
                      }}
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

          <main
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "28px 32px",
              background: C.bg,
            }}
          >
            <div style={{ maxWidth: 1800, margin: "0 auto", width: "100%" }}>
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
