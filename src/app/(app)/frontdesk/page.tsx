"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { EmptyState, Field, Hero, ModalForm, Panel, StatusBadge, inputClass } from "@/components/ui";
import { printSection } from "@/lib/print";
import { prettyDate, toDateInput } from "@/lib/types";
import { useSchoolProfile } from "@/lib/useSchoolProfile";

type Visitor = {
  _id: string;
  passNo: string;
  name: string;
  phone?: string;
  cnic?: string;
  purpose: string;
  whomToMeet?: string;
  vehicleNo?: string;
  studentName?: string;
  timeIn: string;
  timeOut?: string;
  status: "in" | "out";
  note?: string;
};

type Inquiry = {
  _id: string;
  childName: string;
  parentName: string;
  phone: string;
  email?: string;
  classApplying?: string;
  source?: string;
  status: string;
  followUpDate?: string;
  notes?: string;
  createdAt: string;
};

const STATUSES = ["new", "contacted", "visited", "applied", "admitted", "lost"];
const SOURCES = ["Walk-in", "Phone", "Website", "Social media", "Referral", "Other"];
const time = (v?: string) => (v ? new Date(v).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "—");

export default function FrontDeskPage() {
  const school = useSchoolProfile();
  const [tab, setTab] = useState<"visitors" | "inquiries">("visitors");
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [filter, setFilter] = useState("");
  const [pass, setPass] = useState<Visitor | null>(null);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const url = tab === "visitors" ? "/api/frontdesk" : `/api/frontdesk?view=inquiries${filter ? `&status=${filter}` : ""}`;
    const d = await fetch(url).then((r) => r.json());
    if (d.error) {
      setErr(d.error);
      return;
    }
    if (tab === "visitors") setVisitors(d.visitors || []);
    else setInquiries(d.inquiries || []);
  }, [tab, filter]);

  useEffect(() => {
    load();
  }, [load]);

  function openNew() {
    setEditId(null);
    setErr("");
    setForm(tab === "visitors" ? { purpose: "Meeting" } : { status: "new", source: "Walk-in", followUpDate: toDateInput(new Date(Date.now() + 3 * 864e5)) });
    setOpen(true);
  }

  function openEdit(i: Inquiry) {
    setEditId(i._id);
    setErr("");
    setForm({
      childName: i.childName,
      parentName: i.parentName,
      phone: i.phone,
      email: i.email || "",
      classApplying: i.classApplying || "",
      source: i.source || "",
      status: i.status,
      followUpDate: toDateInput(i.followUpDate),
      notes: i.notes || "",
    });
    setOpen(true);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    const body = tab === "visitors" ? form : { ...form, kind: "inquiry", followUpDate: form.followUpDate || null };
    const res = await fetch(editId ? `/api/frontdesk/${editId}` : "/api/frontdesk", {
      method: editId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Could not save");
      return;
    }
    setOpen(false);
    setMsg("Saved.");
    if (tab === "visitors" && data.visitor) setPass(data.visitor);
    await load();
  }

  async function checkOut(id: string) {
    const res = await fetch(`/api/frontdesk/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "checkout" }),
    });
    const data = await res.json();
    if (!res.ok) setErr(data.error || "Could not sign out");
    await load();
  }

  async function remove(id: string, kind: string) {
    if (!confirm("Delete this record permanently?")) return;
    const res = await fetch(`/api/frontdesk/${id}?kind=${kind}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) setErr(data.error || "Only an administrator can delete");
    await load();
  }

  const inside = visitors.filter((v) => v.status === "in").length;
  const due = inquiries.filter((i) => i.followUpDate && i.followUpDate.slice(0, 10) <= toDateInput(new Date()) && !["admitted", "lost"].includes(i.status)).length;

  return (
    <>
      <Hero
        kicker="Front desk"
        title="Visitors & Admission Inquiries"
        subtitle="Sign visitors in and out with a numbered gate pass, and follow every admission inquiry until the child joins."
        actionLabel={tab === "visitors" ? "Sign in visitor" : "New inquiry"}
        onAction={openNew}
      />
      {err ? <div className="alert err">{err}</div> : null}
      {msg ? <div className="alert ok">{msg}</div> : null}

      <div className="tabs" style={{ marginBottom: 12 }}>
        <button type="button" className={tab === "visitors" ? "active" : ""} onClick={() => setTab("visitors")}>
          Visitors / gate pass
        </button>
        <button type="button" className={tab === "inquiries" ? "active" : ""} onClick={() => setTab("inquiries")}>
          Admission inquiries
        </button>
      </div>

      {pass ? (
        <Panel title="Gate pass" meta={pass.passNo}>
          <div className="gate-pass" id="gate-pass">
            <div className="gp-head">
              {school.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={school.logoUrl} alt="" />
              ) : null}
              <div>
                <b>{school.name}</b>
                <span>{[school.address, school.phone].filter(Boolean).join(" · ")}</span>
              </div>
              <em>VISITOR PASS</em>
            </div>
            <div className="gp-no">{pass.passNo}</div>
            <dl>
              <div><dt>Visitor</dt><dd>{pass.name}</dd></div>
              <div><dt>Phone / CNIC</dt><dd>{[pass.phone, pass.cnic].filter(Boolean).join(" · ") || "—"}</dd></div>
              <div><dt>Purpose</dt><dd>{pass.purpose}</dd></div>
              <div><dt>To meet</dt><dd>{pass.whomToMeet || "—"}</dd></div>
              {pass.studentName ? <div><dt>Student pick-up</dt><dd>{pass.studentName}</dd></div> : null}
              {pass.vehicleNo ? <div><dt>Vehicle</dt><dd>{pass.vehicleNo}</dd></div> : null}
              <div><dt>Date</dt><dd>{prettyDate(pass.timeIn)}</dd></div>
              <div><dt>Time in</dt><dd>{time(pass.timeIn)}</dd></div>
            </dl>
            <div className="gp-foot">
              <span>Issued by the front desk</span>
              <span>Return this pass at the gate when leaving.</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button type="button" className="btn-dark" onClick={() => printSection("#gate-pass", { header: false, title: `Gate pass ${pass.passNo}` })}>
              Print pass
            </button>
            <button type="button" className="btn-ghost" onClick={() => setPass(null)}>
              Close
            </button>
          </div>
        </Panel>
      ) : null}

      {tab === "visitors" ? (
        <Panel title="Today's register" meta={`${visitors.length} VISITORS · ${inside} INSIDE`}>
          {!visitors.length ? (
            <EmptyState message="No visitors yet today. Use Sign in visitor when someone arrives." />
          ) : (
            <div className="table-scroll">
              <table className="reg">
                <thead>
                  <tr>
                    <th>Pass</th>
                    <th>Visitor</th>
                    <th>Purpose / to meet</th>
                    <th className="right">In</th>
                    <th className="right">Out</th>
                    <th className="right">Status</th>
                    <th className="right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visitors.map((v) => (
                    <tr key={v._id}>
                      <td className="num">{v.passNo}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{v.name}</div>
                        <div style={{ fontSize: 11, color: "var(--text-dim)" }}>{[v.phone, v.vehicleNo].filter(Boolean).join(" · ")}</div>
                      </td>
                      <td>
                        <div>{v.purpose}{v.studentName ? ` — ${v.studentName}` : ""}</div>
                        <div style={{ fontSize: 11, color: "var(--text-dim)" }}>{v.whomToMeet || ""}</div>
                      </td>
                      <td className="num">{time(v.timeIn)}</td>
                      <td className="num">{time(v.timeOut)}</td>
                      <td className="right"><StatusBadge status={v.status === "in" ? "active" : "inactive"} /></td>
                      <td>
                        <div className="row-actions">
                          <button type="button" className="link-btn" onClick={() => setPass(v)}>Pass</button>
                          {v.status === "in" ? <button type="button" className="link-btn" onClick={() => checkOut(v._id)}>Sign out</button> : null}
                          <button type="button" className="link-btn danger" onClick={() => remove(v._id, "visitor")}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      ) : (
        <Panel title="Inquiries" meta={`${inquiries.length} LEADS${due ? ` · ${due} FOLLOW-UPS DUE` : ""}`}>
          <div style={{ marginBottom: 10 }}>
            <select className={inputClass} style={{ maxWidth: 220 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>
              ))}
            </select>
          </div>
          {!inquiries.length ? (
            <EmptyState message="No inquiries yet. Record every parent who asks about admission, then follow up until they join." />
          ) : (
            <div className="table-scroll">
              <table className="reg">
                <thead>
                  <tr>
                    <th>Child</th>
                    <th>Parent</th>
                    <th>Class</th>
                    <th>Source</th>
                    <th>Follow-up</th>
                    <th className="right">Status</th>
                    <th className="right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {inquiries.map((i) => (
                    <tr key={i._id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{i.childName}</div>
                        <div style={{ fontSize: 11, color: "var(--text-dim)" }}>{prettyDate(i.createdAt)}</div>
                      </td>
                      <td>
                        <div>{i.parentName}</div>
                        <div className="num" style={{ fontSize: 11 }}>{i.phone}</div>
                      </td>
                      <td>{i.classApplying || "—"}</td>
                      <td>{i.source || "—"}</td>
                      <td>{i.followUpDate ? prettyDate(i.followUpDate) : "—"}</td>
                      <td className="right"><StatusBadge status={i.status} /></td>
                      <td>
                        <div className="row-actions">
                          <button type="button" className="link-btn" onClick={() => openEdit(i)}>Edit</button>
                          <button type="button" className="link-btn danger" onClick={() => remove(i._id, "inquiry")}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      <ModalForm
        open={open}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        title={tab === "visitors" ? "Sign in visitor" : editId ? "Edit inquiry" : "New admission inquiry"}
        submitLabel={tab === "visitors" ? "Sign in & issue pass" : "Save"}
      >
        {err ? <div className="alert err">{err}</div> : null}
        {tab === "visitors" ? (
          <div className="form-grid">
            <Field label="Visitor name" required>
              <input className={inputClass} value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </Field>
            <Field label="Phone">
              <input className={inputClass} value={form.phone || ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
            <Field label="CNIC">
              <input className={inputClass} value={form.cnic || ""} onChange={(e) => setForm({ ...form, cnic: e.target.value })} />
            </Field>
            <Field label="Purpose" required>
              <select className={inputClass} value={form.purpose || ""} onChange={(e) => setForm({ ...form, purpose: e.target.value })} required>
                {["Meeting", "Admission inquiry", "Student pick-up", "Delivery", "Maintenance", "Interview", "Other"].map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </Field>
            <Field label="Whom to meet">
              <input className={inputClass} value={form.whomToMeet || ""} onChange={(e) => setForm({ ...form, whomToMeet: e.target.value })} />
            </Field>
            <Field label="Student (for pick-up)">
              <input className={inputClass} value={form.studentName || ""} onChange={(e) => setForm({ ...form, studentName: e.target.value })} />
            </Field>
            <Field label="Vehicle no.">
              <input className={inputClass} value={form.vehicleNo || ""} onChange={(e) => setForm({ ...form, vehicleNo: e.target.value })} />
            </Field>
            <Field label="Note">
              <input className={inputClass} value={form.note || ""} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </Field>
          </div>
        ) : (
          <div className="form-grid">
            <Field label="Child's name" required>
              <input className={inputClass} value={form.childName || ""} onChange={(e) => setForm({ ...form, childName: e.target.value })} required />
            </Field>
            <Field label="Parent's name" required>
              <input className={inputClass} value={form.parentName || ""} onChange={(e) => setForm({ ...form, parentName: e.target.value })} required />
            </Field>
            <Field label="Phone" required>
              <input className={inputClass} value={form.phone || ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            </Field>
            <Field label="Email">
              <input type="email" className={inputClass} value={form.email || ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="Class applying for">
              <input className={inputClass} value={form.classApplying || ""} onChange={(e) => setForm({ ...form, classApplying: e.target.value })} />
            </Field>
            <Field label="How did they hear of us?">
              <select className={inputClass} value={form.source || ""} onChange={(e) => setForm({ ...form, source: e.target.value })}>
                {SOURCES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select className={inputClass} value={form.status || "new"} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>
                ))}
              </select>
            </Field>
            <Field label="Next follow-up">
              <input type="date" className={inputClass} value={form.followUpDate || ""} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} />
            </Field>
            <Field label="Notes">
              <input className={inputClass} value={form.notes || ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Field>
          </div>
        )}
      </ModalForm>
    </>
  );
}
