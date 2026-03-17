"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type DropdownOption<T extends string> = {
  value: T;
  label: string;
};

type DropdownSize = "sm" | "md";


export function Dropdown<T extends string>({
  value,
  options,
  onChange,
  icon,
  size = "sm",
  fullWidth = false,
  align = "right",
  disabled = false,
}: {
  value: T;
  options: DropdownOption<T>[];
  onChange: (next: T) => void;
  icon?: React.ReactNode;
  size?: DropdownSize;
  fullWidth?: boolean;
  align?: "left" | "right";
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  const mounted = typeof document !== "undefined";
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{
    top: number;
    left?: number;
    right?: number;
    width: number;
  }>({ top: 0, width: 0 });

  const active = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open || !triggerRef.current) return;
    const compute = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      setCoords({
        top: rect.bottom + 4,
        left: align === "left" ? rect.left : undefined,
        right: align === "right" ? window.innerWidth - rect.right : undefined,
        width: rect.width,
      });
    };
    compute();
    window.addEventListener("scroll", compute, true);
    window.addEventListener("resize", compute);
    return () => {
      window.removeEventListener("scroll", compute, true);
      window.removeEventListener("resize", compute);
    };
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        triggerRef.current?.contains(e.target as Node) ||
        popoverRef.current?.contains(e.target as Node)
      ) return;
      setOpen(false);
    };
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", keyHandler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", keyHandler);
    };
  }, [open]);

  const sizeCfg =
    size === "md"
      ? { padding: "9px 12px", fontSize: 13 }
      : { padding: "7px 10px", fontSize: 12 };

  const popover = (
    <div
      ref={popoverRef}
      style={{
        position: "fixed",
        top: coords.top,
        left: coords.left,
        right: coords.right,
        minWidth: coords.width,
        background: "#ffffff",
        border: "1px solid #e2e8f0",
        borderRadius: 10,
        padding: 4,
        zIndex: 9999,
        maxHeight: "320px",
        overflowY: "auto",
        boxShadow: "0 4px 24px rgba(15,23,42,0.10), 0 1px 4px rgba(15,23,42,0.06)",
      }}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        const isHover = hoveredItem === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onMouseEnter={() => setHoveredItem(opt.value)}
            onMouseLeave={() => setHoveredItem(null)}
            onClick={() => {
              onChange(opt.value);
              setOpen(false);
            }}
            style={{
              width: "100%",
              border: "none",
              background: isActive
                ? "#f0fdf4"
                : isHover
                ? "#f8fafc"
                : "transparent",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              padding: "7px 10px",
              borderRadius: 7,
              fontFamily: "inherit",
              fontSize: 13,
              fontWeight: 400,
              color: isActive ? "#15803d" : "#0f172a",
              textAlign: "left",
              transition: "background 0.1s",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              {icon && !isActive && (
                <span style={{ display: "inline-flex", color: "#94a3b8", flexShrink: 0 }}>
                  {icon}
                </span>
              )}
              {opt.label}
            </span>
            {isActive && (
              <Check size={13} color="#16a34a" strokeWidth={2.5} style={{ flexShrink: 0 }} />
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      ref={triggerRef}
      style={{
        position: "relative",
        width: fullWidth ? "100%" : "auto",
        opacity: disabled ? 0.5 : 1,
        pointerEvents: disabled ? "none" : "auto",
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          width: fullWidth ? "100%" : "auto",
          padding: sizeCfg.padding,
          borderRadius: 8,
          border: `1px solid ${open ? "#16a34a" : "#e2e8f0"}`,
          background: "#ffffff",
          fontFamily: "inherit",
          fontSize: sizeCfg.fontSize,
          fontWeight: 400,
          color: active ? "#0f172a" : "#94a3b8",
          cursor: "pointer",
          transition: "border-color 0.15s, box-shadow 0.15s",
          boxShadow: open
            ? "0 0 0 3px rgba(22,163,74,0.12)"
            : "0 1px 2px rgba(15,23,42,0.04)",
          outline: "none",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
          {icon && (
            <span style={{ display: "inline-flex", color: "#94a3b8", flexShrink: 0 }}>
              {icon}
            </span>
          )}
          <span>{active?.label ?? "Select…"}</span>
        </span>
        <ChevronDown
          size={14}
          style={{
            color: "#94a3b8",
            flexShrink: 0,
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.15s",
          }}
        />
      </button>

      {mounted && open ? createPortal(popover, document.body) : null}
    </div>
  );
}
