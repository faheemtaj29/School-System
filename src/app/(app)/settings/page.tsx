"use client";

import { SampleData } from "@/components/settings/SampleData";
import { TaxSettings } from "@/components/settings/TaxSettings";
import { StartFresh } from "@/components/settings/StartFresh";
import { CampusLogo } from "@/components/settings/CampusLogo";
import { DocumentSignatures } from "@/components/settings/DocumentSignatures";
import { SoftwareUpdates } from "@/components/settings/SoftwareUpdates";
import { SchoolBackups } from "@/components/settings/SchoolBackups";
import { DEFAULT_CHALLAN_TERMS } from "@/lib/challanTerms";
import { CURRENCIES, normalizeCurrency } from "@/lib/currency";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Field, Hero, Panel, StatusBadge, inputClass } from "@/components/ui";
import { DEFAULT_THEME, THEME_PRESETS, themeCss, themeVars, type Theme } from "@/lib/theme";
import { prettyDate } from "@/lib/types";
import { Download } from "lucide-react";

type Branch = { code: string; name: string; address?: string; phone?: string; email?: string; logoUpdatedAt?: string };

type AcademicSession = {
  _id: string;
  name: string;
  code: string;
  status: "draft" | "active" | "closed";
  startDate?: string;
  endDate?: string;
  notes?: string;
  classCount?: number;
  activatedAt?: string;
  closedAt?: string;
};

type Settings = {
  schoolName: string;
  registrationNo?: string;
  academicYear: string;
  feeDueDay: number;
  address?: string;
  phone?: string;
  email?: string;
  currency: string;
  smsFeeReminders: boolean;
  whatsappAttendance: boolean;
  emailResults: boolean;
  taxEnabled: boolean;
  taxName: string;
  taxRate: number;
  taxInclusive: boolean;
  defaultBranchCode: string;
  branches: Branch[];
  theme: Theme;
  institutionCode?: string;
  institutionType?: "school" | "college" | "university" | "academy";
  passPercent?: number;
  supplyMaxSubjects?: number;
  attendanceAlertPercent?: number;
  holdSlipsAttendance?: boolean;
  holdSlipsDues?: boolean;
  studentIdMode?: "auto" | "manual";
  employeeIdMode?: "auto" | "manual";
  lateFeePercent?: number;
  lateFeeGraceDays?: number;
  maxCreditsPerSemester?: number;
  creditHourFee?: number;
  autoLateFees?: boolean;
  lateFeeRepeat?: "once" | "monthly";
  lateFeeMaxPercent?: number;
  challanValidityDays?: number;
  challanBanks?: string;
  challanNotes?: string;
  whtRate?: number;
  admissionPrefix?: string;
  receiptPrefix?: string;
  udiseCode?: string;
  logoUrl?: string | null;
  motto?: string;
  website?: string;
  city?: string;
  province?: string;
  country?: string;
  principalName?: string;
  boardName?: string;
  fax?: string;
};

type PlatformOverview = {
  institution?: { code: string; name: string; type: string; modules?: string[] };
  stats?: { fields: number; workflows: number; pending: number; audits: number };
  roadmap?: { key: string; label: string; status: string }[];
};

type CustomFieldRow = {
  _id: string;
  entity: string;
  key: string;
  label: string;
  fieldType: string;
  options?: string[];
};

type WorkflowRow = {
  _id: string;
  code: string;
  name: string;
  category: string;
  steps: { key: string; label: string; role: string }[];
};

type AuditRow = {
  _id: string;
  action: string;
  entity?: string;
  summary?: string;
  createdAt?: string;
  actorName?: string;
};

function suggestNextYear(current: string) {
  const match = current.match(/(\d{4})\D+(\d{2,4})/);
  if (match) {
    const start = Number(match[1]) + 1;
    const endRaw = match[2];
    const end =
      endRaw.length === 2
        ? String((Number(endRaw) + 1) % 100).padStart(2, "0")
        : String(Number(endRaw) + 1);
    return `${start}–${end}`;
  }
  const y = new Date().getFullYear() + 1;
  return `${y}–${String(y + 1).slice(-2)}`;
}

const empty: Settings = {
  schoolName: "",
  academicYear: "2026–27",
  feeDueDay: 25,
  currency: "PKR",
  smsFeeReminders: true,
  whatsappAttendance: true,
  emailResults: false,
  taxEnabled: false,
  taxName: "GST",
  taxRate: 0,
  taxInclusive: true,
  defaultBranchCode: "MAIN",
  branches: [{ code: "MAIN", name: "Main Campus" }],
  theme: DEFAULT_THEME,
  institutionCode: "MAIN",
  institutionType: "school",
  passPercent: 40,
  attendanceAlertPercent: 75,
  holdSlipsAttendance: false,
  holdSlipsDues: false,
  studentIdMode: "auto",
  employeeIdMode: "auto",
  lateFeePercent: 5,
  lateFeeGraceDays: 7,
  maxCreditsPerSemester: 21,
  creditHourFee: 0,
  autoLateFees: false,
  lateFeeRepeat: "once",
  lateFeeMaxPercent: 0,
  challanValidityDays: 5,
  challanBanks: "",
  challanNotes: "",
  whtRate: 0,
  admissionPrefix: "STD",
  receiptPrefix: "RCP",
  country: "Pakistan",
};

const hintStyle = { fontSize: 11, color: "var(--text-dim)", marginTop: 4 } as const;

/** Read a picked file as a data URL for upload. */
function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <div className="color-row">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} />
        <input
          className={inputClass}
          value={value.toUpperCase()}
          onChange={(e) => {
            const next = e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`;
            if (/^#[0-9a-fA-F]{0,6}$/.test(next)) onChange(next);
          }}
        />
      </div>
    </Field>
  );
}

export default function SettingsPage() {
  const [form, setForm] = useState<Settings>(empty);
  const [sessions, setSessions] = useState<AcademicSession[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<
    "profile" | "sessions" | "appearance" | "finance" | "branches" | "notify" | "platform" | "backups" | "updates"
  >("profile");
  const [canSeeServerTabs, setCanSeeServerTabs] = useState(false);
  const [newBranch, setNewBranch] = useState({ code: "", name: "", address: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [lanAddresses, setLanAddresses] = useState<string[] | null>(null);
  const [platform, setPlatform] = useState<PlatformOverview | null>(null);
  const [fields, setFields] = useState<CustomFieldRow[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowRow[]>([]);
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [sessionForm, setSessionForm] = useState({
    name: "",
    startDate: "",
    endDate: "",
    notes: "",
    activate: true,
    copyClassesFrom: "",
  });

  const loadPlatform = useCallback(async () => {
    const [ov, fl, wf, au] = await Promise.all([
      fetch("/api/platform").then((r) => r.json()),
      fetch("/api/platform?view=fields").then((r) => r.json()),
      fetch("/api/platform?view=workflows").then((r) => r.json()),
      fetch("/api/platform?view=audit").then((r) => r.json()),
    ]);
    setPlatform(ov);
    setFields(fl.fields || []);
    setWorkflows(wf.workflows || []);
    setAudits(au.events || []);
  }, []);

  const load = useCallback(async () => {
    const d = await fetch("/api/settings").then((r) => r.json());
    if (d.settings) {
      setForm({
        ...empty,
        ...d.settings,
        branches: d.settings.branches?.length ? d.settings.branches : empty.branches,
        theme: { ...DEFAULT_THEME, ...(d.settings.theme || {}) },
      });
    }
    const list: AcademicSession[] = d.sessions || [];
    setSessions(list);
    const active = list.find((s) => s.status === "active");
    setSessionForm((f) => ({
      ...f,
      name: f.name || suggestNextYear(active?.name || d.settings?.academicYear || empty.academicYear),
      copyClassesFrom: f.copyClassesFrom || active?._id || "",
    }));
  }, []);

  useEffect(() => {
    load();
    fetch("/api/settings/network")
      .then((r) => (r.ok ? r.json() : { addresses: [] }))
      .then((d) => setLanAddresses(d.addresses || []))
      .catch(() => setLanAddresses([]));
    fetch("/api/auth/me")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => setCanSeeServerTabs(data?.user?.role === "admin"))
      .catch(() => undefined);
  }, [load]);

  async function uploadLogo(file: File | undefined) {
    if (!file) return;
    setMsg("");
    setErr("");
    if (file.size > 2 * 1024 * 1024) {
      setErr("Logo must be 2 MB or smaller.");
      return;
    }
    setLogoBusy(true);
    try {
      const res = await fetch("/api/settings/logo", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl: await readAsDataUrl(file) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Logo upload failed");
        return;
      }
      setForm((f) => ({ ...f, logoUrl: data.logoUrl }));
      setMsg("Logo updated — it now appears in the sidebar, receipts and reports.");
    } finally {
      setLogoBusy(false);
    }
  }

  async function removeLogo() {
    if (!confirm("Remove the school logo?")) return;
    const res = await fetch("/api/settings/logo", { method: "DELETE" });
    if (res.ok) setForm((f) => ({ ...f, logoUrl: null }));
  }

  useEffect(() => {
    if (tab === "platform") loadPlatform();
  }, [tab, loadPlatform]);
  // Live preview: inline variables win over the server-rendered theme style tag.
  useEffect(() => {
    const root = document.documentElement;
    const vars = themeVars(form.theme);
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
    return () => {
      for (const name of Object.keys(vars)) root.style.removeProperty(name);
    };
  }, [form.theme]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (tab === "sessions") return;
    setMsg("");
    setErr("");
    // The logo is uploaded separately; don't send its URL back as a setting.
    const { logoUrl: _logoUrl, ...settings } = form;
    void _logoUrl;
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Save failed");
      return;
    }
    setForm({
      ...empty,
      ...data.settings,
      theme: { ...DEFAULT_THEME, ...(data.settings.theme || {}) },
    });
    const themeStyle = document.getElementById("school-theme");
    if (themeStyle) themeStyle.textContent = themeCss(data.settings.theme);
    setMsg("Settings saved — theme, tax, branches and profile apply across the system.");
  }

  function setTheme(patch: Partial<Theme>) {
    setForm((current) => ({ ...current, theme: { ...current.theme, ...patch } }));
  }

  async function createSession() {
    setBusy(true);
    setMsg("");
    setErr("");
    const res = await fetch("/api/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: sessionForm.name,
        startDate: sessionForm.startDate || null,
        endDate: sessionForm.endDate || null,
        notes: sessionForm.notes || undefined,
        activate: sessionForm.activate,
        copyClassesFrom: sessionForm.copyClassesFrom || null,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setErr(data.error || "Could not create session");
      return;
    }
    const copied = data.classesCopied ? ` · ${data.classesCopied} classes copied` : "";
    setMsg(
      sessionForm.activate
        ? `Session ${data.session?.name || sessionForm.name} is now active${copied}.`
        : `Draft session created${copied}.`
    );
    setSessionForm((f) => ({ ...f, name: "", notes: "", startDate: "", endDate: "" }));
    await load();
  }

  async function sessionAction(
    id: string,
    action: "activate" | "close" | "reopen",
    copyFrom?: string
  ) {
    setBusy(true);
    setMsg("");
    setErr("");
    const res = await fetch(`/api/sessions/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        copyClassesFrom: action === "activate" ? copyFrom || null : null,
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setErr(data.error || "Action failed");
      return;
    }
    const copied = data.classesCopied ? ` · ${data.classesCopied} classes copied` : "";
    setMsg(
      action === "activate"
        ? `Session activated${copied}. Previous active year was closed.`
        : action === "close"
          ? "Session archived as closed."
          : "Session reopened as draft."
    );
    await load();
  }

  async function removeSession(id: string) {
    if (!confirm("Delete this session?")) return;
    setBusy(true);
    setErr("");
    const res = await fetch(`/api/sessions/${id}`, { method: "DELETE" });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setErr(data.error || "Could not delete");
      return;
    }
    setMsg("Session deleted.");
    await load();
  }

  async function seedPlatform() {
    setBusy(true);
    setMsg("");
    setErr("");
    const res = await fetch("/api/platform", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "seed" }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setErr(data.error || "Could not seed platform defaults");
      return;
    }
    setMsg(
      `Platform seeded — ${data.workflows || 0} workflows, ${data.fields || 0} custom fields.`
    );
    await loadPlatform();
  }

  function addBranch() {
    if (!newBranch.code.trim() || !newBranch.name.trim()) return;
    const code = newBranch.code.toUpperCase().trim();
    if (form.branches.some((b) => b.code === code)) {
      setErr("Branch code already exists");
      return;
    }
    setForm({
      ...form,
      branches: [...form.branches, { ...newBranch, code }],
      defaultBranchCode: form.defaultBranchCode || code,
    });
    setNewBranch({ code: "", name: "", address: "", phone: "" });
    setErr("");
  }

  function removeBranch(code: string) {
    if (form.branches.length <= 1) {
      setErr("Keep at least one branch");
      return;
    }
    const branches = form.branches.filter((b) => b.code !== code);
    setForm({
      ...form,
      branches,
      defaultBranchCode:
        form.defaultBranchCode === code ? branches[0].code : form.defaultBranchCode,
    });
  }

  const active = sessions.find((s) => s.status === "active");
  const showSettingsForm = tab !== "backups" && tab !== "updates";

  return (
    <>
      <Hero
        title="Settings"
        subtitle={
          active
            ? `Active session ${active.name} · school profile, tax & branches`
            : "School profile, sessions, tax, branches & integrations"
        }
        actionLabel="Backup & Download"
        actionIcon={<Download size={16} />}
        onAction={() => {
          // The server sends it as an attachment, so this downloads without leaving the page.
          const link = document.createElement("a");
          link.href = "/api/settings/backup";
          link.click();
        }}
      />
      <Panel>
        <div className="tabs">
          {(
            [
              ["profile", "School Profile"],
              ["sessions", "Year / Sessions"],
              ["appearance", "Appearance"],
              ["finance", "Tax & Finance"],
              ["branches", "Branches"],
              ["notify", "Notifications"],
              ["platform", "Platform"],
              ["backups", "Backups"],
              ["updates", "Software Updates"],
            ] as const
          ).filter(([key]) => canSeeServerTabs || (key !== "backups" && key !== "updates")).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`tab${tab === key ? " active" : ""}`}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
        {showSettingsForm && err ? <div className="alert err">{err}</div> : null}
        {showSettingsForm && msg ? <div className="alert ok">{msg}</div> : null}
        {showSettingsForm ? <form onSubmit={save}>
          {tab === "profile" ? (
            <>
              <div className="logo-uploader">
                <div className="logo-preview">
                  {form.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={form.logoUrl} alt="School logo" />
                  ) : (
                    <span>{form.schoolName.slice(0, 1).toUpperCase() || "S"}</span>
                  )}
                </div>
                <div>
                  <div className="form-actions" style={{ marginTop: 0 }}>
                    <label className="btn-ghost" style={{ cursor: logoBusy ? "wait" : "pointer" }}>
                      {logoBusy ? "Uploading…" : form.logoUrl ? "Change logo" : "Upload logo"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/svg+xml,image/webp"
                        hidden
                        disabled={logoBusy}
                        onChange={(e) => {
                          uploadLogo(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {form.logoUrl ? (
                      <button type="button" className="btn-ghost" onClick={removeLogo}>
                        Remove
                      </button>
                    ) : null}
                  </div>
                  <div style={hintStyle}>
                    PNG, JPG, SVG or WebP — max 2 MB. Appears in the sidebar, on fee receipts and
                    printed reports.
                  </div>
                </div>
              </div>

              <div className="form-section-title">Identity</div>
              <div className="form-grid">
                <Field label="School / Institution Name" required>
                  <input className={inputClass} value={form.schoolName} onChange={(e) => setForm({ ...form, schoolName: e.target.value })} required />
                </Field>
                <Field label="Motto / Tagline">
                  <input className={inputClass} value={form.motto || ""} onChange={(e) => setForm({ ...form, motto: e.target.value })} placeholder="e.g. Shaping Futures" />
                </Field>
                <Field label="Institution Type">
                  <select className={inputClass} value={form.institutionType || "school"} onChange={(e) => setForm({ ...form, institutionType: e.target.value as Settings["institutionType"] })}>
                    <option value="school">School</option>
                    <option value="college">College</option>
                    <option value="university">University</option>
                    <option value="academy">Academy / Institute</option>
                  </select>
                </Field>
                <Field label="Registration / EMIS No.">
                  <input className={inputClass} value={form.registrationNo || ""} onChange={(e) => setForm({ ...form, registrationNo: e.target.value })} placeholder="e.g. PEMIS-12345" />
                </Field>
                <Field label="Board / Affiliation">
                  <input className={inputClass} value={form.boardName || ""} onChange={(e) => setForm({ ...form, boardName: e.target.value })} placeholder="e.g. BISE Lahore" />
                </Field>
                <Field label="Principal / Head Name">
                  <input className={inputClass} value={form.principalName || ""} onChange={(e) => setForm({ ...form, principalName: e.target.value })} placeholder="e.g. Dr. Abdul Rahman" />
                </Field>
              </div>

              <div className="form-section-title" style={{ marginTop: 20 }}>Contact & Location</div>
              <p className="field-hint">Phone, email and address entered here also appear on the public website header, footer and Contact page.</p>
              <div className="form-grid">
                <Field label="Phone">
                  <input className={inputClass} value={form.phone || ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="e.g. 042-35760001" />
                </Field>
                <Field label="Fax">
                  <input className={inputClass} value={form.fax || ""} onChange={(e) => setForm({ ...form, fax: e.target.value })} placeholder="e.g. 042-35760002" />
                </Field>
                <Field label="Email">
                  <input type="email" className={inputClass} value={form.email || ""} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="school@example.com" />
                </Field>
                <Field label="Website">
                  <input className={inputClass} value={form.website || ""} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://school.edu.pk" />
                </Field>
                <Field label="Address">
                  <input className={inputClass} value={form.address || ""} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street / Area" />
                </Field>
                <Field label="City">
                  <input className={inputClass} value={form.city || ""} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="e.g. Lahore" />
                </Field>
                <Field label="Province">
                  <select className={inputClass} value={form.province || ""} onChange={(e) => setForm({ ...form, province: e.target.value })}>
                    <option value="">Select province</option>
                    <option value="Punjab">Punjab</option>
                    <option value="Sindh">Sindh</option>
                    <option value="KPK">Khyber Pakhtunkhwa (KPK)</option>
                    <option value="Balochistan">Balochistan</option>
                    <option value="AJK">Azad Jammu & Kashmir</option>
                    <option value="Gilgit-Baltistan">Gilgit-Baltistan</option>
                    <option value="ICT">Islamabad Capital Territory</option>
                  </select>
                </Field>
                <Field label="Country">
                  <input className={inputClass} value={form.country || "Pakistan"} onChange={(e) => setForm({ ...form, country: e.target.value })} />
                </Field>
              </div>
              <DocumentSignatures />

              <div className="form-section-title" style={{ marginTop: 20 }}>Academic Settings</div>
              <div className="form-grid">
                <Field label="Active Academic Year">
                  <input className={inputClass} value={form.academicYear} readOnly />
                  <div style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 4 }}>
                    Managed under Year / Sessions tab.
                  </div>
                </Field>
                <Field label="Fee Due Day (of month)">
                  <input type="number" min="1" max="28" className={inputClass} value={form.feeDueDay} onChange={(e) => setForm({ ...form, feeDueDay: Number(e.target.value) })} />
                </Field>
                <Field label="Currency (used on challans, receipts, vouchers and reports)">
                  <select className={inputClass} value={normalizeCurrency(form.currency)} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>{c.label}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Pass Percentage">
                  <input type="number" min="1" max="100" className={inputClass} value={form.passPercent ?? 40} onChange={(e) => setForm({ ...form, passPercent: Number(e.target.value) })} />
                </Field>
                <Field label="Supply allowed up to (failed subjects)">
                  <input type="number" min="0" max="10" className={inputClass} value={form.supplyMaxSubjects ?? 2} onChange={(e) => setForm({ ...form, supplyMaxSubjects: Number(e.target.value) })} />
                </Field>
                <Field label="Student ID Mode">
                  <select className={inputClass} value={form.studentIdMode || "auto"} onChange={(e) => setForm({ ...form, studentIdMode: e.target.value as "auto" | "manual" })}>
                    <option value="auto">Auto-generate</option>
                    <option value="manual">Manual entry</option>
                  </select>
                </Field>
                <Field label="Employee ID Mode">
                  <select className={inputClass} value={form.employeeIdMode || "auto"} onChange={(e) => setForm({ ...form, employeeIdMode: e.target.value as "auto" | "manual" })}>
                    <option value="auto">Auto-generate</option>
                    <option value="manual">Manual entry</option>
                  </select>
                </Field>
                <Field label="Admission Number Prefix">
                  <input
                    className={inputClass}
                    value={form.admissionPrefix || ""}
                    maxLength={8}
                    onChange={(e) => setForm({ ...form, admissionPrefix: e.target.value.toUpperCase() })}
                    placeholder="STD"
                  />
                  <div style={hintStyle}>
                    New students get {(form.admissionPrefix || "STD").toUpperCase()}-{form.defaultBranchCode}-{new Date().getFullYear()}-00001
                  </div>
                </Field>
                <Field label="Receipt Number Prefix">
                  <input
                    className={inputClass}
                    value={form.receiptPrefix || ""}
                    maxLength={8}
                    onChange={(e) => setForm({ ...form, receiptPrefix: e.target.value.toUpperCase() })}
                    placeholder="RCP"
                  />
                  <div style={hintStyle}>
                    Fee receipts get {(form.receiptPrefix || "RCP").toUpperCase()}-{form.defaultBranchCode}-{new Date().getFullYear()}-00001
                  </div>
                </Field>
                <Field label="UDISE Code">
                  <input
                    className={`${inputClass} mono`}
                    value={form.udiseCode || ""}
                    inputMode="numeric"
                    maxLength={11}
                    onChange={(e) => setForm({ ...form, udiseCode: e.target.value.replace(/\D/g, "") })}
                    placeholder="e.g. 09150601601"
                  />
                  <div style={hintStyle}>11-digit Unified District Information System for Education code. Leave blank if not applicable.</div>
                </Field>
              </div>

              <div className="lan-box">
                <div className="form-section-title" style={{ marginTop: 0 }}>Network sharing (LAN)</div>
                <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "var(--text-dim)" }}>
                  Other computers on the school WiFi/network can use this software from their own
                  browser (Chrome / Edge) — nothing to install on them. Give them this address:
                </p>
                {lanAddresses === null ? (
                  <div style={hintStyle}>Detecting network address…</div>
                ) : lanAddresses.length ? (
                  lanAddresses.map((addr) => (
                    <div key={addr} className="lan-address">
                      <code>{addr}</code>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => navigator.clipboard?.writeText(addr)}
                      >
                        Copy
                      </button>
                    </div>
                  ))
                ) : (
                  <div style={hintStyle}>
                    This computer isn&apos;t connected to a local network right now.
                  </div>
                )}
                <div style={hintStyle}>
                  If another computer can&apos;t open it, allow the app through Windows Firewall
                  (Private networks) on this computer.
                </div>
              </div>
            </>
          ) : null}

          {tab === "sessions" ? (
            <>
              <div className="form-section-title">Open a new session</div>
              <p style={{ margin: "0 0 14px", fontSize: 12.5, color: "var(--text-dim)" }}>
                Create the next academic year as a draft, or activate it immediately. Activating
                closes the current year and can copy all class sections (without students) into the
                new session.
              </p>
              <div className="form-grid">
                <Field label="Session name" required>
                  <input
                    className={inputClass}
                    value={sessionForm.name}
                    onChange={(e) => setSessionForm({ ...sessionForm, name: e.target.value })}
                    placeholder="e.g. 2027–28"
                  />
                </Field>
                <Field label="Start date">
                  <input
                    type="date"
                    className={inputClass}
                    value={sessionForm.startDate}
                    onChange={(e) => setSessionForm({ ...sessionForm, startDate: e.target.value })}
                  />
                </Field>
                <Field label="End date">
                  <input
                    type="date"
                    className={inputClass}
                    value={sessionForm.endDate}
                    onChange={(e) => setSessionForm({ ...sessionForm, endDate: e.target.value })}
                  />
                </Field>
                <Field label="Copy classes from">
                  <select
                    className={inputClass}
                    value={sessionForm.copyClassesFrom}
                    onChange={(e) =>
                      setSessionForm({ ...sessionForm, copyClassesFrom: e.target.value })
                    }
                  >
                    <option value="">Do not copy</option>
                    {sessions.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name} ({s.classCount ?? 0} classes)
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Notes">
                  <input
                    className={inputClass}
                    value={sessionForm.notes}
                    onChange={(e) => setSessionForm({ ...sessionForm, notes: e.target.value })}
                    placeholder="Optional"
                  />
                </Field>
                <Field label="On create">
                  <select
                    className={inputClass}
                    value={sessionForm.activate ? "activate" : "draft"}
                    onChange={(e) =>
                      setSessionForm({ ...sessionForm, activate: e.target.value === "activate" })
                    }
                  >
                    <option value="activate">Activate immediately (closes current)</option>
                    <option value="draft">Save as draft</option>
                  </select>
                </Field>
              </div>
              <button
                type="button"
                className="btn-primary"
                style={{ marginTop: 14 }}
                disabled={busy || !sessionForm.name.trim()}
                onClick={createSession}
              >
                {busy
                  ? "Working…"
                  : sessionForm.activate
                    ? "Create & Activate Session"
                    : "Create Draft Session"}
              </button>

              <div className="form-section-title" style={{ marginTop: 28 }}>
                All sessions
              </div>
              {!sessions.length ? (
                <div className="empty">
                  No sessions yet — one will be created from your school profile.
                </div>
              ) : (
                <div className="session-list">
                  {sessions.map((s) => (
                    <div
                      className={`session-row${s.status === "active" ? " active" : ""}`}
                      key={s._id}
                    >
                      <div>
                        <div className="dname">
                          {s.name}{" "}
                          <span
                            style={{
                              fontFamily: "var(--font-mono)",
                              fontSize: 10,
                              color: "var(--text-dim)",
                            }}
                          >
                            {s.code}
                          </span>
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--text-dim)", marginTop: 3 }}>
                          {s.classCount ?? 0} classes
                          {s.startDate ? ` · ${prettyDate(s.startDate)}` : ""}
                          {s.endDate ? ` – ${prettyDate(s.endDate)}` : ""}
                          {s.status === "active" && s.activatedAt
                            ? ` · activated ${prettyDate(s.activatedAt)}`
                            : ""}
                          {s.status === "closed" && s.closedAt
                            ? ` · closed ${prettyDate(s.closedAt)}`
                            : ""}
                        </div>
                      </div>
                      <div className="session-actions">
                        <StatusBadge status={s.status} />
                        {s.status === "draft" ? (
                          <>
                            <button
                              type="button"
                              className="link-btn"
                              disabled={busy}
                              onClick={() => sessionAction(s._id, "activate", active?._id)}
                            >
                              Activate
                            </button>
                            <button
                              type="button"
                              className="link-btn"
                              disabled={busy}
                              onClick={() => sessionAction(s._id, "close")}
                            >
                              Archive
                            </button>
                            <button
                              type="button"
                              className="link-btn danger"
                              disabled={busy}
                              onClick={() => removeSession(s._id)}
                            >
                              Delete
                            </button>
                          </>
                        ) : null}
                        {s.status === "closed" ? (
                          <button
                            type="button"
                            className="link-btn"
                            disabled={busy}
                            onClick={() => sessionAction(s._id, "reopen")}
                          >
                            Reopen draft
                          </button>
                        ) : null}
                        {s.status === "active" ? (
                          <span style={{ fontSize: 11, color: "var(--text-dim)" }}>
                            Current year
                          </span>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : null}

          {tab === "appearance" ? (
            <>
              <div className="form-section-title">Colour Themes</div>
              <div className="theme-presets">
                {THEME_PRESETS.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    className={`theme-card${form.theme.preset === preset.key ? " active" : ""}`}
                    onClick={() =>
                      setTheme({
                        preset: preset.key,
                        primary: preset.primary,
                        accent: preset.accent,
                        sidebar: preset.sidebar,
                        surface: preset.surface,
                        solid: true,
                      })
                    }
                  >
                    <span className="theme-swatches">
                      <i style={{ background: preset.sidebar }} />
                      <i style={{ background: preset.primary }} />
                      <i style={{ background: preset.accent }} />
                      <i style={{ background: preset.surface }} />
                    </span>
                    <strong>{preset.name}</strong>
                    <small>{preset.primary.toUpperCase()}</small>
                  </button>
                ))}
              </div>

              <div className="form-section-title" style={{ marginTop: 22 }}>
                Custom Colours
              </div>
              <div className="form-grid">
                <ColorField
                  label="Primary (module headers and buttons)"
                  value={form.theme.primary}
                  onChange={(primary) => setTheme({ primary, preset: "custom" })}
                />
                <ColorField
                  label="Accent (navigation and highlights)"
                  value={form.theme.accent}
                  onChange={(accent) => setTheme({ accent, preset: "custom" })}
                />
                <ColorField
                  label="Sidebar"
                  value={form.theme.sidebar}
                  onChange={(sidebar) => setTheme({ sidebar, preset: "custom" })}
                />
                <ColorField
                  label="Page background"
                  value={form.theme.surface}
                  onChange={(surface) => setTheme({ surface, preset: "custom" })}
                />
                <Field label="Fill style">
                  <select
                    className={inputClass}
                    value={form.theme.solid ? "solid" : "gradient"}
                    onChange={(e) => setTheme({ solid: e.target.value === "solid" })}
                  >
                    <option value="solid">Solid colour (flat)</option>
                    <option value="gradient">Gradient shading</option>
                  </select>
                </Field>
                <Field label="Application layout">
                  <select className={inputClass} value={form.theme.layout || "comfortable"} onChange={(e) => setTheme({ layout: e.target.value as Theme["layout"] })}>
                    <option value="comfortable">Comfortable — balanced spacing</option>
                    <option value="compact">Compact — more content on screen</option>
                    <option value="wide">Wide — use larger displays</option>
                  </select>
                </Field>
                <Field label={`Corner radius — ${form.theme.radius}px`}>
                  <input
                    type="range"
                    min={0}
                    max={28}
                    value={form.theme.radius}
                    onChange={(e) => setTheme({ radius: Number(e.target.value) })}
                    style={{ width: "100%" }}
                  />
                </Field>
              </div>

              <div className="form-section-title" style={{ marginTop: 22 }}>
                Live Preview
              </div>
              <div className="theme-preview">
                <div className="theme-preview-side">
                  <span className="theme-preview-badge">S</span>
                  <b>{form.schoolName}</b>
                  <em>Dashboard</em>
                  <em className="on">Students</em>
                  <em>Accounting</em>
                </div>
                <div className="theme-preview-body">
                  <div className="theme-preview-hero">
                    <div>
                      <strong>Attendance</strong>
                      <span>12 Nov 2026</span>
                    </div>
                    <span className="theme-preview-button">Mark All Present</span>
                  </div>
                  <div className="theme-preview-actions">
                    <span className="btn-dark">Primary button</span>
                    <span className="badge present">Active</span>
                    <span className="badge leave">Pending</span>
                  </div>
                </div>
              </div>
              <p style={{ fontSize: 12.5, color: "var(--text-dim)", marginTop: 12 }}>
                Changes preview instantly. Save to apply them for every user on the dashboard,
                login screen and public website.
              </p>
            </>
          ) : null}

          {tab === "finance" ? (
            <div className="form-grid">
              {/* Taxes (GST, withholding, advance tax on fee…) are set in the Taxes panel below. */}
              <Field label="Late fee %">
                <input
                  type="number"
                  className={inputClass}
                  value={form.lateFeePercent ?? 5}
                  onChange={(e) => setForm({ ...form, lateFeePercent: Number(e.target.value) })}
                />
              </Field>
              <Field label="Late fee grace days">
                <input
                  type="number"
                  className={inputClass}
                  value={form.lateFeeGraceDays ?? 7}
                  onChange={(e) => setForm({ ...form, lateFeeGraceDays: Number(e.target.value) })}
                />
              </Field>
              <Field label="Charge late fee automatically (daily)">
                <select
                  className={inputClass}
                  value={form.autoLateFees ? "yes" : "no"}
                  onChange={(e) => setForm({ ...form, autoLateFees: e.target.value === "yes" })}
                >
                  <option value="no">No — only when I press Apply Late Fees</option>
                  <option value="yes">Yes — add it to overdue vouchers by itself</option>
                </select>
              </Field>
              <Field label="Late fee repeats">
                <select
                  className={inputClass}
                  value={form.lateFeeRepeat ?? "once"}
                  onChange={(e) => setForm({ ...form, lateFeeRepeat: e.target.value as "once" | "monthly" })}
                >
                  <option value="once">Once per voucher</option>
                  <option value="monthly">Again for every further 30 days overdue</option>
                </select>
              </Field>
              <Field label="Maximum total late fee (% of voucher, 0 = no limit)">
                <input
                  type="number"
                  className={inputClass}
                  value={form.lateFeeMaxPercent ?? 0}
                  onChange={(e) => setForm({ ...form, lateFeeMaxPercent: Number(e.target.value) })}
                />
              </Field>
              <Field label="Tuition per credit hour (college / university; 0 = off)">
                <input
                  type="number"
                  className={inputClass}
                  value={form.creditHourFee ?? 0}
                  onChange={(e) => setForm({ ...form, creditHourFee: Number(e.target.value) })}
                />
              </Field>
              <Field label="Max credit hours per semester">
                <input
                  type="number"
                  className={inputClass}
                  value={form.maxCreditsPerSemester ?? 21}
                  onChange={(e) => setForm({ ...form, maxCreditsPerSemester: Number(e.target.value) })}
                />
              </Field>
              <Field label="Challan valid for (days after due date)">
                <input
                  type="number"
                  className={inputClass}
                  value={form.challanValidityDays ?? 5}
                  onChange={(e) => setForm({ ...form, challanValidityDays: Number(e.target.value) })}
                />
              </Field>
              <div className="form-grid one" style={{ gridColumn: "1 / -1" }}>
                <Field label="Fee challan — banks where fee can be deposited (one per line)">
                  <textarea
                    className={inputClass}
                    rows={3}
                    value={form.challanBanks ?? ""}
                    onChange={(e) => setForm({ ...form, challanBanks: e.target.value })}
                    placeholder={"Meezan Bank — A/C 0123-4567890\nHabib Bank — A/C 9876-5432100"}
                  />
                </Field>
                <Field label="Fee challan — terms & conditions (one per line; the due date, late fee and validity lines are added automatically)">
                  <textarea
                    className={inputClass}
                    rows={6}
                    value={form.challanNotes || DEFAULT_CHALLAN_TERMS}
                    onChange={(e) => setForm({ ...form, challanNotes: e.target.value })}
                  />
                  <button
                    type="button"
                    className="link-btn"
                    style={{ justifySelf: "start", marginTop: 6 }}
                    onClick={() => setForm({ ...form, challanNotes: DEFAULT_CHALLAN_TERMS })}
                  >
                    Reset to standard terms
                  </button>
                </Field>
              </div>
              <div className="form-grid one" style={{ gridColumn: "1 / -1" }}>
                <p style={{ fontSize: 12.5, color: "var(--text-dim)", margin: 0 }}>
                  GST, withholding and advance tax on fee are set in the Taxes panel below; salary income tax uses
                  the slabs in HR → Salary Tax. All modules share one ledger.
                </p>
              </div>
            </div>
          ) : null}

          {tab === "branches" ? (
            <>
              <Field label="Default branch">
                <select
                  className={inputClass}
                  value={form.defaultBranchCode}
                  onChange={(e) => setForm({ ...form, defaultBranchCode: e.target.value })}
                >
                  {form.branches.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </select>
              </Field>
              <p className="coa-hint" style={{ marginTop: 14 }}>
                Each campus prints its own name, address, phone, email and logo on challans, receipts, result cards,
                date sheets, vouchers and reports. Leave a field blank to use the school&apos;s.
              </p>
              <div className="campus-list">
                {form.branches.map((b, i) => {
                  const setB = (patch: Partial<Branch>) =>
                    setForm({ ...form, branches: form.branches.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                  return (
                    <div className="campus-row" key={b.code}>
                      <CampusLogo code={b.code} logoUpdatedAt={b.logoUpdatedAt} />
                      <div className="campus-fields">
                        <label><span>Name ({b.code})</span><input className={inputClass} value={b.name} onChange={(e) => setB({ name: e.target.value })} /></label>
                        <label><span>Address</span><input className={inputClass} value={b.address || ""} placeholder={form.address || "School address"} onChange={(e) => setB({ address: e.target.value })} /></label>
                        <label><span>Phone</span><input className={inputClass} value={b.phone || ""} placeholder={form.phone || "School phone"} onChange={(e) => setB({ phone: e.target.value })} /></label>
                        <label><span>Email</span><input className={inputClass} value={b.email || ""} placeholder={form.email || "School email"} onChange={(e) => setB({ email: e.target.value })} /></label>
                      </div>
                      <button type="button" className="link-btn danger" onClick={() => removeBranch(b.code)}>
                        Remove
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="form-grid" style={{ marginTop: 16 }}>
                <Field label="Code">
                  <input className={inputClass} value={newBranch.code} onChange={(e) => setNewBranch({ ...newBranch, code: e.target.value })} placeholder="EAST" />
                </Field>
                <Field label="Name">
                  <input className={inputClass} value={newBranch.name} onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })} placeholder="East Campus" />
                </Field>
                <Field label="Address">
                  <input className={inputClass} value={newBranch.address} onChange={(e) => setNewBranch({ ...newBranch, address: e.target.value })} />
                </Field>
                <Field label="Phone">
                  <input className={inputClass} value={newBranch.phone} onChange={(e) => setNewBranch({ ...newBranch, phone: e.target.value })} />
                </Field>
              </div>
              <button type="button" className="btn-dark" style={{ marginTop: 12 }} onClick={addBranch}>
                Add Branch
              </button>
            </>
          ) : null}

          {tab === "notify" ? (
            <div>
              {(
                [
                  { key: "smsFeeReminders" as const, title: "Fee reminders to parents", desc: "Parent Messages → Fee reminders (unpaid, overdue or due soon)" },
                  { key: "whatsappAttendance" as const, title: "Attendance alerts to parents", desc: "After saving attendance, offer to message parents of absent students" },
                  { key: "emailResults" as const, title: "Exam result emails", desc: "Email report cards when published" },
                ] as const
              ).map((row) => (
                <div
                  className="deadline-row"
                  key={row.key}
                  style={{ cursor: "pointer" }}
                  onClick={() => setForm({ ...form, [row.key]: !form[row.key] })}
                >
                  <div>
                    <div className="dname">{row.title}</div>
                    <div style={{ fontSize: 11.5, color: "var(--text-dim)" }}>{row.desc}</div>
                  </div>
                  <div
                    style={{
                      width: 42,
                      height: 24,
                      borderRadius: 20,
                      background: form[row.key] ? "var(--jade)" : "var(--line)",
                      position: "relative",
                      transition: "0.2s",
                    }}
                  >
                    <span
                      style={{
                        position: "absolute",
                        top: 3,
                        left: form[row.key] ? 22 : 3,
                        width: 18,
                        height: 18,
                        borderRadius: "50%",
                        background: "#fff",
                        transition: "0.2s",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {tab === "platform" ? (
            <>
              <div className="form-section-title">Institution & thresholds</div>
              <p style={{ margin: "0 0 14px", fontSize: 12.5, color: "var(--text-dim)" }}>
                Extensible Education ERP foundation — custom fields, approval workflows, and audit
                trail so future modules (Library, Transport, Hostel, GPA…) plug in without rebuilding
                the core database.
              </p>
              <div className="form-grid">
                <Field label="Institution code">
                  <input
                    className={inputClass}
                    value={form.institutionCode || "MAIN"}
                    onChange={(e) =>
                      setForm({ ...form, institutionCode: e.target.value.toUpperCase() })
                    }
                  />
                </Field>
                <Field label="Institution type">
                  <select
                    className={inputClass}
                    value={form.institutionType || "school"}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        institutionType: e.target.value as Settings["institutionType"],
                      })
                    }
                  >
                    <option value="school">School</option>
                    <option value="college">College</option>
                    <option value="university">University</option>
                    <option value="academy">Academy</option>
                  </select>
                </Field>
                <Field label="Pass mark % (promotion)">
                  <input
                    type="number"
                    className={inputClass}
                    value={form.passPercent ?? 40}
                    onChange={(e) => setForm({ ...form, passPercent: Number(e.target.value) })}
                  />
                </Field>
                <Field label="Attendance alert below %">
                  <input
                    type="number"
                    className={inputClass}
                    value={form.attendanceAlertPercent ?? 75}
                    onChange={(e) =>
                      setForm({ ...form, attendanceAlertPercent: Number(e.target.value) })
                    }
                  />
                </Field>
                <Field label="Hold exam roll slips for low attendance">
                  <select
                    className={inputClass}
                    value={form.holdSlipsAttendance ? "yes" : "no"}
                    onChange={(e) => setForm({ ...form, holdSlipsAttendance: e.target.value === "yes" })}
                  >
                    <option value="no">No — print every slip</option>
                    <option value="yes">Yes — skip students below the attendance % above</option>
                  </select>
                </Field>
                <Field label="Hold exam roll slips for unpaid fees">
                  <select
                    className={inputClass}
                    value={form.holdSlipsDues ? "yes" : "no"}
                    onChange={(e) => setForm({ ...form, holdSlipsDues: e.target.value === "yes" })}
                  >
                    <option value="no">No — print every slip</option>
                    <option value="yes">Yes — skip students with dues from before the exam</option>
                  </select>
                </Field>
                <Field label="Student ID mode">
                  <select
                    className={inputClass}
                    value={form.studentIdMode || "auto"}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        studentIdMode: e.target.value as Settings["studentIdMode"],
                      })
                    }
                  >
                    <option value="auto">Auto (suggested + allocated)</option>
                    <option value="manual">Manual only</option>
                  </select>
                </Field>
                <Field label="Employee ID mode">
                  <select
                    className={inputClass}
                    value={form.employeeIdMode || "auto"}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        employeeIdMode: e.target.value as Settings["employeeIdMode"],
                      })
                    }
                  >
                    <option value="auto">Auto (suggested + allocated)</option>
                    <option value="manual">Manual only</option>
                  </select>
                </Field>
              </div>

              <div className="form-section-title" style={{ marginTop: 22 }}>
                Extensibility hub
              </div>
              {platform?.stats ? (
                <div className="kpi-row four" style={{ marginBottom: 14 }}>
                  <div className="kpi c1">
                    <div className="num">{platform.stats.fields}</div>
                    <div className="tag">Custom fields</div>
                  </div>
                  <div className="kpi c2">
                    <div className="num">{platform.stats.workflows}</div>
                    <div className="tag">Workflows</div>
                  </div>
                  <div className="kpi c3">
                    <div className="num">{platform.stats.pending}</div>
                    <div className="tag">Pending approvals</div>
                  </div>
                  <div className="kpi c4">
                    <div className="num">{platform.stats.audits}</div>
                    <div className="tag">Audit events</div>
                  </div>
                </div>
              ) : null}
              <button
                type="button"
                className="btn-dark"
                disabled={busy}
                onClick={seedPlatform}
                style={{ marginBottom: 16 }}
              >
                {busy ? "Seeding…" : "Seed default workflows & fields"}
              </button>

              <div className="form-section-title">Module roadmap</div>
              <div className="table-wrap" style={{ marginBottom: 16 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Module</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(platform?.roadmap || []).map((row) => (
                      <tr key={row.key}>
                        <td>{row.label}</td>
                        <td>
                          <StatusBadge status={row.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="form-section-title">Custom fields</div>
              <div className="table-wrap" style={{ marginBottom: 16 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Entity</th>
                      <th>Key</th>
                      <th>Label</th>
                      <th>Type</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fields.length === 0 ? (
                      <tr>
                        <td colSpan={4} style={{ color: "var(--text-dim)" }}>
                          No fields yet — seed defaults above.
                        </td>
                      </tr>
                    ) : (
                      fields.map((f) => (
                        <tr key={f._id}>
                          <td>{f.entity}</td>
                          <td>
                            <code>{f.key}</code>
                          </td>
                          <td>{f.label}</td>
                          <td>{f.fieldType}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="form-section-title">Approval workflows</div>
              <div className="table-wrap" style={{ marginBottom: 16 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Name</th>
                      <th>Steps</th>
                    </tr>
                  </thead>
                  <tbody>
                    {workflows.length === 0 ? (
                      <tr>
                        <td colSpan={3} style={{ color: "var(--text-dim)" }}>
                          No workflows — seed defaults to install Leave, Fee Waiver, Purchase,
                          Scholarship, Admission.
                        </td>
                      </tr>
                    ) : (
                      workflows.map((w) => (
                        <tr key={w._id}>
                          <td>
                            <code>{w.code}</code>
                          </td>
                          <td>{w.name}</td>
                          <td>{(w.steps || []).map((s) => s.label).join(" → ")}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="form-section-title">Recent audit</div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Action</th>
                      <th>Entity</th>
                      <th>When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {audits.length === 0 ? (
                      <tr>
                        <td colSpan={3} style={{ color: "var(--text-dim)" }}>
                          Audit trail empty — sensitive actions will appear here as modules wire in.
                        </td>
                      </tr>
                    ) : (
                      audits.slice(0, 12).map((a) => (
                        <tr key={a._id}>
                          <td>{a.action}</td>
                          <td>{a.entity || a.summary || "—"}</td>
                          <td>{a.createdAt ? prettyDate(a.createdAt) : "—"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <SampleData />
              <StartFresh />
            </>
          ) : null}

          {tab !== "sessions" ? (
            <div style={{ marginTop: 22 }}>
              <button type="submit" className="btn-dark">
                Save Settings
              </button>
            </div>
          ) : null}
        </form> : null}
      </Panel>

      {/* Outside the settings form: taxes save on their own. */}
      {tab === "finance" ? (
        <Panel title="Taxes" meta="FEES · VOUCHERS · SALES">
          <TaxSettings />
        </Panel>
      ) : null}
      {tab === "backups" ? <SchoolBackups /> : null}
      {tab === "updates" ? <SoftwareUpdates /> : null}
    </>
  );
}
