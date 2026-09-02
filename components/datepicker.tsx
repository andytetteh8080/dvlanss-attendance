"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";
import { C } from "@/lib/colors";

// ─── Types ────────────────────────────────────────────────────────────────────
export type DateRange = { from: Date; to?: Date };

export interface DateRangePickerProps {
  value?: DateRange | null;
  onChange?: (range: DateRange | undefined) => void;
  mode?: "single" | "range";
  placeholder?: string;
  align?: "left" | "right";
  disabled?: boolean;
  clearable?: boolean;
}

// ─── Constants ────────────────────────────────────────────────────────────────
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function sameDay(a: Date, b: Date) { return ymd(a) === ymd(b); }
function isBetween(d: Date, a: Date, b: Date) {
  const [lo, hi] = a <= b ? [a, b] : [b, a];
  return d > lo && d < hi;
}
function fmt(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
function daysInMonth(y: number, m: number) { return new Date(y, m + 1, 0).getDate(); }
function startOffset(y: number, m: number) { return new Date(y, m, 1).getDay(); }

// ─── Calendar grid ────────────────────────────────────────────────────────────
function Calendar({
  year, month, from, to, hover, mode, onClick, onHover,
}: {
  year: number; month: number;
  from: Date | null; to: Date | null; hover: Date | null;
  mode: "single" | "range";
  onClick: (d: Date) => void;
  onHover: (d: Date | null) => void;
}) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const count = daysInMonth(year, month);
  const offset = startOffset(year, month);

  const effTo = mode === "range" && from && !to && hover
    ? (hover >= from ? hover : from) : to;
  const effFrom = mode === "range" && from && !to && hover && hover < from
    ? hover : from;

  const cells: (Date | null)[] = [
    ...Array(offset).fill(null),
    ...Array.from({ length: count }, (_, i) => new Date(year, month, i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div style={{ width: 220 }}>
      {/* Day headers */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", marginBottom: 6 }}>
        {DAYS.map(d => (
          <div key={d} style={{ textAlign: "center", fontSize: 10, fontWeight: 700, color: C.primary, letterSpacing: "0.04em", padding: "3px 0" }}>
            {d}
          </div>
        ))}
      </div>
      {/* Day cells */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: "1px 0" }}>
        {cells.map((d, i) => {
          if (!d) return <div key={`e-${i}`} style={{ height: 30 }} />;
          const isFrom = !!from && sameDay(d, from);
          const isTo = !!effTo && sameDay(d, effTo);
          const isCap = isFrom || isTo;
          const inRange = mode === "range" && !!effFrom && !!effTo && isBetween(d, effFrom, effTo);
          const isToday = sameDay(d, today);

          const fillLeft = inRange || (isTo && !!effFrom && effFrom < d);
          const fillRight = inRange || (isFrom && !!effTo && effTo > d);

          return (
            <div key={ymd(d)} style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", height: 30 }}>
              {fillLeft && <div style={{ position: "absolute", left: 0, top: 2, bottom: 2, width: "50%", background: "rgba(22,163,74,0.08)", zIndex: 0 }} />}
              {fillRight && <div style={{ position: "absolute", right: 0, top: 2, bottom: 2, width: "50%", background: "rgba(22,163,74,0.08)", zIndex: 0 }} />}
              {inRange && !isCap && <div style={{ position: "absolute", inset: "2px 0", background: "rgba(22,163,74,0.08)", zIndex: 0 }} />}
              <button
                type="button"
                onClick={() => onClick(d)}
                onMouseEnter={e => { onHover(d); if (!isCap) e.currentTarget.style.background = "rgba(22,163,74,0.1)"; }}
                onMouseLeave={e => { onHover(null); if (!isCap) e.currentTarget.style.background = "transparent"; }}
                style={{
                  position: "relative", zIndex: 1,
                  width: 28, height: 28, borderRadius: "50%",
                  border: isToday && !isCap ? `1.5px solid ${C.primary}` : "none",
                  background: isCap ? C.primary : "transparent",
                  color: isCap ? "#fff" : isToday ? C.primary : C.primaryDark,
                  fontWeight: isCap || isToday ? 700 : 400,
                  fontSize: 12, cursor: "pointer", fontFamily: "inherit",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  transition: "background 0.12s", outline: "none",
                }}
              >
                {d.getDate()}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export function DateRangePicker({
  value,
  onChange,
  mode = "range",
  placeholder,
  align = "left",
  disabled = false,
  clearable = true,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState<Date | null>(null);
  const [picking, setPicking] = useState<Date | null>(null);

  const today = new Date();
  const [navY, setNavY] = useState(today.getFullYear());
  const [navM, setNavM] = useState(today.getMonth());

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left?: number; right?: number }>({ top: 0 });

  useEffect(() => {
    if (!open || !triggerRef.current) return;
    const calc = () => {
      const r = triggerRef.current!.getBoundingClientRect();
      setPos({
        top: r.bottom + 6,
        left: align === "left" ? r.left : undefined,
        right: align === "right" ? window.innerWidth - r.right : undefined,
      });
    };
    calc();
    window.addEventListener("scroll", calc, true);
    window.addEventListener("resize", calc);
    return () => { window.removeEventListener("scroll", calc, true); window.removeEventListener("resize", calc); };
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      if (triggerRef.current?.contains(e.target as Node)) return;
      if (popRef.current?.contains(e.target as Node)) return;
      setOpen(false); setPicking(null);
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); setPicking(null); } };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  const handleOpen = () => {
    if (disabled) return;
    if (!open && value?.from) { setNavY(value.from.getFullYear()); setNavM(value.from.getMonth()); }
    setPicking(null);
    setOpen(v => !v);
  };

  const prevMonth = () => navM === 0 ? (setNavM(11), setNavY(y => y - 1)) : setNavM(m => m - 1);
  const nextMonth = () => navM === 11 ? (setNavM(0), setNavY(y => y + 1)) : setNavM(m => m + 1);
  const [nav2Y, nav2M] = navM === 11 ? [navY + 1, 0] : [navY, navM + 1];

  const handleDayClick = (d: Date) => {
    if (mode === "single") { onChange?.({ from: d, to: d }); setOpen(false); return; }
    if (!picking) {
      setPicking(d);
    } else {
      const from = picking <= d ? picking : d;
      const to = picking <= d ? d : picking;
      onChange?.({ from, to });
      setPicking(null);
      setOpen(false);
    }
  };

  const label = useMemo(() => {
    if (!value?.from) return null;
    if (mode === "single") return fmt(value.from);
    if (value.to && !sameDay(value.from, value.to)) return `${fmt(value.from)} – ${fmt(value.to)}`;
    return fmt(value.from);
  }, [value, mode]);

  const calFrom = picking ?? value?.from ?? null;
  const calTo = picking ? null : value?.to ?? null;
  const defaultPh = mode === "single" ? "Pick a date" : "Select date range";

  const navBtn: React.CSSProperties = {
    width: 28, height: 28, borderRadius: 6,
    border: `1px solid ${C.border}`, background: "transparent",
    display: "flex", alignItems: "center", justifyContent: "center",
    cursor: "pointer", color: C.mutedLight, outline: "none", flexShrink: 0,
    transition: "all 0.12s ease",
  };

  const popover = (
    <div
      ref={popRef}
      style={{
        position: "fixed", top: pos.top, left: pos.left, right: pos.right,
        zIndex: 9999, background: "#fff",
        border: `1px solid ${C.border}`, borderRadius: 12, padding: 16,
        boxShadow: "0 8px 30px rgba(15,23,42,0.12), 0 1px 3px rgba(15,23,42,0.06)",
        display: "flex", flexDirection: "column", gap: 12,
        animation: "drp-in 0.18s cubic-bezier(0.16,1,0.3,1)",
      }}
    >
      <style>{`@keyframes drp-in { from { opacity:0; transform:translateY(-6px) } to { opacity:1; transform:translateY(0) } }`}</style>

      {/* Month navigation */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
        <button type="button" style={navBtn} onClick={prevMonth}
          onMouseEnter={e => { e.currentTarget.style.color = C.primary; e.currentTarget.style.borderColor = C.primary; }}
          onMouseLeave={e => { e.currentTarget.style.color = C.mutedLight; e.currentTarget.style.borderColor = C.border; }}
        >
          <ChevronLeft size={13} />
        </button>

        <div style={{ display: "flex", flex: 1, justifyContent: mode === "range" ? "space-around" : "center" }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: C.primaryDark, letterSpacing: "-0.01em" }}>
            {MONTHS[navM]} {navY}
          </span>
          {mode === "range" && (
            <span style={{ fontSize: 12, fontWeight: 700, color: C.primaryDark, letterSpacing: "-0.01em" }}>
              {MONTHS[nav2M]} {nav2Y}
            </span>
          )}
        </div>

        <button type="button" style={navBtn} onClick={nextMonth}
          onMouseEnter={e => { e.currentTarget.style.color = C.primary; e.currentTarget.style.borderColor = C.primary; }}
          onMouseLeave={e => { e.currentTarget.style.color = C.mutedLight; e.currentTarget.style.borderColor = C.border; }}
        >
          <ChevronRight size={13} />
        </button>
      </div>

      {/* Calendar grids */}
      <div style={{ display: "flex", gap: 20 }}>
        <Calendar year={navY} month={navM} from={calFrom} to={calTo} hover={hover} mode={mode} onClick={handleDayClick} onHover={setHover} />
        {mode === "range" && (
          <Calendar year={nav2Y} month={nav2M} from={calFrom} to={calTo} hover={hover} mode={mode} onClick={handleDayClick} onHover={setHover} />
        )}
      </div>

      {/* Footer */}
      {(picking || value?.from) && (
        <div style={{ paddingTop: 10, borderTop: `1px solid ${C.surface}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 11, color: C.mutedLight }}>
            {picking ? `${fmt(picking)} → pick end` : label}
          </span>
          {clearable && value?.from && !picking && (
            <button
              type="button"
              onClick={() => { onChange?.(undefined); setOpen(false); }}
              style={{ display: "flex", alignItems: "center", gap: 3, padding: "3px 8px", borderRadius: 5, border: `1px solid ${C.border}`, background: C.surface, color: "#ef4444", fontSize: 11, fontWeight: 500, cursor: "pointer", fontFamily: "inherit", outline: "none" }}
            >
              <X size={10} /> Clear
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div style={{ position: "relative", display: "inline-block" }}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={handleOpen}
        style={{
          display: "inline-flex", alignItems: "center", gap: 6,
          padding: "7px 10px", borderRadius: 7,
          border: `1px solid ${open ? C.primary : C.border}`,
          background: "#fff", fontFamily: "inherit",
          fontSize: 12, fontWeight: 400,
          color: label ? C.primaryDark : C.mutedLight,
          cursor: disabled ? "not-allowed" : "pointer",
          opacity: disabled ? 0.5 : 1, outline: "none",
          transition: "border-color 0.15s, box-shadow 0.15s",
          boxShadow: open ? "0 0 0 3px rgba(22,163,74,0.1)" : "0 1px 2px rgba(15,23,42,0.04)",
          whiteSpace: "nowrap",
        }}
      >
        <CalendarIcon size={13} color={open ? C.primary : C.mutedLight} style={{ flexShrink: 0 }} />
        <span style={{ flex: 1 }}>{label ?? (placeholder ?? defaultPh)}</span>
        {clearable && value?.from ? (
          <span
            role="button" tabIndex={0}
            onClick={e => { e.stopPropagation(); onChange?.(undefined); }}
            onKeyDown={e => { if (e.key === "Enter") { e.stopPropagation(); onChange?.(undefined); } }}
            style={{ display: "flex", alignItems: "center", color: C.mutedLight, cursor: "pointer" }}
          >
            <X size={11} />
          </span>
        ) : (
          <svg width="11" height="11" viewBox="0 0 14 14" fill="none"
            style={{ color: C.mutedLight, flexShrink: 0, transform: open ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.15s" }}
          >
            <path d="M3 5l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
      {typeof document !== "undefined" && open && createPortal(popover, document.body)}
    </div>
  );
}