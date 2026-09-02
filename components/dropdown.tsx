"use client";

import { Check, ChevronDown, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type DropdownOption<T extends string> = {
  value: T;
  label: string;
  selectedLabel?: string;
  icon?: React.ReactNode;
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
  placeholder = "Select…",
  searchable = false,
}: {
  value: T;
  options: DropdownOption<T>[];
  onChange: (next: T) => void;
  icon?: React.ReactNode;
  size?: DropdownSize;
  fullWidth?: boolean;
  align?: "left" | "right";
  disabled?: boolean;
  placeholder?: string;
  searchable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  const mounted = typeof document !== "undefined";
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [coords, setCoords] = useState<{
    top: number;
    left?: number;
    right?: number;
    width: number;
  }>({ top: 0, width: 0 });

  const active = options.find((o) => o.value === value);
  const displayLabel = active?.selectedLabel || active?.label || placeholder;

  const filteredOptions = useMemo(() => {
    if (!searchable || !search.trim()) return options;
    const q = search.toLowerCase().trim();
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, search, searchable]);

  useEffect(() => {
    if (open && searchable) {
      setTimeout(() => searchInputRef.current?.focus(), 10);
    }
  }, [open, searchable]);

  const onOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (!isOpen) {
      setSearch("");
    }
  };

  useEffect(() => {
    if (!open || !triggerRef.current) return;
    const compute = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const windowHeight = window.innerHeight;
      
      // Estimate popover height based on options and search bar
      const searchHeight = searchable ? 45 : 0;
      const optionsHeight = Math.min(filteredOptions.length * 36 + 8, 280);
      const popoverHeight = searchHeight + optionsHeight;
      
      const spaceBelow = windowHeight - rect.bottom - 10;
      const spaceAbove = rect.top - 10;

      let top = rect.bottom + 4;
      
      // If not enough space below AND more space above, flip it
      if (spaceBelow < popoverHeight && spaceAbove > spaceBelow) {
        top = Math.max(10, rect.top - popoverHeight - 4);
      }

      setCoords({
        top,
        left: align === "left" ? rect.left : undefined,
        right: align === "right" ? window.innerWidth - rect.right : undefined,
        width: Math.max(rect.width, 200),
      });
    };
    compute();
    window.addEventListener("scroll", compute, true);
    window.addEventListener("resize", compute);
    return () => {
      window.removeEventListener("scroll", compute, true);
      window.removeEventListener("resize", compute);
    };
  }, [open, align, filteredOptions.length, searchable]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        triggerRef.current?.contains(e.target as Node) ||
        popoverRef.current?.contains(e.target as Node)
      )
        return;
      onOpenChange(false);
    };
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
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
        borderRadius: 12,
        padding: 4,
        zIndex: 9999,
        maxHeight: "320px",
        display: "flex",
        flexDirection: "column",
        boxShadow:
          "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
      }}
    >
      {searchable && (
        <div
          style={{
            padding: "4px 8px 8px",
            borderBottom: "1px solid #f1f5f9",
            marginBottom: 4,
          }}
        >
          <div style={{ position: "relative" }}>
            <Search
              size={13}
              color="#94a3b8"
              style={{
                position: "absolute",
                left: 8,
                top: "50%",
                transform: "translateY(-50%)",
              }}
            />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              style={{
                width: "100%",
                padding: "7px 28px",
                borderRadius: 7,
                border: "1px solid #e2e8f0",
                fontSize: 12,
                color: "#000",
                outline: "none",
                fontFamily: "inherit",
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                style={{
                  position: "absolute",
                  right: 8,
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  padding: 0,
                  cursor: "pointer",
                  color: "#94a3b8",
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      )}

      <div style={{ overflowY: "auto", flex: 1 }}>
        {filteredOptions.length === 0 ? (
          <div
            style={{
              padding: "16px 12px",
              textAlign: "center",
              color: "#64748b",
              fontSize: 12,
              fontStyle: "italic",
            }}
          >
            No results found
          </div>
        ) : (
          filteredOptions.map((opt) => {
            const isActive = opt.value === value;
            const isHover = hoveredItem === opt.value;
            const itemIcon = opt.icon || (icon && !isActive ? icon : null);

            return (
              <button
                key={opt.value}
                type="button"
                onMouseEnter={() => setHoveredItem(opt.value)}
                onMouseLeave={() => setHoveredItem(null)}
                onClick={() => {
                  onChange(opt.value);
                  onOpenChange(false);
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
                  fontWeight: isActive ? 600 : 400,
                  color: isActive ? "#15803d" : "#0f172a",
                  textAlign: "left",
                  transition: "background 0.1s",
                  marginBottom: 2,
                }}
              >
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    overflow: "hidden",
                  }}
                >
                  {itemIcon && (
                    <span
                      style={{
                        display: "inline-flex",
                        color: isActive ? "inherit" : "#94a3b8",
                        flexShrink: 0,
                      }}
                    >
                      {itemIcon}
                    </span>
                  )}
                  <span
                    style={{
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {opt.label}
                  </span>
                </span>
                {isActive && (
                  <Check
                    size={13}
                    color="#16a34a"
                    strokeWidth={2.5}
                    style={{ flexShrink: 0 }}
                  />
                )}
              </button>
            );
          })
        )}
      </div>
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
        onClick={() => onOpenChange(!open)}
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
          <span
            style={{
              flex: 1,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              textAlign: "left",
            }}
          >
            {displayLabel}
          </span>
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
