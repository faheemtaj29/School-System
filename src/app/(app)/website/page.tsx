"use client";

import { FormEvent, Fragment, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  EmptyState,
  Field,
  Hero,
  NameCell,
  Panel,
  StatusBadge,
  inputClass,
} from "@/components/ui";
import { ClassItem, prettyDate } from "@/lib/types";

type Block = { title: string; text?: string };
type Slide = { imageUrl: string; title: string; subtitle?: string; credit?: string };

type Content = {
  brandName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  aboutTitle: string;
  aboutBody: string;
  features: Block[];
  stats: Block[];
  admissionsTitle: string;
  admissionsBody: string;
  contactTitle: string;
  contactBody: string;
  facebook?: string;
  instagram?: string;
  youtube?: string;
  linkedin?: string;
  whatsapp?: string;
  layout: "classic" | "editorial";
  slides: Slide[];
  showCourses: boolean;
  published: boolean;
};

type Application = {
  _id: string;
  studentId?: string;
  photoUpdatedAt?: string;
  challan?: { number: string; amount: number; status: string; feeId?: string; lines?: { head: string; amount: number }[] };
  applicantName: string;
  gender?: string;
  dateOfBirth?: string;
  placeOfBirth?: string;
  nationality?: string;
  religion?: string;
  bloodGroup?: string;
  studentCnic?: string;
  previousSchool?: string;
  previousClass?: string;
  lastResult?: string;
  guardianName?: string;
  guardianRelation?: string;
  guardianCnic?: string;
  guardianPhone?: string;
  guardianEmail?: string;
  guardianOccupation?: string;
  motherName?: string;
  motherCnic?: string;
  motherPhone?: string;
  motherOccupation?: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  emergencyName?: string;
  emergencyPhone?: string;
  emergencyRelation?: string;
  branchCode: string;
  academicYear?: string;
  interest: string;
  classApplied?: string;
  courseId?: { code: string; title: string } | string | null;
  transportRequired?: boolean;
  medicalNotes?: string;
  howHeard?: string;
  message?: string;
  status: string;
  createdAt: string;
};

const empty: Content = {
  brandName: "",
  tagline: "",
  heroTitle: "",
  heroSubtitle: "",
  heroCtaLabel: "Apply Now",
  aboutTitle: "",
  aboutBody: "",
  features: [],
  stats: [],
  layout: "classic",
  slides: [],
  admissionsTitle: "",
  admissionsBody: "",
  contactTitle: "",
  contactBody: "",
  showCourses: true,
  published: true,
};

export default function WebsitePage() {
  const [tab, setTab] = useState<"content" | "blocks" | "leads">("content");
  const [access, setAccess] = useState<{ roleKey?: string; permissions: string[] } | null>(null);
  const [form, setForm] = useState<Content>(empty);
  const [apps, setApps] = useState<Application[]>([]);
  const [pendingApplicants, setPendingApplicants] = useState<{ email: string; phone: string; createdAt: string }[]>([]);
  const [officeCode, setOfficeCode] = useState<{ email: string; phone: string; code: string } | null>(null);
  const [stats, setStats] = useState({ new: 0, contacted: 0, enrolled: 0, rejected: 0 });
  const [statusFilter, setStatusFilter] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [convertId, setConvertId] = useState<string | null>(null);
  const [convertClass, setConvertClass] = useState("");
  const [existingAdmissionNo, setExistingAdmissionNo] = useState("");
  const restricted = Boolean(access?.roleKey);
  const canManageAdmissions = !restricted || Boolean(access?.permissions.includes("admissions.write"));

  useEffect(() => {
    fetch("/api/auth/me").then((response) => response.json()).then((body) => {
      const roleKey = body.user?.accessRoleKey as string | undefined;
      setAccess({ roleKey, permissions: body.user?.permissions || [] });
      if (roleKey || new URLSearchParams(window.location.search).get("tab") === "leads") setTab("leads");
    }).catch(() => setAccess({ permissions: [] }));
  }, []);

  const load = useCallback(async () => {
    const qs = statusFilter ? `?status=${statusFilter}` : "";
    const [site, leads, cls, pending] = await Promise.all([
      fetch("/api/site").then((r) => r.json()),
      fetch(`/api/site/admissions${qs}`).then((r) => r.json()),
      fetch("/api/classes").then((r) => r.json()),
      fetch("/api/site/applicant/office").then((r) => r.json()).catch(() => ({ applicants: [] })),
    ]);
    if (site.content) setForm({ ...empty, ...site.content });
    setApps(leads.applications || []);
    setStats(leads.stats || { new: 0, contacted: 0, enrolled: 0, rejected: 0 });
    setClasses(cls.classes || []);
    setPendingApplicants(pending.applicants || []);
  }, [statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    const res = await fetch("/api/site", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Save failed");
      return;
    }
    setForm({ ...empty, ...data.content });
    setMsg("Website updated — changes are live on the public site.");
  }

  function setBlock(key: "features" | "stats", index: number, patch: Partial<Block>) {
    const list = [...form[key]];
    list[index] = { ...list[index], ...patch };
    setForm({ ...form, [key]: list });
  }

  function addBlock(key: "features" | "stats") {
    setForm({ ...form, [key]: [...form[key], { title: "", text: "" }] });
  }

  function removeBlock(key: "features" | "stats", index: number) {
    setForm({ ...form, [key]: form[key].filter((_, i) => i !== index) });
  }

  async function setStatus(id: string, status: string) {
    setErr("");
    const response = await fetch(`/api/site/admissions/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await response.json();
    if (!response.ok) { setErr(data.error || "Could not update application"); return; }
    await load();
  }

  async function removeApp(id: string) {
    if (!confirm("Delete this application?")) return;
    const response = await fetch(`/api/site/admissions/${id}`, { method: "DELETE" });
    const data = await response.json();
    if (!response.ok) { setErr(data.error || "Could not delete application"); return; }
    await load();
  }

  async function issueOfficeCode(email: string) {
    setErr(""); setOfficeCode(null);
    const response = await fetch("/api/site/applicant/office", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
    const data = await response.json();
    if (!response.ok) { setErr(data.error || "Could not issue code"); return; }
    setOfficeCode({ email: data.email, phone: data.phone, code: data.code });
  }

  async function convertToStudent(appId: string) {
    if (!convertClass) { setErr("Please select a class first"); return; }
    const app = apps.find((a) => a._id === appId);
    if (!app) return;
    setErr("");
    const res = await fetch(`/api/site/admissions/${appId}/complete-enrollment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ classId: convertClass, existingAdmissionNo: existingAdmissionNo.trim() || undefined }),
    });
    const data = await res.json();
    if (!res.ok) { setErr(data.error || "Could not create student"); return; }
    await load();
    setConvertId(null);
    setConvertClass("");
    setExistingAdmissionNo("");
    setMsg(`Student enrolled — Admission No. ${data.admissionNo || "assigned"}${data.feeId ? " · fee challan moved to Fee Vouchers" : ""}`);
  }

  if (!access) return <Panel title="Admissions"><p>Loading workspace…</p></Panel>;

  return (
    <>
      <Hero
        title={restricted ? "Admissions Desk" : "Website & Admissions"}
        subtitle={restricted ? "Review applications and applicant verification" : "Manage every public page, courses visibility and incoming applications"}
      />

      <div className="pay-stat-row">
        <div className="pay-stat"><div className="tag">New Leads</div><div className="num" style={{ color: "var(--jade-dark)" }}>{stats.new}</div></div>
        <div className="pay-stat"><div className="tag">Contacted</div><div className="num">{stats.contacted}</div></div>
        <div className="pay-stat"><div className="tag">Enrolled</div><div className="num">{stats.enrolled}</div></div>
        <div className="pay-stat">
          <div className="tag">Public Site</div>
          <div className="num" style={{ fontSize: 16 }}>
            <Link href="/" target="_blank" className="stat-link">Open website →</Link>
          </div>
        </div>
      </div>

      <div className="tabs">
        {(
          [
            ["content", "Page Content"],
            ["blocks", "Features & Stats"],
            ["leads", "Applications"],
          ] as const
        ).filter(([key]) => !restricted || key === "leads").map(([key, label]) => (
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

      {err ? <div className="alert err">{err}</div> : null}
      {msg ? <div className="alert ok">{msg}</div> : null}

      {tab === "content" ? (
        <Panel title="Public pages">
          <form onSubmit={save}>
            <div className="form-section-label">Hero Content</div>
            <div className="form-grid">
              <Field label="School / brand name" required>
                <input className={inputClass} value={form.brandName} onChange={(e) => setForm({ ...form, brandName: e.target.value })} required />
              </Field>
              <Field label="Tagline" required>
                <input className={inputClass} value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} required />
              </Field>
              <Field label="Hero heading" required>
                <input className={inputClass} value={form.heroTitle} onChange={(e) => setForm({ ...form, heroTitle: e.target.value })} required />
              </Field>
              <Field label="Hero button label">
                <input className={inputClass} value={form.heroCtaLabel} onChange={(e) => setForm({ ...form, heroCtaLabel: e.target.value })} />
              </Field>
            </div>

            <div className="form-grid one" style={{ marginTop: 14 }}>
              <Field label="Hero paragraph" required>
                <textarea className={inputClass} rows={3} value={form.heroSubtitle} onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })} required />
              </Field>
            </div>

            <div className="form-section-label" style={{ marginTop: 20 }}>Website layout & photo slider</div>
            <div className="form-grid" style={{ marginTop: 14 }}>
              <Field label="Public website layout">
                <select className={inputClass} value={form.layout} onChange={(e) => setForm({ ...form, layout: e.target.value as Content["layout"] })}>
                  <option value="classic">Classic — balanced content</option>
                  <option value="editorial">Editorial — larger photography</option>
                </select>
              </Field>
            </div>
            <p className="field-hint">Add up to 8 HTTPS photo URLs. Use photos of your school for an authentic website.</p>
            {form.slides.map((slide, index) => (
              <div className="form-grid site-slide-editor" key={index}>
                <Field label={`Slide ${index + 1} image URL`}><input className={inputClass} type="url" value={slide.imageUrl} onChange={(e) => setForm({ ...form, slides: form.slides.map((s, i) => i === index ? { ...s, imageUrl: e.target.value } : s) })} required /></Field>
                <Field label="Slide heading"><input className={inputClass} value={slide.title} onChange={(e) => setForm({ ...form, slides: form.slides.map((s, i) => i === index ? { ...s, title: e.target.value } : s) })} required /></Field>
                <Field label="Description"><input className={inputClass} value={slide.subtitle || ""} onChange={(e) => setForm({ ...form, slides: form.slides.map((s, i) => i === index ? { ...s, subtitle: e.target.value } : s) })} /></Field>
                <Field label="Photo credit"><input className={inputClass} value={slide.credit || ""} onChange={(e) => setForm({ ...form, slides: form.slides.map((s, i) => i === index ? { ...s, credit: e.target.value } : s) })} /></Field>
                <button type="button" className="link-btn danger" onClick={() => setForm({ ...form, slides: form.slides.filter((_, i) => i !== index) })}>Remove slide</button>
              </div>
            ))}
            {form.slides.length < 8 ? <button type="button" className="btn-dark" onClick={() => setForm({ ...form, slides: [...form.slides, { imageUrl: "", title: "" }] })}>Add slide</button> : null}

            <div className="form-section-label" style={{ marginTop: 20 }}>About & Admissions</div>
            <div className="form-grid" style={{ marginTop: 14 }}>
              <Field label="About heading" required>
                <input className={inputClass} value={form.aboutTitle} onChange={(e) => setForm({ ...form, aboutTitle: e.target.value })} required />
              </Field>
              <Field label="Admissions heading" required>
                <input className={inputClass} value={form.admissionsTitle} onChange={(e) => setForm({ ...form, admissionsTitle: e.target.value })} required />
              </Field>
            </div>

            <div className="form-grid one" style={{ marginTop: 14 }}>
              <Field label="About text" required>
                <textarea className={inputClass} rows={3} value={form.aboutBody} onChange={(e) => setForm({ ...form, aboutBody: e.target.value })} required />
              </Field>
              <Field label="Admissions text" required>
                <textarea className={inputClass} rows={2} value={form.admissionsBody} onChange={(e) => setForm({ ...form, admissionsBody: e.target.value })} required />
              </Field>
            </div>

            <div className="form-section-label" style={{ marginTop: 20 }}>Contact & Social</div>
            <p className="field-hint">Public phone, email and address are managed in <Link href="/settings">Settings → School Profile</Link>. One update applies to the website header, footer and Contact page.</p>
            <div className="form-grid" style={{ marginTop: 14 }}>
              <Field label="Contact heading" required>
                <input className={inputClass} value={form.contactTitle} onChange={(e) => setForm({ ...form, contactTitle: e.target.value })} required />
              </Field>
              <Field label="Contact text" required>
                <input className={inputClass} value={form.contactBody} onChange={(e) => setForm({ ...form, contactBody: e.target.value })} required />
              </Field>
              <Field label="Facebook URL">
                <input className={inputClass} value={form.facebook || ""} onChange={(e) => setForm({ ...form, facebook: e.target.value })} />
              </Field>
              {(["instagram", "youtube", "linkedin", "whatsapp"] as const).map((key) => (
                <Field key={key} label={`${key[0].toUpperCase() + key.slice(1)} URL`}>
                  <input className={inputClass} type="url" value={form[key] || ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
                </Field>
              ))}
              <Field label="Show courses on website">
                <select className={inputClass} value={form.showCourses ? "yes" : "no"} onChange={(e) => setForm({ ...form, showCourses: e.target.value === "yes" })}>
                  <option value="yes">Yes — list open courses</option>
                  <option value="no">No — hide courses</option>
                </select>
              </Field>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn-dark">Save & publish</button>
            </div>
          </form>
        </Panel>
      ) : null}

      {tab === "blocks" ? (
        <div className="grid-2">
          <Panel title="Feature cards" meta={`${form.features.length} ITEMS`}>
            {form.features.map((b, i) => (
              <div className="form-grid" key={`f${i}`} style={{ marginBottom: 12 }}>
                <Field label={`Title ${i + 1}`}>
                  <input className={inputClass} value={b.title} onChange={(e) => setBlock("features", i, { title: e.target.value })} />
                </Field>
                <Field label="Text">
                  <input className={inputClass} value={b.text || ""} onChange={(e) => setBlock("features", i, { text: e.target.value })} />
                </Field>
                <button type="button" className="link-btn danger" onClick={() => removeBlock("features", i)}>Remove</button>
              </div>
            ))}
            <button type="button" className="btn-dark" onClick={() => addBlock("features")}>Add feature</button>
          </Panel>

          <Panel title="Stat counters" meta={`${form.stats.length} ITEMS`}>
            {form.stats.map((b, i) => (
              <div className="form-grid" key={`s${i}`} style={{ marginBottom: 12 }}>
                <Field label={`Number ${i + 1}`}>
                  <input className={inputClass} value={b.title} onChange={(e) => setBlock("stats", i, { title: e.target.value })} placeholder="1200+" />
                </Field>
                <Field label="Label">
                  <input className={inputClass} value={b.text || ""} onChange={(e) => setBlock("stats", i, { text: e.target.value })} placeholder="Students" />
                </Field>
                <button type="button" className="link-btn danger" onClick={() => removeBlock("stats", i)}>Remove</button>
              </div>
            ))}
            <button type="button" className="btn-dark" onClick={() => addBlock("stats")}>Add stat</button>
            <div className="form-actions">
              <button type="button" className="btn-dark" onClick={(e) => save(e as unknown as FormEvent)}>
                Save all blocks
              </button>
            </div>
          </Panel>
        </div>
      ) : null}

      {tab === "leads" ? (
        <div className="stack-lg">
        <Panel title="Applicant verification" meta={`${pendingApplicants.length} WAITING`}>
          <p className="coa-hint">If SMS or WhatsApp delivery is unavailable, verify the applicant&apos;s phone in person before giving them a one-time code. Each code expires after 10 minutes.</p>
          {officeCode ? <div className="alert ok">Code for {officeCode.email} ({officeCode.phone}): <strong>{officeCode.code}</strong>. Give it only to the verified applicant.</div> : null}
          {pendingApplicants.length ? <div className="table-scroll"><table className="reg"><thead><tr><th>Email</th><th>Phone</th><th>Registered</th>{canManageAdmissions ? <th>Action</th> : null}</tr></thead><tbody>{pendingApplicants.map((applicant) => <tr key={applicant.email}><td>{applicant.email}</td><td>{applicant.phone}</td><td>{prettyDate(applicant.createdAt)}</td>{canManageAdmissions ? <td><button type="button" className="link-btn" onClick={() => issueOfficeCode(applicant.email)}>Issue office code</button></td> : null}</tr>)}</tbody></table></div> : <p className="coa-hint">No applicants are waiting for verification.</p>}
        </Panel>
        <Panel title="Admission applications" meta={`${apps.length} RECORDS`}>
          <div className="chips" style={{ marginBottom: 14 }}>
            {["", "new", "contacted", "test", "merit", "waiting", "offered", "enrolled", "rejected"].map((f) => (
              <button
                key={f || "all"}
                type="button"
                className={`filter-chip${statusFilter === f ? " active" : ""}`}
                onClick={() => setStatusFilter(f)}
              >
                {f || "All"}
              </button>
            ))}
          </div>

          {!apps.length ? (
            <EmptyState message="No applications yet. Share the website admissions page to collect them." />
          ) : (
            <div className="table-scroll">
              <table className="reg">
                <thead>
                  <tr>
                    <th>Applicant</th>
                    <th>Guardian CNIC</th>
                    <th>Contact</th>
                    <th>Branch</th>
                    <th>Interest</th>
                    <th>Received</th>
                    <th className="right">Status</th>
                    <th className="right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {apps.map((a) => {
                    const course = typeof a.courseId === "object" && a.courseId ? a.courseId : null;
                    const open = openId === a._id;
                    return (
                      <Fragment key={a._id}>
                        <tr>
                          <td>
                            <NameCell
                              name={a.applicantName}
                              sub={[a.guardianName, a.studentCnic].filter(Boolean).join(" · ") || a.city || ""}
                            />
                          </td>
                          <td className="num">{a.guardianCnic || "—"}</td>
                          <td>
                            <div className="num">{a.phone}</div>
                            <div style={{ fontSize: 11, color: "var(--text-dim)" }}>
                              {a.city || a.email || "—"}
                            </div>
                          </td>
                          <td className="num">{a.branchCode}</td>
                          <td>
                            {a.interest === "course"
                              ? course
                                ? `${course.code} — ${course.title}`
                                : "Course"
                              : a.classApplied || "School admission"}
                          </td>
                          <td>{prettyDate(a.createdAt)}</td>
                          <td className="right">
                            <StatusBadge
                              status={
                                a.status === "enrolled"
                                  ? "active"
                                  : a.status === "rejected"
                                    ? "overdue"
                                    : a.status === "contacted"
                                      ? "info"
                                      : "pending"
                              }
                            />
                          </td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="link-btn"
                                onClick={() => setOpenId(open ? null : a._id)}
                              >
                                {open ? "Hide" : "View"}
                              </button>
                              {canManageAdmissions && (a.status === "new" || a.status === "contacted") ? (
                                <button
                                  type="button"
                                  className="link-btn"
                                  onClick={() => setStatus(a._id, "test")}
                                >
                                  Entry test
                                </button>
                              ) : null}
                              {canManageAdmissions && a.status === "test" ? (
                                <button
                                  type="button"
                                  className="link-btn"
                                  onClick={() => setStatus(a._id, "merit")}
                                >
                                  Merit list
                                </button>
                              ) : null}
                              {canManageAdmissions && a.status === "merit" ? (
                                <button
                                  type="button"
                                  className="link-btn"
                                  onClick={() => setStatus(a._id, "waiting")}
                                >
                                  Waiting
                                </button>
                              ) : null}
                              {canManageAdmissions && (a.status === "merit" || a.status === "waiting") ? (
                                <button
                                  type="button"
                                  className="link-btn"
                                  onClick={() => setStatus(a._id, "offered")}
                                >
                                  Offer letter
                                </button>
                              ) : null}
                              {canManageAdmissions && (a.status === "offered" || a.status === "enrolled") && !a.studentId ? (
                                <button
                                  type="button"
                                  className="link-btn"
                                  style={{ color: "var(--jade-dark, #16a34a)", fontWeight: 600 }}
                                  onClick={() => {
                                    setConvertId(convertId === a._id ? null : a._id);
                                    setConvertClass("");
                                    setExistingAdmissionNo("");
                                  }}
                                >
                                  → Enroll as Student
                                </button>
                              ) : null}
                              {canManageAdmissions && a.status !== "rejected" ? (
                                <button
                                  type="button"
                                  className="link-btn danger"
                                  onClick={() => setStatus(a._id, "rejected")}
                                >
                                  Reject
                                </button>
                              ) : null}
                              {restricted || !["new", "rejected"].includes(a.status) || a.studentId || a.challan?.feeId ? null : <button type="button" className="link-btn danger" onClick={() => removeApp(a._id)}>Delete</button>}
                            </div>
                          </td>
                        </tr>
                        {convertId === a._id ? (
                          <tr>
                            <td colSpan={8} style={{ background: "var(--surface-raised, var(--card))", padding: "12px 16px" }}>
                              <div style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
                                <div style={{ flex: "1 1 200px" }}>
                                <Field label="Select class to enroll into">
                                  <select
                                    className={inputClass}
                                    value={convertClass}
                                    onChange={(e) => setConvertClass(e.target.value)}
                                  >
                                    <option value="">— choose class —</option>
                                    {classes.map((c) => (
                                      <option key={c._id} value={c._id}>
                                        {c.name} - {c.section} ({c.academicYear})
                                      </option>
                                    ))}
                                  </select>
                                </Field>
                                </div>
                                <Field label="Existing student admission number (optional)">
                                  <input className={inputClass} value={existingAdmissionNo} onChange={event => setExistingAdmissionNo(event.target.value)} />
                                </Field>
                                <button
                                  type="button"
                                  className="btn-dark"
                                  onClick={() => convertToStudent(a._id)}
                                >
                                  {existingAdmissionNo.trim() ? "Link Existing Student" : "Create Student Record"}
                                </button>
                                <button
                                  type="button"
                                  className="btn-ghost"
                                  onClick={() => setConvertId(null)}
                                >
                                  Cancel
                                </button>
                              </div>
                            </td>
                          </tr>
                        ) : null}
                        {open ? (
                          <tr>
                            <td colSpan={8}>
                              <div className="admit-detail">
                                {a.photoUpdatedAt ? <Image src={`/api/site/admissions/${a._id}/photo`} alt={`${a.applicantName} photo`} width={90} height={110} unoptimized style={{ objectFit: "cover", borderRadius: 9, marginBottom: 12 }} /> : null}
                                <div className="admit-detail-grid">
                                  <div>
                                    <b>DOB / Gender</b>
                                    {[prettyDate(a.dateOfBirth), a.gender].filter(Boolean).join(" · ") || "—"}
                                  </div>
                                  <div>
                                    <b>Student CNIC / Form-B</b>
                                    {a.studentCnic || "—"}
                                  </div>
                                  <div>
                                    <b>Nationality / Religion</b>
                                    {[a.nationality, a.religion, a.bloodGroup].filter(Boolean).join(" · ") || "—"}
                                  </div>
                                  <div>
                                    <b>Previous school</b>
                                    {[a.previousSchool, a.previousClass, a.lastResult]
                                      .filter(Boolean)
                                      .join(" · ") || "No previous education"}
                                  </div>
                                  <div><b>Application challan</b>{a.challan ? `${a.challan.number} · ${a.challan.amount ? `PKR ${a.challan.amount.toLocaleString("en-PK")}` : "Fee setup pending"}${a.challan.feeId ? " · In Fee Vouchers" : ""}` : "—"}</div>
                                  <div>
                                    <b>Guardian</b>
                                    {[a.guardianName, a.guardianRelation, a.guardianOccupation]
                                      .filter(Boolean)
                                      .join(" · ") || "—"}
                                  </div>
                                  <div>
                                    <b>Guardian phone / email</b>
                                    {[a.guardianPhone, a.guardianEmail].filter(Boolean).join(" · ") || "—"}
                                  </div>
                                  <div>
                                    <b>Mother</b>
                                    {[a.motherName, a.motherCnic, a.motherPhone]
                                      .filter(Boolean)
                                      .join(" · ") || "—"}
                                  </div>
                                  <div>
                                    <b>Address</b>
                                    {[a.address, a.city, a.province, a.postalCode]
                                      .filter(Boolean)
                                      .join(", ") || "—"}
                                  </div>
                                  <div>
                                    <b>Emergency</b>
                                    {[a.emergencyName, a.emergencyRelation, a.emergencyPhone]
                                      .filter(Boolean)
                                      .join(" · ") || "—"}
                                  </div>
                                  <div>
                                    <b>Session / Transport</b>
                                    {[
                                      a.academicYear,
                                      a.transportRequired ? "Transport yes" : "Transport no",
                                      a.howHeard,
                                    ]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </div>
                                  <div>
                                    <b>WhatsApp</b>
                                    {a.whatsapp || "—"}
                                  </div>
                                  <div>
                                    <b>Medical</b>
                                    {a.medicalNotes || "—"}
                                  </div>
                                </div>
                                {a.message ? (
                                  <p style={{ margin: "12px 0 0", color: "var(--text-dim)" }}>
                                    Message: {a.message}
                                  </p>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        </div>
      ) : null}
    </>
  );
}
