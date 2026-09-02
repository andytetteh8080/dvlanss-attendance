"use client";

import { useMemo, useRef, useState } from "react";
import {
  Users,
  UserPlus,
  User,
  Search,
  Building2,
  Mail,
  Phone,
  QrCode,
  Pencil,
  Trash2,
  CalendarDays,
  X,
  Download,
  Shield,
  Copy,
  CheckCircle2,
  Save,
  List,
  AlertTriangle,
  Upload,
  MapPin,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";
import { DVLA_DEPARTMENT } from "../../../lib/dvlaDepartment";
import { DVLA_STATION } from "../../../lib/dvlaStation";
import { C } from "../../../lib/colors";
import { avatarColor, getInitials } from "../../../lib/avatar";
import { getBaseUrl } from "../../../lib/baseUrl";
import { Dropdown } from "@/components/dropdown";
import { BulkImportModal } from "@/components/bulkimport";

type EmployeeRecord = {
  staffId: string;
  name: string;
  email: string;
  phone: string;
  gender: string;
  departmentName: string;
  stationName: string;
  avatar: string;
  qrToken: string;
  dateAdded: string;
};

type Department = {
  id: string;
  name: string;
};

type AddEmployeePayload = {
  name: string;
  email: string;
  phone: string;
  departmentName: string;
  stationName: string;
  gender: string;
};

const inputBase: React.CSSProperties = {
  padding: "9px 12px",
  borderRadius: 9,
  border: `1.5px solid ${C.border}`,
  background: "#fff",
  fontSize: "16px", // Set to 16px to prevent iOS auto-zoom
  color: "#000",
  fontFamily: "inherit",
  outline: "none",
  width: "100%",
  boxSizing: "border-box",
  transition: "border-color 0.15s",
};

const labelBase: React.CSSProperties = {
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: C.outerGreen,
  marginBottom: 5,
  display: "block",
};

function formatDate(raw: string): string {
  const d = new Date(raw.includes("T") ? raw : `${raw}T00:00:00`);
  if (isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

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

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        border: "none",
        background: C.surface2,
        borderRadius: 7,
        width: 28,
        height: 28,
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <X size={13} color={C.outerGreen} />
    </button>
  );
}

function Avatar({
  staffId,
  initials,
  size = 36,
}: {
  staffId: string;
  initials: string;
  size?: number;
}) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.27),
        flexShrink: 0,
        background: avatarColor(staffId),
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.3,
        fontWeight: 700,
      }}
    >
      {initials}
    </div>
  );
}

function FormField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
      <label style={labelBase}>{label}</label>
      {children}
    </div>
  );
}

function QRModal({
  emp,
  onClose,
  onNotify,
}: {
  emp: EmployeeRecord;
  onClose: () => void;
  onNotify: (text: string, type?: "success" | "info" | "warning") => void;
}) {
  const url = `${getBaseUrl()}/checkin/${emp.qrToken}`;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const ok = await copyText(url);
    if (!ok) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleDownload() {
    const svg = svgRef.current;
    if (!svg) return;
    const svgString = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, 512, 512);
      ctx.drawImage(img, 64, 64, 384, 384);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(pngBlob);
        a.download = `${emp.staffId}-qr.png`;
        a.click();
        URL.revokeObjectURL(a.href);
        onNotify("QR code downloaded successfully.", "success");
      }, "image/png");
      URL.revokeObjectURL(blobUrl);
    };
    img.src = blobUrl;
  }

  return (
    <Overlay onClose={onClose}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 20,
        }}
      >
        <div
          style={{
            width: "100%",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontWeight: 700, fontSize: 14, color: C.primaryDark }}>
            Employee QR Code
          </span>
          <CloseButton onClick={onClose} />
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 16,
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Avatar
              staffId={emp.staffId}
              initials={emp.avatar || getInitials(emp.name)}
              size={48}
            />
            <div style={{ textAlign: "center" }}>
              <div
                style={{ fontWeight: 700, color: C.primaryDark, fontSize: 14 }}
              >
                {emp.name}
              </div>
              <div style={{ fontSize: 11, color: C.outerGreen }}>
                {emp.staffId}
              </div>
            </div>
          </div>
          <div
            style={{
              width: 180,
              height: 180,
              background: C.surface2,
              borderRadius: 12,
              border: `2px solid ${C.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <QRCodeSVG
              ref={svgRef}
              value={url}
              size={160}
              level="H"
              includeMargin
            />
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              width: "100%",
            }}
          >
            <div
              style={{
                background: C.surface2,
                borderRadius: 9,
                padding: "8px 10px",
                fontSize: 10,
                fontFamily: "monospace",
                color: C.outerGreen,
                letterSpacing: "0.06em",
                border: `1px solid ${C.border}`,
                display: "flex",
                alignItems: "center",
                gap: 7,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                flex: 1,
              }}
            >
              <Shield size={10} color={C.primary} />
              {url}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              title={copied ? "Copied!" : "Copy link"}
              style={{
                border: "none",
                borderRadius: 8,
                padding: "6px 8px",
                background: copied ? "#ecfdf5" : C.surface2,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {copied ? (
                <CheckCircle2 size={14} color={C.primary} />
              ) : (
                <Copy size={14} color={C.outerGreen} />
              )}
            </button>
          </div>
          <button
            type="button"
            onClick={handleDownload}
            style={{
              width: "100%",
              padding: "10px",
              borderRadius: 10,
              border: "none",
              background: C.primary,
              color: "#fff",
              fontWeight: 700,
              fontSize: 12,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
              fontFamily: "inherit",
            }}
          >
            <Download size={13} /> Download QR Code
          </button>
          <p
            style={{
              margin: 0,
              fontSize: 10,
              color: C.outerGreen,
              textAlign: "center",
              lineHeight: 1.5,
            }}
          >
            Secure token only — no raw personal data embedded in payload.
          </p>
        </div>
      </div>
    </Overlay>
  );
}

type EditForm = {
  name: string;
  departmentName: string;
  stationName: string;
  email: string;
  phone: string;
  gender: string;
};

type EditEmployeeModalProps = {
  emp: EmployeeRecord;
  departments: Department[];
  onClose: () => void;
  onSave: (staffId: string, payload: EditForm) => Promise<void>;
};

function EditEmployeeModal({
  emp,
  departments,
  onClose,
  onSave,
}: EditEmployeeModalProps) {
  const [form, setForm] = useState<EditForm>({
    name: emp.name,
    departmentName: emp.departmentName,
    stationName: emp.stationName ?? "",
    email: emp.email,
    phone: emp.phone ?? "",
    gender: emp.gender ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const allDeptNames = useMemo(() => {
    const fromData = departments.map((d) => d.name);
    const fromStatic = (DVLA_DEPARTMENT as (string | { name: string })[]).map(
      (d) => (typeof d === "string" ? d : d.name),
    );
    return Array.from(new Set([...fromStatic, ...fromData]))
      .filter(Boolean)
      .sort();
  }, [departments]);

  const deptOptions = useMemo(
    () =>
      allDeptNames.map((name) => ({
        value: name,
        label: name,
        icon: <Building2 size={13} />,
      })),
    [allDeptNames],
  );

  const stationOptions = useMemo(
    () =>
      DVLA_STATION.map((s) => ({
        value: s.name,
        label: s.name,
        icon: <MapPin size={13} />,
      })),
    [],
  );

  function setField(key: keyof EditForm, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError(null);
    setSaved(false);
  }

  const isDirty =
    form.name !== emp.name ||
    form.departmentName !== emp.departmentName ||
    form.stationName !== (emp.stationName ?? "") ||
    form.email !== emp.email ||
    form.phone !== (emp.phone ?? "") ||
    form.gender !== (emp.gender ?? "");

  const canSave =
    isDirty &&
    form.name.trim() &&
    form.email.trim() &&
    form.departmentName &&
    form.stationName &&
    !saving;

  async function handleSave() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(emp.staffId, {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        departmentName: form.departmentName,
        stationName: form.stationName,
        gender: form.gender,
      });
      setSaved(true);
      setTimeout(() => onClose(), 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save changes.");
      setSaving(false);
    }
  }

  return (
    <Overlay onClose={onClose} width={420}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              background: "rgba(22,163,74,0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Pencil size={15} color={C.primary} />
          </div>
          <div>
            <div
              style={{ fontWeight: 800, fontSize: 14, color: C.primaryDark }}
            >
              Edit Employee
            </div>
            <div style={{ fontSize: 10, color: C.outerGreen, fontWeight: 500 }}>
              {emp.staffId}
            </div>
          </div>
        </div>
        <CloseButton onClick={onClose} />
      </div>

      {error && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            marginBottom: 14,
            background: "#fef2f2",
            border: "1px solid rgba(220,38,38,0.2)",
            fontSize: 12,
            fontWeight: 600,
            color: "#dc2626",
          }}
        >
          {error}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <FormField label="Full Name *">
          <input
            style={{
              ...inputBase,
              borderColor: form.name !== emp.name ? C.primary : C.border,
            }}
            value={form.name}
            onChange={(e) => setField("name", e.target.value)}
            placeholder="Full name"
            autoFocus
          />
        </FormField>

        <FormField label="Department">
          <Dropdown<string>
            value={form.departmentName}
            options={deptOptions}
            onChange={(val) => setField("departmentName", val)}
            icon={<Building2 size={13} />}
            size="md"
            fullWidth
            searchable
          />
        </FormField>

        <FormField label="Station">
          <Dropdown<string>
            value={form.stationName}
            options={stationOptions}
            onChange={(val) => setField("stationName", val)}
            icon={<MapPin size={13} />}
            size="md"
            fullWidth
            searchable
          />
        </FormField>

        <FormField label="Gender">
          <Dropdown<string>
            value={form.gender}
            options={[
              { value: "Male", label: "Male", icon: <User size={13} /> },
              { value: "Female", label: "Female", icon: <User size={13} /> },
            ]}
            onChange={(val) => setField("gender", val)}
            icon={<User size={13} />}
            size="md"
            fullWidth
            disabled={saving}
          />
        </FormField>

        <FormField label="Email *">
          <input
            style={{
              ...inputBase,
              borderColor: form.email !== emp.email ? C.primary : C.border,
            }}
            type="email"
            value={form.email}
            onChange={(e) => setField("email", e.target.value)}
            placeholder="email@example.com"
          />
        </FormField>

        <FormField label="Phone">
          <input
            style={{
              ...inputBase,
              borderColor:
                form.phone !== (emp.phone ?? "") ? C.primary : C.border,
            }}
            type="tel"
            value={form.phone}
            onChange={(e) => setField("phone", e.target.value)}
            placeholder="+233 24 000 0000"
          />
        </FormField>
      </div>

      {isDirty && (
        <div
          style={{
            marginTop: 14,
            padding: "10px 14px",
            borderRadius: 10,
            background: "rgba(22,163,74,0.06)",
            border: "1px solid rgba(22,163,74,0.18)",
            fontSize: 11,
            color: C.outerGreen,
            lineHeight: 1.6,
          }}
        >
          <strong
            style={{
              display: "block",
              marginBottom: 4,
              fontSize: 10,
              letterSpacing: "0.07em",
              textTransform: "uppercase",
            }}
          >
            Changes to be saved:
          </strong>
          {form.name !== emp.name && (
            <div>
              · Name:{" "}
              <strong style={{ color: C.primaryDark }}>{form.name}</strong>
            </div>
          )}
          {form.departmentName !== emp.departmentName && (
            <div>
              · Department:{" "}
              <strong style={{ color: C.primaryDark }}>
                {form.departmentName}
              </strong>
            </div>
          )}
          {form.stationName !== (emp.stationName ?? "") && (
            <div>
              · Station:{" "}
              <strong style={{ color: C.primaryDark }}>
                {form.stationName}
              </strong>
            </div>
          )}
          {form.email !== emp.email && (
            <div>
              · Email:{" "}
              <strong style={{ color: C.primaryDark }}>{form.email}</strong>
            </div>
          )}
          {form.phone !== (emp.phone ?? "") && (
            <div>
              · Phone:{" "}
              <strong style={{ color: C.primaryDark }}>
                {form.phone || "(cleared)"}
              </strong>
            </div>
          )}
          {form.gender !== (emp.gender ?? "") && (
            <div>
              · Gender:{" "}
              <strong style={{ color: C.primaryDark }}>{form.gender}</strong>
            </div>
          )}
        </div>
      )}

      <div
        style={{
          display: "flex",
          gap: 10,
          justifyContent: "flex-end",
          marginTop: 20,
        }}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          style={{
            padding: "9px 18px",
            borderRadius: 9,
            border: `1.5px solid ${C.border}`,
            background: "#fff",
            color: C.primaryDark,
            fontSize: 12,
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={!canSave}
          style={{
            padding: "9px 20px",
            borderRadius: 9,
            border: "none",
            background: saved ? "#16a34a" : !canSave ? C.border : C.primary,
            color: "#fff",
            fontSize: 12,
            fontWeight: 700,
            cursor: !canSave ? "not-allowed" : "pointer",
            transition: "background 0.15s",
            display: "flex",
            alignItems: "center",
            gap: 7,
            fontFamily: "inherit",
          }}
        >
          {saved ? (
            <>
              <CheckCircle2 size={13} /> Saved!
            </>
          ) : saving ? (
            "Saving…"
          ) : (
            <>
              <Save size={13} /> Save Changes
            </>
          )}
        </button>
      </div>
    </Overlay>
  );
}

type AddEmployeeForm = {
  name: string;
  departmentName: string;
  stationName: string;
  email: string;
  phone: string;
  gender: string;
};

function AddEmployeeModal({
  departments,
  isLoadingDepartments,
  onClose,
  onAdd,
}: {
  departments: Department[];
  isLoadingDepartments: boolean;
  onClose: () => void;
  onAdd: (payload: AddEmployeePayload) => Promise<void>;
}) {
  const [form, setForm] = useState<AddEmployeePayload>({
    name: "",
    departmentName: "",
    stationName: "",
    email: "",
    phone: "",
    gender: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allDeptNames = useMemo(() => {
    const fromData = departments.map((d) => d.name);
    const fromStatic = (DVLA_DEPARTMENT as (string | { name: string })[]).map(
      (d) => (typeof d === "string" ? d : d.name),
    );
    return Array.from(new Set([...fromStatic, ...fromData]))
      .filter(Boolean)
      .sort();
  }, [departments]);

  const deptOptions = useMemo(
    () =>
      allDeptNames.map((name) => ({
        value: name,
        label: name,
        icon: <Building2 size={13} />,
      })),
    [allDeptNames],
  );

  const stationOptions = useMemo(
    () =>
      DVLA_STATION.map((s) => ({
        value: s.name,
        label: s.name,
        icon: <MapPin size={13} />,
      })),
    [],
  );

  const canSubmit = Boolean(
    form.name.trim() &&
    form.email.trim() &&
    form.departmentName &&
    form.stationName &&
    form.gender,
  );

  function setField(key: keyof AddEmployeeForm, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleAdd() {
    if (!canSubmit || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await onAdd({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        departmentName: form.departmentName,
        stationName: form.stationName,
        gender: form.gender,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add employee.");
      setSubmitting(false);
    }
  }

  return (
    <Overlay onClose={onClose} width={380}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20,
        }}
      >
        <span style={{ fontWeight: 800, fontSize: 15, color: C.primaryDark }}>
          Add New Employee
        </span>
        <CloseButton onClick={onClose} />
      </div>

      {error && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            marginBottom: 14,
            background: "#fef2f2",
            border: "1px solid rgba(220,38,38,0.2)",
            fontSize: 12,
            fontWeight: 600,
            color: "#dc2626",
          }}
        >
          {error}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
        <FormField label="Full Name *">
          <input
            style={inputBase}
            value={form.name}
            onChange={(e) => setField("name", e.target.value)}
            placeholder="e.g. Andy Smith"
            autoFocus
          />
        </FormField>

        <FormField label="Department *">
          <Dropdown<string>
            value={form.departmentName}
            options={deptOptions}
            onChange={(val) => setField("departmentName", val)}
            icon={<Building2 size={13} />}
            size="md"
            fullWidth
            disabled={isLoadingDepartments}
            searchable
          />
        </FormField>

        <FormField label="Station *">
          <Dropdown<string>
            value={form.stationName}
            options={stationOptions}
            onChange={(val) => setField("stationName", val)}
            icon={<MapPin size={13} />}
            size="md"
            fullWidth
            disabled={isLoadingDepartments}
            searchable
          />
        </FormField>

        <FormField label="Gender *">
          <Dropdown<string>
            value={form.gender}
            options={[
              { value: "Male", label: "Male", icon: <User size={13} /> },
              { value: "Female", label: "Female", icon: <User size={13} /> },
            ]}
            onChange={(val) => setField("gender", val)}
            icon={<User size={13} />}
            size="md"
            fullWidth
            disabled={submitting}
          />
        </FormField>

        <FormField label="Email *">
          <input
            style={inputBase}
            type="email"
            value={form.email}
            onChange={(e) => setField("email", e.target.value)}
            placeholder="andy@example.com"
          />
        </FormField>
        <FormField label="Phone">
          <input
            style={inputBase}
            type="tel"
            value={form.phone}
            onChange={(e) => setField("phone", e.target.value)}
            placeholder="+233 24 000 0000"
          />
        </FormField>
      </div>

      <div
        style={{
          display: "flex",
          gap: 10,
          justifyContent: "flex-end",
          marginTop: 20,
        }}
      >
        <button
          type="button"
          onClick={onClose}
          style={{
            padding: "9px 18px",
            borderRadius: 9,
            border: `1px solid ${C.border}`,
            background: "#fff",
            color: C.primaryDark,
            fontSize: 12,
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleAdd}
          disabled={!canSubmit || isLoadingDepartments || submitting}
          style={{
            padding: "9px 18px",
            borderRadius: 9,
            border: "none",
            background:
              !canSubmit || isLoadingDepartments || submitting
                ? C.border
                : C.primary,
            color: "#fff",
            fontSize: 12,
            fontWeight: 700,
            cursor:
              !canSubmit || isLoadingDepartments || submitting
                ? "not-allowed"
                : "pointer",
            transition: "background 0.15s",
            fontFamily: "inherit",
          }}
        >
          {submitting ? "Adding…" : "Add Employee"}
        </button>
      </div>
    </Overlay>
  );
}

function DeleteModal({
  onConfirm,
  onCancel,
}: {
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Overlay onClose={onCancel} width={320}>
      <div style={{ textAlign: "center" }}>
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: "#fef2f2",
            border: "1px solid rgba(220,38,38,0.2)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 14px",
          }}
        >
          <Trash2 size={18} color={C.red} />
        </div>
        <div
          style={{
            fontWeight: 700,
            fontSize: 14,
            color: C.primaryDark,
            marginBottom: 8,
          }}
        >
          Delete Employee?
        </div>
        <div
          style={{
            fontSize: 12,
            color: C.outerGreen,
            marginBottom: 22,
            lineHeight: 1.55,
          }}
        >
          This will permanently remove the employee record and their QR code.
          This action cannot be undone.
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button
            type="button"
            onClick={onCancel}
            style={{
              flex: 1,
              padding: "9px",
              borderRadius: 9,
              border: `1px solid ${C.border}`,
              background: "#fff",
              color: C.primaryDark,
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            style={{
              flex: 1,
              padding: "9px",
              borderRadius: 9,
              border: "none",
              background: C.red,
              color: "#fff",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            Delete
          </button>
        </div>
      </div>
    </Overlay>
  );
}

function Overlay({
  children,
  onClose,
  width = 320,
}: {
  children: React.ReactNode;
  onClose: () => void;
  width?: number;
}) {
  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(15,23,42,0.55)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#fff",
          borderRadius: 20,
          padding: "24px",
          width: "100%",
          maxWidth: width,
          boxShadow: "0 24px 64px rgba(0,0,0,0.18)",
          maxHeight: "calc(100vh - 40px)",
          overflowY: "auto",
          animation: "fadeUp 0.2s cubic-bezier(.16,1,.3,1)",
          WebkitOverflowScrolling: "touch", // Smooth scroll on iOS
        }}
      >
        {children}
      </div>
    </div>
  );
}

function getStationCode(name: string): string {
  if (!name) return "—";
  const station = (DVLA_STATION as { name: string; code: string }[]).find(
    (s) =>
      s.name.toLowerCase() === name.toLowerCase() ||
      s.code.toLowerCase() === name.toLowerCase(),
  );
  return station ? station.code : name;
}

export default function EmployeesPage() {
  const [query, setQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [stationFilter, setStationFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState("all");
  const [qrEmp, setQrEmp] = useState<EmployeeRecord | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editEmp, setEditEmp] = useState<EmployeeRecord | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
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

  const { data: employeesRaw, mutate: mutateEmployees } = useSWR<
    EmployeeRecord[]
  >("/api/employees", fetcher);
  const { data: departmentsRaw } = useSWR<Department[]>(
    "/api/departments",
    fetcher,
  );
  const isLoadingDepartments = departmentsRaw === undefined;
  const isLoadingEmployees = employeesRaw === undefined;

  const employees = useMemo(
    () => (Array.isArray(employeesRaw) ? employeesRaw : []),
    [employeesRaw],
  );

  const deptMap = useMemo(() => {
    const map = new Map<string, string>();
    DVLA_DEPARTMENT.forEach((d) => {
      map.set(d.name, d.code);
    });
    return map;
  }, []);

  const stationMap = useMemo(() => {
    const map = new Map<string, string>();
    DVLA_STATION.forEach((s) => {
      map.set(s.name, s.code);
    });
    return map;
  }, []);

  const departments = useMemo(
    () => (Array.isArray(departmentsRaw) ? departmentsRaw : []),
    [departmentsRaw],
  );

  const allDeptNamesForFilter = useMemo(() => {
    const fromData = departments.map((d) => d.name);
    const fromStatic = (DVLA_DEPARTMENT as (string | { name: string })[]).map(
      (d) => (typeof d === "string" ? d : d.name),
    );
    return Array.from(new Set([...fromStatic, ...fromData]))
      .filter(Boolean)
      .sort();
  }, [departments]);

  const deptFilterOptions = useMemo(
    () => [
      { value: "all", label: "All Departments", icon: <List size={13} /> },
      ...allDeptNamesForFilter.map((name) => ({
        value: name,
        label: name,
        icon: <Building2 size={13} />,
      })),
    ],
    [allDeptNamesForFilter],
  );

  const stationFilterOptions = useMemo(
    () => [
      {
        value: "all",
        label: "All Stations",
        icon: <List size={13} />,
      },
      ...DVLA_STATION.map((s) => ({
        value: s.code,
        label: s.name,
        icon: <MapPin size={13} />,
      })),
    ],
    [],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return employees.filter((emp) => {
      const matchesSearch =
        !q ||
        emp.name.toLowerCase().includes(q) ||
        emp.staffId.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q);
      const matchesDept =
        departmentFilter === "all" ||
        emp.departmentName?.trim().toLowerCase() ===
          departmentFilter.trim().toLowerCase();
      const matchesStation =
        stationFilter === "all" ||
        emp.stationName?.trim().toLowerCase() === stationFilter.toLowerCase() ||
        getStationCode(emp.stationName || "").toLowerCase() ===
          stationFilter.toLowerCase();
      const matchesGender =
        genderFilter === "all" ||
        emp.gender?.trim().toLowerCase() === genderFilter.trim().toLowerCase();
      return matchesSearch && matchesDept && matchesStation && matchesGender;
    });
  }, [employees, query, departmentFilter, stationFilter, genderFilter]);

  async function handleDelete(staffId: string) {
    try {
      const res = await fetch("/api/employees", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId }),
      });
      if (!res.ok) throw new Error("Delete failed");
      mutateEmployees();
      notify("Employee deleted successfully.", "success");
    } catch (e) {
      console.error("Failed to delete employee", e);
      notify("Failed to delete employee.", "warning");
    }
    setDeleteId(null);
  }

  async function handleAddEmployee(payload: AddEmployeePayload): Promise<void> {
    try {
      await fetch("/api/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: payload.departmentName }),
      });
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Failed to add employee");

      const newEmp: EmployeeRecord = {
        staffId: resData.staffId,
        name: payload.name,
        email: payload.email,
        phone: payload.phone,
        gender: payload.gender,
        departmentName: payload.departmentName,
        stationName: payload.stationName,
        avatar: getInitials(payload.name),
        qrToken: resData.qrToken,
        dateAdded: new Date().toISOString().slice(0, 10),
      };
      mutateEmployees();
      setShowAdd(false);
      setQrEmp(newEmp);
      notify(`Employee "${payload.name}" added successfully.`, "success");
    } catch (e) {
      throw e;
    }
  }

  async function handleEditSave(
    staffId: string,
    payload: EditForm,
  ): Promise<void> {
    try {
      await fetch("/api/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: payload.departmentName }),
      });
      const res = await fetch("/api/employees", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId, ...payload }),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || "Update failed");
      mutateEmployees();
      notify(`Profile for "${payload.name}" updated.`, "success");
    } catch (e) {
      throw e;
    }
  }

  return (
    <>
      {}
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
            animation: "toastFadeUp 0.3s cubic-bezier(.16,1,.3,1)",
          }}
        >
          {toast.type === "success" && <CheckCircle2 size={16} />}
          {toast.type === "warning" && <AlertTriangle size={16} />}
          {toast.text}
        </div>
      )}

      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(14px) scale(0.98); }
          to   { opacity: 1; transform: none; }
        }
        @keyframes toastFadeUp {
          from { opacity: 0; transform: translate(-50%, 20px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
        .emp-row { transition: background 0.12s; }
        .emp-row:hover td { background: ${C.surface} !important; }
        .icon-btn {
          display: inline-flex; align-items: center; padding: 7px; border-radius: 8px;
          cursor: pointer; border: 1.5px solid ${C.border}; background: #fff;
          color: ${C.primaryDark}; transition: all 0.13s;
        }
        .icon-btn:hover { border-color: #94a3b8; background: #f8fafc; }
        .icon-btn.edit:hover { border-color: ${C.primary}; background: rgba(22,163,74,0.06); color: ${C.primary}; }
        .icon-btn.del { border-color: rgba(220,38,38,0.2); background: #fef2f2; color: ${C.red}; }
        .icon-btn.del:hover { border-color: #dc2626; background: #fee2e2; }

        @media (max-width: 768px) {
          .page-header {
            flex-direction: column !important;
            align-items: stretch !important;
          }
          .header-actions {
            width: 100%;
            display: grid !important;
            grid-template-columns: 1fr 1fr;
            gap: 10px !important;
          }
          .header-actions button {
            width: 100%;
            justify-content: center;
          }
          .filter-bar {
            flex-direction: column !important;
            align-items: stretch !important;
            padding: 12px 16px !important;
          }
          .filter-item {
            width: 100% !important;
            flex: 1 1 100% !important;
          }
          .filter-count {
            margin-left: 0 !important;
            margin-top: 8px;
            text-align: right;
          }
        }
      `}</style>

      {}
      {qrEmp && (
        <QRModal emp={qrEmp} onClose={() => setQrEmp(null)} onNotify={notify} />
      )}
      {showAdd && (
        <AddEmployeeModal
          departments={departments}
          isLoadingDepartments={isLoadingDepartments}
          onClose={() => setShowAdd(false)}
          onAdd={handleAddEmployee}
        />
      )}
      {editEmp && (
        <EditEmployeeModal
          emp={editEmp}
          departments={departments}
          onClose={() => setEditEmp(null)}
          onSave={handleEditSave}
        />
      )}
      {deleteId && (
        <DeleteModal
          onConfirm={() => handleDelete(deleteId)}
          onCancel={() => setDeleteId(null)}
        />
      )}
      {showImport && (
        <BulkImportModal
          onClose={() => setShowImport(false)}
          onDone={() => {
            setShowImport(false);
            mutateEmployees();
            notify("Employees imported successfully.", "success");
          }}
        />
      )}

      {}
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        {}
        <div
          className="page-header"
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 14,
          }}
        >
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 9,
                marginBottom: 6,
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  background: C.surface2,
                  border: `1px solid ${C.border}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Users size={16} color={C.primary} />
              </div>
              <h1
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: C.primaryDark,
                  margin: 0,
                  letterSpacing: "-0.03em",
                }}
              >
                Employee Management
              </h1>
            </div>
            <p style={{ fontSize: 12, color: C.outerGreen, margin: 0 }}>
              Manage employee records and their QR codes linked to attendance.
            </p>
          </div>
          <div className="header-actions" style={{ display: "flex", gap: 9 }}>
            <button
              type="button"
              onClick={() => setShowImport(true)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                padding: "9px 15px",
                borderRadius: 9,
                cursor: "pointer",
                border: `1px solid ${C.border}`,
                background: "#fff",
                color: C.primaryDark,
                fontSize: 12,
                fontWeight: 600,
                fontFamily: "inherit",
              }}
            >
              <Upload size={13} /> Import Excel
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              disabled={isLoadingDepartments}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                padding: "9px 15px",
                borderRadius: 9,
                cursor: isLoadingDepartments ? "not-allowed" : "pointer",
                border: "none",
                background: C.primary,
                color: "#fff",
                fontSize: 12,
                fontWeight: 700,
                opacity: isLoadingDepartments ? 0.6 : 1,
                transition: "opacity 0.15s",
                fontFamily: "inherit",
              }}
            >
              <UserPlus size={13} /> Add Employee
            </button>
          </div>
        </div>

        {!isLoadingEmployees && employees.length === 0 ? (
          <div
            style={{
              background: "#fff",
              borderRadius: 16,
              border: `1px solid ${C.border}`,
              overflow: "hidden",
              boxShadow: "0 1px 3px rgba(15,23,42,0.05)",
            }}
          >
            <div
              style={{
                padding: "16px 20px",
                borderBottom: `1px solid ${C.surface2}`,
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  background: C.surface2,
                  border: `1px solid ${C.border}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Users size={14} color={C.primary} />
              </div>
              <div>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: 14,
                    color: C.primaryDark,
                  }}
                >
                  No employees registered yet
                </div>
                <div
                  style={{ fontSize: 11, color: C.outerGreen, marginTop: 1 }}
                >
                  Add your first employee to start tracking attendance.
                </div>
              </div>
            </div>
            <div
              style={{
                padding: "48px 20px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 14,
                textAlign: "center",
              }}
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 16,
                  background: C.surface2,
                  border: `1px solid ${C.border}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <UserPlus size={24} color={C.outerGreen} />
              </div>
              <div>
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: C.primaryDark,
                    marginBottom: 6,
                  }}
                >
                  Add your first employee
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: C.outerGreen,
                    lineHeight: 1.6,
                    maxWidth: 340,
                  }}
                >
                  Once employees are added, you can generate QR codes, manage
                  records, and view attendance logs.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdd(true)}
                disabled={isLoadingDepartments}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  padding: "9px 18px",
                  borderRadius: 9,
                  border: "none",
                  background: C.primary,
                  color: "#fff",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: isLoadingDepartments ? "not-allowed" : "pointer",
                  opacity: isLoadingDepartments ? 0.6 : 1,
                  fontFamily: "inherit",
                }}
              >
                <UserPlus size={13} /> Add Employee
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              background: "#fff",
              borderRadius: 16,
              border: `1px solid ${C.border}`,
              overflow: "hidden",
            }}
          >
            {}
            <div
              className="filter-bar"
              style={{
                padding: "16px 20px",
                borderBottom: `1px solid ${C.surface2}`,
                display: "flex",
                alignItems: "flex-end",
                flexWrap: "wrap",
                gap: 14,
              }}
            >
              <div
                className="filter-item"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 5,
                  flex: "1 1 220px",
                  minWidth: 200,
                }}
              >
                <span style={{ ...labelBase, marginBottom: 0 }}>
                  Search{" "}
                  <span style={{ textTransform: "none", opacity: 0.7 }}>
                    ({filtered.length} of {employees.length})
                  </span>
                </span>
                <div style={{ position: "relative" }}>
                  <Search
                    size={13}
                    color={C.outerGreen}
                    style={{
                      position: "absolute",
                      left: 10,
                      top: "50%",
                      transform: "translateY(-50%)",
                      pointerEvents: "none",
                    }}
                  />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Name, ID, or email…"
                    style={{ ...inputBase, paddingLeft: 30 }}
                  />
                </div>
              </div>

              {}
              <div
                className="filter-item"
                style={{ display: "flex", flexDirection: "column", gap: 5 }}
              >
                <span style={{ ...labelBase, marginBottom: 0 }}>
                  Department
                </span>
                <Dropdown<string>
                  value={departmentFilter}
                  options={deptFilterOptions}
                  onChange={setDepartmentFilter}
                  icon={<Building2 size={13} />}
                  size="md"
                  fullWidth
                />
              </div>

              {}
              <div
                className="filter-item"
                style={{ display: "flex", flexDirection: "column", gap: 5 }}
              >
                <span style={{ ...labelBase, marginBottom: 0 }}>Station</span>
                <Dropdown<string>
                  value={stationFilter}
                  options={stationFilterOptions}
                  onChange={setStationFilter}
                  icon={<MapPin size={13} />}
                  size="md"
                  fullWidth
                />
              </div>

              <div
                className="filter-item"
                style={{ display: "flex", flexDirection: "column", gap: 5 }}
              >
                <span style={{ ...labelBase, marginBottom: 0 }}>Gender</span>
                <Dropdown<string>
                  value={genderFilter}
                  options={[
                    { value: "all", label: "All", icon: <Users size={13} /> },
                    { value: "Male", label: "Male", icon: <User size={13} /> },
                    {
                      value: "Female",
                      label: "Female",
                      icon: <User size={13} />,
                    },
                  ]}
                  onChange={setGenderFilter}
                  icon={<User size={13} />}
                  size="md"
                  fullWidth
                />
              </div>
            </div>

            {}
            <div
              style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}
            >
              <table
                style={{
                  width: "100%",
                  minWidth: 1000,
                  borderCollapse: "collapse",
                  fontSize: 12,
                }}
              >
                <thead>
                  <tr
                    style={{
                      background: C.surface,
                      borderBottom: `1px solid ${C.border}`,
                    }}
                  >
                    {[
                      "Employee",
                      "Department",
                      "Station",
                      "Gender",
                      "Contact",
                      "Added",
                      "QR Code",
                      "Actions",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "10px 12px",
                          textAlign: "left",
                          fontSize: 10,
                          fontWeight: 700,
                          letterSpacing: "0.10em",
                          textTransform: "uppercase",
                          color: C.outerGreen,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        style={{
                          textAlign: "center",
                          padding: "48px 20px",
                          color: C.outerGreen,
                          fontSize: 13,
                        }}
                      >
                        No employees match the current filters.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((emp, i) => (
                      <tr
                        key={emp.staffId}
                        className="emp-row"
                        style={{
                          borderBottom:
                            i < filtered.length - 1
                              ? `1px solid ${C.surface2}`
                              : "none",
                        }}
                      >
                        <td style={{ padding: "12px" }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                            }}
                          >
                            <Avatar
                              staffId={emp.staffId}
                              initials={emp.avatar}
                              size={36}
                            />
                            <div>
                              <div
                                style={{
                                  fontWeight: 600,
                                  color: C.primaryDark,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {emp.name}
                              </div>
                              <div
                                style={{
                                  fontSize: 10,
                                  color: C.outerGreen,
                                  opacity: 0.7,
                                  marginTop: 1,
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {emp.staffId}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: "12px" }}>
                          <span
                            title={emp.departmentName}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              padding: "3px 9px",
                              borderRadius: 6,
                              background: C.surface2,
                              color: C.primaryDark,
                              fontSize: 11,
                              fontWeight: 600,
                            }}
                          >
                            <Building2 size={10} color={C.outerGreen} />
                            {deptMap.get(emp.departmentName) ||
                              emp.departmentName}
                          </span>
                        </td>
                        <td style={{ padding: "12px" }}>
                          <span
                            title={emp.stationName}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              padding: "3px 9px",
                              borderRadius: 6,
                              background: C.surface2,
                              color: C.primaryDark,
                              fontSize: 11,
                              fontWeight: 600,
                            }}
                          >
                            <MapPin size={10} color={C.outerGreen} />
                            {stationMap.get(emp.stationName) ||
                              emp.stationName ||
                              "—"}
                          </span>
                        </td>
                        <td style={{ padding: "12px" }}>
                          {emp.gender ? (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 5,
                                padding: "3px 9px",
                                borderRadius: 6,
                                background: C.surface2,
                                color: C.primaryDark,
                                fontSize: 11,
                                fontWeight: 500,
                                textTransform: "capitalize",
                              }}
                            >
                              <User size={10} color={C.outerGreen} />
                              {emp.gender}
                            </span>
                          ) : (
                            <span style={{ color: C.outerGreen, fontSize: 11 }}>
                              —
                            </span>
                          )}
                        </td>
                        <td style={{ padding: "12px" }}>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 3,
                            }}
                          >
                            <span
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 5,
                                fontSize: 11,
                                color: C.primaryDark,
                              }}
                            >
                              <Mail size={10} color={C.outerGreen} />{" "}
                              {emp.email}
                            </span>
                            {emp.phone && (
                              <span
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 5,
                                  fontSize: 10,
                                  color: C.outerGreen,
                                }}
                              >
                                <Phone size={10} color={C.outerGreen} />{" "}
                                {emp.phone}
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: "12px" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 5,
                              fontSize: 11,
                              color: C.outerGreen,
                              whiteSpace: "nowrap",
                            }}
                          >
                            <CalendarDays size={11} color={C.outerGreen} />
                            {formatDate(emp.dateAdded)}
                          </span>
                        </td>
                        <td style={{ padding: "12px" }}>
                          <button
                            type="button"
                            onClick={() => setQrEmp(emp)}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              padding: "6px 13px",
                              borderRadius: 8,
                              cursor: "pointer",
                              border: `1.5px solid ${C.border}`,
                              background: "#fff",
                              color: C.primaryDark,
                              fontSize: 11,
                              fontWeight: 600,
                              whiteSpace: "nowrap",
                              fontFamily: "inherit",
                            }}
                          >
                            <QrCode size={13} color={C.primary} /> View QR
                          </button>
                        </td>
                        <td style={{ padding: "12px" }}>
                          <div
                            style={{
                              display: "flex",
                              gap: 6,
                              alignItems: "center",
                            }}
                          >
                            <button
                              type="button"
                              title="Edit employee"
                              className="icon-btn edit"
                              onClick={() => setEditEmp(emp)}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              title="Delete employee"
                              className="icon-btn del"
                              onClick={() => setDeleteId(emp.staffId)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {}
            <div
              style={{
                padding: "12px 20px",
                borderTop: `1px solid ${C.surface2}`,
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Shield size={12} color={C.outerGreen} />
              <span style={{ fontSize: 11, color: C.outerGreen }}>
                Each employee QR encodes a <strong>secure token only</strong> —
                no raw personal data is embedded in the QR payload.
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
