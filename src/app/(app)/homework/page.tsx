"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState, Field, Hero, ModalForm, Panel, StatusBadge, inputClass } from "@/components/ui";
import { printSection } from "@/lib/print";
import { ClassItem, prettyDate, toDateInput } from "@/lib/types";

type Entry = {
  _id: string;
  kind: "homework" | "diary";
  title: string;
  details?: string;
  assignedDate: string;
  dueDate?: string | null;
  createdBy?: string;
  createdByName?: string;
  classId?: { _id: string; name: string; section: string } | null;
  subjectId?: { _id: string; name: string } | null;
};

type Kind = "" | "homework" | "diary";

const KIND_LABEL: Record<string, string> = { "": "All", homework: "Homework", diary: "Daily diary" };

const empty = {
  kind: "homework" as "homework" | "diary",
  title: "",
  details: "",
  classId: "",
  subjectId: "",
  assignedDate: toDateInput(new Date()),
  dueDate: "",
};

const classLabel = (c?: { name: string; section: string } | null) => (c ? `${c.name}-${c.section}` : "—");

export default function HomeworkPage() {
  const [items, setItems] = useState<Entry[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [me, setMe] = useState<{ id: string; role: string }>({ id: "", role: "" });
  const [classFilter, setClassFilter] = useState("");
  const [kind, setKind] = useState<Kind>("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [form, setForm] = useState({ ...empty });
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const canPost = me.role === "admin" || me.role === "teacher";

  const load = useCallback(async () => {
    const q = new URLSearchParams();
    if (classFilter) q.set("classId", classFilter);
    if (kind) q.set("kind", kind);
    const d = await fetch(`/api/homework?${q}`).then((r) => r.json()).catch(() => ({}));
    setItems(d.items || []);
    setLoading(false);
  }, [classFilter, kind]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        const user = d.user || {};
        setMe({ id: user.id || user._id || "", role: user.role || "" });
        if (user.role === "admin" || user.role === "teacher") {
          fetch("/api/classes").then((x) => x.json()).then((c) => setClasses(c.classes || []));
        }
      })
      .catch(() => {});
  }, []);

  // Students and parents have no class list; offer only the classes that appear in their entries.
  const filterClasses = useMemo(() => {
    if (canPost) return classes.map((c) => ({ _id: c._id, label: classLabel(c) }));
    const seen = new Map<string, string>();
    for (const i of items) if (i.classId) seen.set(i.classId._id, classLabel(i.classId));
    return [...seen].map(([_id, label]) => ({ _id, label }));
  }, [canPost, classes, items]);

  const subjectsOfClass = classes.find((c) => c._id === form.classId)?.subjects || [];

  function openNew() {
    setEditing(null);
    setForm({ ...empty, classId: classFilter });
    setErr("");
    setOpen(true);
  }

  function openEdit(e: Entry) {
    setEditing(e);
    setForm({
      kind: e.kind,
      title: e.title,
      details: e.details || "",
      classId: e.classId?._id || "",
      subjectId: e.subjectId?._id || "",
      assignedDate: toDateInput(e.assignedDate),
      dueDate: e.dueDate ? toDateInput(e.dueDate) : "",
    });
    setErr("");
    setOpen(true);
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    setErr("");
    const res = await fetch(editing ? `/api/homework/${editing._id}` : "/api/homework", {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        subjectId: form.subjectId || null,
        dueDate: form.kind === "homework" && form.dueDate ? form.dueDate : null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(data.error || "Could not save");
      return;
    }
    setOpen(false);
    setEditing(null);
    load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this entry?")) return;
    const res = await fetch(`/api/homework/${id}`, { method: "DELETE" });
    if (!res.ok) alert((await res.json().catch(() => ({}))).error || "Could not delete");
    load();
  }

  const canChange = (e: Entry) => me.role === "admin" || (me.role === "teacher" && !!me.id && e.createdBy === me.id);

  // Newest day first; entries of one day stay together like a diary page.
  const days = useMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const e of items) {
      const day = toDateInput(e.assignedDate);
      map.set(day, [...(map.get(day) || []), e]);
    }
    return [...map];
  }, [items]);

  const today = toDateInput(new Date());
  const dueSoon = items.filter((e) => e.kind === "homework" && e.dueDate && toDateInput(e.dueDate) >= today).length;
  const className = filterClasses.find((c) => c._id === classFilter)?.label;

  return (
    <>
      <Hero
        title="Homework & Diary"
        subtitle={canPost ? "Post homework and the daily diary for a class — parents and students see it in their portal" : "Homework and diary notes from your teachers"}
        actionLabel={canPost ? "Add Entry" : undefined}
        onAction={canPost ? openNew : undefined}
      />

      <div className="stat-row">
        <div className="stat-tile"><div className="st-val">{items.length}</div><div className="st-lab">Entries shown</div></div>
        <div className="stat-tile"><div className="st-val">{dueSoon}</div><div className="st-lab">Homework still due</div></div>
        <div className="stat-tile"><div className="st-val">{days.length}</div><div className="st-lab">Days covered</div></div>
      </div>

      <div className="chips no-print" style={{ marginBottom: 14 }}>
        {filterClasses.length > 1 || canPost ? (
          <select className={inputClass} value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
            <option value="">All classes</option>
            {filterClasses.map((c) => <option key={c._id} value={c._id}>{c.label}</option>)}
          </select>
        ) : null}
        {(["", "homework", "diary"] as Kind[]).map((k) => (
          <button key={k || "all"} type="button" className={`filter-chip${kind === k ? " active" : ""}`} onClick={() => setKind(k)}>
            {KIND_LABEL[k]}
          </button>
        ))}
        <button
          type="button"
          className="btn-dark"
          disabled={!items.length}
          onClick={() => printSection("#homework-sheet", { title: kind ? KIND_LABEL[kind] : "Homework & Diary", subtitle: className || "All classes" })}
        >
          Print
        </button>
      </div>

      <div id="homework-sheet">
        {loading ? <EmptyState message="Loading…" /> : !days.length ? (
          <Panel title="Diary">
            <EmptyState message={canPost ? "Nothing posted yet. Use Add Entry to give homework or write today's diary." : "No homework or diary notes yet."} />
          </Panel>
        ) : days.map(([day, list]) => (
          <Panel key={day} title={prettyDate(day)} meta={`${list.length} ${list.length === 1 ? "ENTRY" : "ENTRIES"}`}>
            {list.map((e) => {
              const overdue = e.kind === "homework" && !!e.dueDate && toDateInput(e.dueDate) < today;
              return (
                <div key={e._id} className="nb-item">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h4>
                      {e.title}
                      <span className="badge">{e.kind === "diary" ? "Diary" : "Homework"}</span>
                      {overdue ? <StatusBadge status="overdue" /> : null}
                    </h4>
                    {e.details ? <p style={{ whiteSpace: "pre-wrap" }}>{e.details}</p> : null}
                    <div className="nb-meta">
                      {classLabel(e.classId)}
                      {e.subjectId ? ` · ${e.subjectId.name}` : ""}
                      {e.dueDate ? ` · Due ${prettyDate(e.dueDate)}` : ""}
                      {e.createdByName ? ` · ${e.createdByName}` : ""}
                    </div>
                  </div>
                  {canChange(e) ? (
                    <div className="row-actions no-print" style={{ alignSelf: "flex-start" }}>
                      <button type="button" className="link-btn" onClick={() => openEdit(e)}>Edit</button>
                      <button type="button" className="link-btn danger" onClick={() => remove(e._id)}>Delete</button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </Panel>
        ))}
      </div>

      <ModalForm
        open={open}
        onClose={() => { setOpen(false); setEditing(null); }}
        onSubmit={onSubmit}
        title={editing ? "Edit Entry" : "New Homework / Diary Entry"}
        subtitle="Visible to the students of the chosen class and to their parents"
        submitLabel={editing ? "Save changes" : "Post"}
      >
        {err ? <div className="alert err">{err}</div> : null}
        <div className="form-grid">
          <Field label="Type">
            <select className={inputClass} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as "homework" | "diary" })}>
              <option value="homework">Homework</option>
              <option value="diary">Daily diary note</option>
            </select>
          </Field>
          <Field label="Class" required>
            <select className={inputClass} value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value, subjectId: "" })} required>
              <option value="">Select class</option>
              {classes.map((c) => <option key={c._id} value={c._id}>{classLabel(c)}</option>)}
            </select>
          </Field>
          <Field label="Subject (optional)">
            <select className={inputClass} value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} disabled={!form.classId}>
              <option value="">No specific subject</option>
              {subjectsOfClass.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Date given">
            <input type="date" className={inputClass} value={form.assignedDate} onChange={(e) => setForm({ ...form, assignedDate: e.target.value })} />
          </Field>
          {form.kind === "homework" ? (
            <Field label="Due date (optional)">
              <input type="date" className={inputClass} value={form.dueDate} min={form.assignedDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </Field>
          ) : null}
        </div>
        <div className="form-grid one" style={{ marginTop: 14 }}>
          <Field label="Title" required>
            <input className={inputClass} value={form.title} maxLength={200} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </Field>
          <Field label="Details">
            <textarea className={inputClass} rows={5} maxLength={4000} value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} />
          </Field>
        </div>
      </ModalForm>
    </>
  );
}
