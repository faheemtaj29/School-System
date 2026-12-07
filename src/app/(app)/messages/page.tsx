"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState, Hero, PaginationControls, Panel, StatusBadge, inputClass, usePaginatedList } from "@/components/ui";
import { prettyDate, toDateInput } from "@/lib/types";

type Kind = "absence" | "fee" | "result" | "datesheet" | "custom";
type Tab = Kind | "log" | "settings";
type Row = { studentId: string; student: string; parent: string; className: string; phone: string; email: string; text: string; waLink: string | null };
type ClassOpt = { _id: string; name: string; section?: string };
type Config = {
  provider: "none" | "twilio" | "http";
  channel: "sms" | "whatsapp";
  countryCode: string;
  schoolPhone: string;
  pdfReady: boolean;
  emailReady: boolean;
  publicBaseUrlReady: boolean;
  twilioSid?: string;
  twilioFrom?: string;
  httpMethod?: "GET" | "POST";
  hasTwilioToken: boolean;
  httpUrlHost: string;
  templates: { absence: string; fee: string; result: string; datesheet: string };
  defaults: { absence: string; fee: string; result: string; datesheet: string };
};
type LogRow = {
  _id: string;
  createdAt: string;
  kind: Kind;
  to: string;
  recipientName?: string;
  text: string;
  channel: string;
  status: string;
  error?: string;
  attachmentName?: string;
  studentId?: { firstName: string; lastName: string } | null;
  sentBy?: { name: string } | null;
};

async function fetchJson(url: string) {
  const res = await fetch(url);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

const TAB_LABEL: Record<Tab, string> = {
  absence: "Absences",
  fee: "Fee reminders",
  result: "Results ready",
  datesheet: "Date sheet",
  custom: "Custom message",
  log: "Sent log",
  settings: "Settings",
};
const PLACEHOLDERS: Record<Kind, string> = {
  absence: "{parent} {student} {class} {date} {school}",
  fee: "{parent} {student} {class} {period} {heads} {amount} {amountAfterDue} {currency} {dueDate} {status} {link} {school}",
  result: "{parent} {student} {class} {term} {obtained} {total} {percent} {grade} {result} {position} {link} {school}",
  datesheet: "{parent} {student} {class} {term} {firstPaper} {link} {school}",
  custom: "{parent} {student} {class} {school}",
};

/** Messages to parents — absences, fee dues, results and notices — by WhatsApp or SMS. */
export default function MessagesPage() {
  const [role, setRole] = useState("");
  const [tab, setTab] = useState<Tab>("absence");
  const [config, setConfig] = useState<Config | null>(null);
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [terms, setTerms] = useState<{ _id: string; name: string; academicYear?: string }[]>([]);
  const [setupLoading, setSetupLoading] = useState(true);
  const [setupError, setSetupError] = useState("");
  const [termError, setTermError] = useState("");
  // filters
  const [date, setDate] = useState(toDateInput(new Date()));
  const [classIds, setClassIds] = useState<string[]>([]);
  const [feeScope, setFeeScope] = useState<"unpaid" | "overdue" | "due_soon">("unpaid");
  const [days, setDays] = useState(3);
  const [termId, setTermId] = useState("");
  const [text, setText] = useState("");
  const [batch, setBatch] = useState("");
  const [onlyStudents, setOnlyStudents] = useState<string[]>([]);
  // list
  const [rows, setRows] = useState<Row[] | null>(null);
  const [preparedFilters, setPreparedFilters] = useState<Record<string, unknown> | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [done, setDone] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pdf, setPdf] = useState<File | null>(null);
  const [deliveryChannel, setDeliveryChannel] = useState<"gateway" | "email">("gateway");
  const [log, setLog] = useState<LogRow[]>([]);
  const rowsPagination = usePaginatedList(rows || []);
  const logPagination = usePaginatedList(log);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchJson("/api/auth/me"),
      fetchJson("/api/messages?view=config"),
      fetchJson("/api/messages?view=classes"),
    ])
      .then(([me, configData, classData]) => {
        if (!active) return;
        setRole(me.user?.role || "");
        setConfig(configData.config || null);
        setClasses(classData.classes || []);
      })
      .catch((e: Error) => {
        if (active) setSetupError(e.message || "Could not load message settings and class lists.");
      })
      .finally(() => {
        if (active) setSetupLoading(false);
      });
    fetchJson("/api/exams/terms")
      .then((termData) => {
        if (!active) return;
        setTerms(termData.terms || []);
        setTermId((current) => current || termData.terms?.[0]?._id || "");
      })
      .catch((e: Error) => {
        if (active) setTermError(e.message || "Could not load exam terms.");
      });
    // Opened from Attendance: /messages?kind=absence&date=…&classIds=…
    const q = new URLSearchParams(window.location.search);
    const k = q.get("kind") as Kind | null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read URL parameters once
    if (k && ["absence", "fee", "result", "datesheet", "custom"].includes(k)) setTab(k);
    if (q.get("date")) setDate(q.get("date")!);
    if (q.get("classIds")) setClassIds(q.get("classIds")!.split(",").filter(Boolean));
    // Opened from the Exam Center: /messages?kind=result&termId=…&classIds=…
    if (q.get("termId")) setTermId(q.get("termId")!);
    // Opened right after generating challans: /messages?kind=fee&batch=…
    if (q.get("batch")) setBatch(q.get("batch")!);
    // Opened from the defaulters list: /messages?kind=fee&students=id,id…
    if (q.get("students")) setOnlyStudents(q.get("students")!.split(",").filter(Boolean));
    // Opened from a notice: /messages?kind=custom&text=…
    if (q.get("text")) setText(q.get("text")!);
    return () => {
      active = false;
    };
  }, []);

  const kind: Kind | null = ["absence", "fee", "result", "datesheet", "custom"].includes(tab) ? (tab as Kind) : null;
  const filters = useMemo(
    () => ({
      kind, date, classIds, feeScope, dueWithinDays: days, termId, text,
      batch: kind === "fee" && batch ? batch : undefined,
      onlyStudents: kind === "fee" && onlyStudents.length ? onlyStudents : undefined,
    }),
    [kind, date, classIds, feeScope, days, termId, text, batch, onlyStudents]
  );

  const loadLog = useCallback(() => {
    fetchJson("/api/messages?view=log")
      .then((d) => setLog(d.log || []))
      .catch((e: Error) => setMsg({ ok: false, text: e.message || "Could not load the sent log." }));
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- clear prepared data when the tab changes
    setRows(null);
    setPreparedFilters(null);
    setMsg(null);
    setDone({});
    if (tab === "log") loadLog();
  }, [tab, loadLog]);

  async function call(body: Record<string, unknown>, requestFilters: Record<string, unknown> = filters) {
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...requestFilters, ...body }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || `Request failed (${res.status})`);
    return d;
  }

  async function prepare() {
    setBusy(true);
    setMsg(null);
    setDone({});
    try {
      const d = await call({ action: "prepare" });
      setRows(d.rows);
      setPreparedFilters({ ...filters });
      const withPhone = d.rows.filter((r: Row) => r.phone);
      setPicked(new Set(withPhone.map((r: Row) => r.studentId)));
      const emptyReasons: Record<Kind, string> = {
        absence: `No absences were found for ${prettyDate(date)}. Confirm attendance was saved for that date and class.`,
        fee: "No unpaid fee challans match these filters. Check the fee status, due dates, class, or batch.",
        result: "No published results were found for this exam term and class selection.",
        datesheet: "No exam papers were found for this term and class selection.",
        custom: "No active students were found for this class selection.",
      };
      setMsg({
        ok: true,
        text: d.rows.length
          ? `Prepared ${d.rows.length} message(s); ${withPhone.length} have a parent phone number${withPhone.length ? " and are selected" : ""}.`
          : emptyReasons[kind || "custom"],
      });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function sendAll() {
    if (!picked.size) return;
    if (!confirm(`Send ${picked.size} message(s) now?`)) return;
    setBusy(true);
    try {
      let attachmentToken: string | undefined;
      if (pdf) {
        if (deliveryChannel === "gateway" && (config?.provider !== "twilio" || config.channel !== "whatsapp")) throw new Error("Automatic PDF attachments on WhatsApp need a Twilio WhatsApp sender. For manual WhatsApp, attach the selected file in each opened chat.");
        if (deliveryChannel === "gateway" && !config?.pdfReady) throw new Error("PDF sending needs the school's public HTTPS address in PUBLIC_BASE_URL. Localhost cannot serve attachments to Twilio.");
        const form = new FormData();
        form.set("file", pdf);
        const uploaded = await fetch("/api/messages/attachment", { method: "POST", body: form });
        const attachment = await uploaded.json();
        if (!uploaded.ok) throw new Error(attachment.error || "Could not upload PDF");
        attachmentToken = attachment.token;
      }
      const d = await call({ action: "send", studentIds: [...picked], deliveryChannel, ...(attachmentToken ? { attachmentToken } : {}) }, preparedFilters || undefined);
      setDone(Object.fromEntries(d.results.map((r: { studentId: string; status: string }) => [r.studentId, r.status])));
      setMsg({ ok: !d.failed, text: `Sent ${d.sent}${d.failed ? ` · ${d.failed} failed (see Sent log)` : ""}.` });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  /** WhatsApp click-to-send: open the chat with the message ready, and record it. */
  async function openWhatsApp(r: Row) {
    if (!r.waLink) return;
    window.open(r.waLink, "_blank", "noopener");
    if (pdf) setMsg({ ok: true, text: `Attach ${pdf.name} from your device in the opened WhatsApp chat. Click-to-chat cannot attach a file automatically.` });
    setDone((d) => ({ ...d, [r.studentId]: "opened" }));
    call({ action: "send", studentIds: [r.studentId], manual: true }, preparedFilters || undefined)
      .catch((e: Error) => setMsg({ ok: false, text: e.message || "Could not record this message." }));
  }

  async function saveConfig(patch: Record<string, unknown>) {
    setMsg(null);
    const res = await fetch("/api/messages", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const d = await res.json();
    if (!res.ok) return setMsg({ ok: false, text: d.error || "Could not save" });
    setConfig(d.config);
    setMsg({ ok: true, text: "Saved." });
  }

  const gateway = config && config.provider !== "none";
  const tabs: Tab[] =
    role === "teacher" ? ["absence"] : role === "admin" ? ["absence", "fee", "result", "datesheet", "custom", "log", "settings"] : ["absence", "fee", "result", "datesheet", "custom", "log"];

  return (
    <>
      <Hero
        title="Parent Messages"
        subtitle={
          gateway
            ? `Sending by ${config!.channel === "whatsapp" ? "WhatsApp" : "SMS"} through your gateway`
            : "Each message opens WhatsApp ready to send — add an SMS / WhatsApp gateway in Settings to send all at once"
        }
      />

      {setupError ? <div className="alert err">{setupError} Refresh the page and try again.</div> : null}
      {termError && (kind === "result" || kind === "datesheet") ? <div className="alert err">{termError}</div> : null}
      <div className="chips no-print" style={{ marginBottom: 12 }}>
        {tabs.map((t) => (
          <button key={t} type="button" className={`filter-chip${tab === t ? " active" : ""}`} onClick={() => setTab(t)}>
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>

      {msg ? <div className={`alert ${msg.ok ? "ok" : "err"}`}>{msg.text}</div> : null}

      {kind ? (
        <Panel title={TAB_LABEL[kind]} meta={rows ? `${rows.length} PARENTS` : "CHOOSE WHO"}>
          <div className="pl-filters">
            {kind === "absence" ? (
              <label>
                <span>Date</span>
                <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
            ) : null}
            {kind === "fee" && onlyStudents.length ? (
              <div className="alert ok" style={{ flexBasis: "100%", margin: 0 }}>
                Only the {onlyStudents.length} student(s) picked on the defaulters list.{" "}
                <button type="button" className="link-btn" onClick={() => setOnlyStudents([])}>Show everyone instead</button>
              </div>
            ) : null}
            {kind === "fee" && batch ? (
              <div className="alert ok" style={{ flexBasis: "100%", margin: 0 }}>
                Only the challans just generated (batch {batch}).{" "}
                <button type="button" className="link-btn" onClick={() => setBatch("")}>Show all unpaid instead</button>
              </div>
            ) : null}
            {kind === "fee" && !batch ? (
              <>
                <label>
                  <span>Who</span>
                  <select className={inputClass} value={feeScope} onChange={(e) => setFeeScope(e.target.value as typeof feeScope)}>
                    <option value="unpaid">Everyone with fee unpaid</option>
                    <option value="overdue">Only overdue (past due date)</option>
                    <option value="due_soon">Due within the next days</option>
                  </select>
                </label>
                {feeScope === "due_soon" ? (
                  <label>
                    <span>Days</span>
                    <input type="number" min={1} max={60} className={inputClass} style={{ width: 90 }} value={days} onChange={(e) => setDays(Number(e.target.value) || 3)} />
                  </label>
                ) : null}
              </>
            ) : null}
            {kind === "result" || kind === "datesheet" ? (
              <label>
                <span>Exam term</span>
                <select className={inputClass} value={termId} onChange={(e) => setTermId(e.target.value)}>
                  {terms.map((t) => (
                    <option key={t._id} value={t._id}>{t.name}{t.academicYear ? ` · ${t.academicYear}` : ""}</option>
                  ))}
                </select>
              </label>
            ) : null}
            <button
              type="button"
              className="btn-dark"
              disabled={busy || setupLoading || !!setupError || ((kind === "result" || kind === "datesheet") && (!classIds.length || !termId || !!termError))}
              onClick={prepare}
            >
              {setupLoading || busy ? "Working…" : "Prepare list"}
            </button>
          </div>

          <div className="chips" style={{ margin: "4px 0 12px" }}>
            <span style={{ fontSize: 12, color: "var(--text-dim)" }}>
              {kind === "result" || kind === "datesheet" ? "Classes (choose at least one):" : "Classes (none = all):"}
            </span>
            {classes.map((c) => {
              const on = classIds.includes(c._id);
              return (
                <button
                  key={c._id}
                  type="button"
                  className={`filter-chip${on ? " active" : ""}`}
                  onClick={() => setClassIds((ids) => (on ? ids.filter((x) => x !== c._id) : [...ids, c._id]))}
                >
                  {c.name}{c.section ? `-${c.section}` : ""}
                </button>
              );
            })}
            {!setupLoading && !classes.length ? (
              <span style={{ fontSize: 12, color: "var(--text-dim)" }}>
                {kind === "result" || kind === "datesheet"
                  ? "No classes found; add classes before preparing exam messages."
                  : "No class filters available; this list will include all eligible students."}
              </span>
            ) : null}
          </div>

          {kind === "custom" ? (
            <label className="msg-text">
              <span>Message — you can use {PLACEHOLDERS.custom}</span>
              <textarea className={inputClass} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Dear {parent}, school will remain closed on Friday for…" />
            </label>
          ) : null}

          {rows && rows.length ? (
            <>
              {role !== "teacher" ? <div className="alert" style={{ margin: "12px 0" }}>
                <label htmlFor="message-channel"><b>Send channel</b></label>{" "}
                <select id="message-channel" className={inputClass} value={deliveryChannel} onChange={(event) => {
                  const next = event.target.value as "gateway" | "email";
                  setDeliveryChannel(next);
                  setPicked(new Set(rows.filter((r) => next === "email" ? r.email : r.phone).map((r) => r.studentId)));
                }} style={{ maxWidth: 260 }}>
                  <option value="gateway">{config?.channel === "sms" ? "SMS / configured gateway" : "WhatsApp / configured gateway"}</option>
                  <option value="email" disabled={!config?.emailReady}>Email{config?.emailReady ? "" : " (SMTP not configured)"}</option>
                </select>{" "}
                <label htmlFor="message-pdf"><b>Attach a PDF (optional, up to 5 MB)</b></label>{" "}
                <input id="message-pdf" type="file" accept="application/pdf,.pdf" onChange={(event) => {
                  const file = event.target.files?.[0] || null;
                  if (file && file.size > 5 * 1024 * 1024) { setMsg({ ok: false, text: "PDF must be 5 MB or smaller." }); setPdf(null); return; }
                  setPdf(file);
                }} />
                <p className="muted small">Email attaches this PDF to every selected parent email. Result-card PDFs are limited to one selected student at a time for privacy. Automatic WhatsApp attachment requires Twilio WhatsApp and a public HTTPS address; manual WhatsApp chats need the file attached separately.</p>
              </div> : null}
              <div className="chips" style={{ margin: "12px 0", alignItems: "center" }}>
                <button type="button" className="filter-chip" onClick={() => setPicked(new Set(rows.filter((r) => deliveryChannel === "email" ? r.email : r.phone).map((r) => r.studentId)))}>Select all</button>
                <button type="button" className="filter-chip" onClick={() => setPicked(new Set())}>Select none</button>
                <span style={{ fontSize: 12, color: "var(--text-dim)" }}>
                  {picked.size} selected · {rows.filter((r) => deliveryChannel === "email" ? !r.email : !r.phone).length} without a parent {deliveryChannel === "email" ? "email" : "phone"}
                </span>
                {deliveryChannel === "email" ? config?.emailReady ? (
                  <button type="button" className="btn-dark" disabled={busy || !picked.size} onClick={sendAll}>Send {picked.size} by email</button>
                ) : null : gateway ? (
                  <button type="button" className="btn-dark" disabled={busy || !picked.size} onClick={sendAll}>
                    Send {picked.size} by {config!.channel === "whatsapp" ? "WhatsApp" : "SMS"}
                  </button>
                ) : null}
              </div>
              <PaginationControls
                page={rowsPagination.page}
                pageSize={rowsPagination.pageSize}
                total={rows.length}
                pageCount={rowsPagination.pageCount}
                onPageChange={rowsPagination.setPage}
                onPageSizeChange={rowsPagination.setPageSize}
              />
              <div className="table-scroll">
                <table className="reg report-table msg-table">
                  <thead>
                    <tr>
                      <th style={{ width: 34 }} />
                      <th>Student</th>
                      <th>Parent / phone</th>
                      <th>Message</th>
                      <th className="right" style={{ width: 150 }} />
                    </tr>
                  </thead>
                  <tbody>
                    {rowsPagination.pageItems.map((r) => (
                      <tr key={r.studentId} className={done[r.studentId] ? "msg-done" : ""}>
                        <td>
                          <input
                            type="checkbox"
                            disabled={deliveryChannel === "email" ? !r.email : !r.phone}
                            checked={picked.has(r.studentId)}
                            onChange={(e) =>
                              setPicked((p) => {
                                const n = new Set(p);
                                if (e.target.checked) n.add(r.studentId);
                                else n.delete(r.studentId);
                                return n;
                              })
                            }
                          />
                        </td>
                        <td><b>{r.student}</b><small className="msg-sub">{r.className}</small></td>
                        <td>{r.parent}<small className="msg-sub">{deliveryChannel === "email" ? r.email || "No parent email saved" : r.phone ? `+${r.phone}` : "No phone saved"}</small></td>
                        <td className="msg-preview">{r.text}</td>
                        <td className="right">
                          {done[r.studentId] ? (
                            <StatusBadge status={done[r.studentId] === "failed" ? "overdue" : "paid"} />
                          ) : deliveryChannel === "gateway" && r.waLink ? (
                            <button type="button" className="wa-btn" onClick={() => openWhatsApp(r)}>{pdf ? "Open chat · attach PDF" : "Send on WhatsApp"}</button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : rows ? (
            <EmptyState message="Nobody to message for this selection." />
          ) : null}
        </Panel>
      ) : null}

      {tab === "log" ? (
        <Panel title="Sent log" meta={`${log.length} MESSAGES`}>
          {log.length ? (
            <PaginationControls
              page={logPagination.page}
              pageSize={logPagination.pageSize}
              total={log.length}
              pageCount={logPagination.pageCount}
              onPageChange={logPagination.setPage}
              onPageSizeChange={logPagination.setPageSize}
            />
          ) : null}
          {!log.length ? (
            <EmptyState message="No messages yet." />
          ) : (
            <div className="table-scroll">
              <table className="reg report-table">
                <thead>
                  <tr><th>When</th><th>Type</th><th>Student</th><th>To</th><th>How</th><th>Message</th><th className="right">Status</th></tr>
                </thead>
                <tbody>
                  {logPagination.pageItems.map((l) => (
                    <tr key={l._id}>
                      <td>{prettyDate(l.createdAt)}<small className="msg-sub">{new Date(l.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small></td>
                      <td>{TAB_LABEL[l.kind]}</td>
                      <td>{l.studentId ? `${l.studentId.firstName} ${l.studentId.lastName}` : "—"}</td>
                      <td>{l.to !== "-" ? l.channel === "email" ? l.to : `+${l.to}` : "—"}<small className="msg-sub">{l.recipientName}</small></td>
                      <td>{l.channel === "manual" ? "WhatsApp (by hand)" : l.channel.toUpperCase()}<small className="msg-sub">{l.sentBy?.name}</small></td>
                      <td className="msg-preview">{l.text}{l.attachmentName ? <small className="msg-sub">PDF: {l.attachmentName}</small> : null}{l.error ? <small className="msg-err">{l.error}</small> : null}</td>
                      <td className="right"><span className={`sp-res sp-res-${l.status === "failed" ? "fail" : "pass"}`}>{l.status.toUpperCase()}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      ) : null}

      {tab === "settings" && config ? <MessagingSettings config={config} onSave={saveConfig} /> : null}
    </>
  );
}

function MessagingSettings({ config, onSave }: { config: Config; onSave: (patch: Record<string, unknown>) => void }) {
  const [f, setF] = useState({
    provider: config.provider,
    channel: config.channel,
    countryCode: config.countryCode,
    twilioSid: config.twilioSid || "",
    twilioToken: "",
    twilioFrom: config.twilioFrom || "",
    httpUrl: "",
    httpMethod: config.httpMethod || "GET",
  });
  const [t, setT] = useState(config.templates);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="tp-grid">
      <Panel title="Delivery setup" exportable={false}>
        <ul className="setup-checks">
          <li><b>Email</b> (verification codes, documents): {config.emailReady ? <span className="ok">Ready</span> : <span className="err">Not set</span>}. Add <code>SMTP_HOST</code>, <code>SMTP_USER</code>, <code>SMTP_PASS</code> and optionally <code>SMTP_FROM</code> to <code>.env.local</code>, then restart the server.</li>
          <li><b>WhatsApp / SMS</b>: {config.provider === "none" ? <>Manual click-to-send — no gateway. Applicant verification codes are issued by the school office from Website → Admission inquiries.</> : <>Automatic sending is enabled through {config.provider}.</>}</li>
          <li><b>Public link</b> (result cards, challans, PDF attachments): {config.publicBaseUrlReady ? <span className="ok">Ready</span> : <span className="err">Not set</span>}. Set <code>PUBLIC_BASE_URL</code> to the school&apos;s public HTTPS address; localhost links cannot be opened by parents.</li>
        </ul>
        <p className="coa-hint">Until email or a gateway is configured, parent messages still work through WhatsApp click-to-send — the staff member chooses the recipient in WhatsApp and attaches the PDF when asked.</p>
      </Panel>
      <Panel title="How messages are sent">
        <div className="af-grid">
          <label className="af-wide">
            <span>Sending</span>
            <select className={inputClass} value={f.provider} onChange={set("provider")}>
              <option value="none">WhatsApp click-to-send (no gateway, free)</option>
              <option value="twilio">Twilio (SMS or WhatsApp, automatic)</option>
              <option value="http">My SMS company&apos;s web link (automatic)</option>
            </select>
          </label>
          <label>
            <span>Country code</span>
            <input className={inputClass} value={f.countryCode} onChange={set("countryCode")} placeholder="92 or 91" />
          </label>
          {f.provider !== "none" ? (
            <label>
              <span>Channel</span>
              <select className={inputClass} value={f.channel} onChange={set("channel")}>
                <option value="sms">SMS</option>
                <option value="whatsapp">WhatsApp</option>
              </select>
            </label>
          ) : null}
          {f.provider === "twilio" ? (
            <>
              <label><span>Account SID</span><input className={inputClass} value={f.twilioSid} onChange={set("twilioSid")} /></label>
              <label>
                <span>Auth Token {config.hasTwilioToken ? "(saved — leave empty to keep)" : ""}</span>
                <input type="password" className={inputClass} value={f.twilioToken} onChange={set("twilioToken")} autoComplete="new-password" />
              </label>
              {f.channel === "whatsapp" ? <div className="af-wide coa-hint">WhatsApp sender: <b>{config.schoolPhone || "School phone not set"}</b>. Set the school&apos;s mobile number once in Settings → School Profile, then register that same number as a Twilio WhatsApp sender. Click-to-send uses the staff member&apos;s WhatsApp account.</div>
                : <label><span>SMS From number</span><input className={inputClass} value={f.twilioFrom} onChange={set("twilioFrom")} placeholder="+1415…" /></label>}
            </>
          ) : null}
          {f.provider === "http" ? (
            <>
              <label className="af-wide">
                <span>Gateway link {config.httpUrlHost ? `(saved: ${config.httpUrlHost} — leave empty to keep)` : ""}</span>
                <input className={inputClass} value={f.httpUrl} onChange={set("httpUrl")} placeholder="https://sms.example.com/send?key=…&to={to}&text={message}" />
              </label>
              <label>
                <span>Method</span>
                <select className={inputClass} value={f.httpMethod} onChange={set("httpMethod")}>
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                </select>
              </label>
            </>
          ) : null}
        </div>
        <p className="coa-hint">
          Gateway keys are stored on the server and never shown again. Your SMS company gives you the link — put {"{to}"} where the
          phone number goes and {"{message}"} where the text goes.
        </p>
        <div className="form-actions">
          <button type="button" className="btn-dark" onClick={() => onSave(f)}>Save sending settings</button>
        </div>
      </Panel>
      <Panel title="Message wording">
        {(["absence", "fee", "result", "datesheet"] as const).map((k) => (
          <label key={k} className="msg-text">
            <span>{TAB_LABEL[k]} — {PLACEHOLDERS[k]}</span>
            <textarea className={inputClass} rows={3} value={t[k]} onChange={(e) => setT({ ...t, [k]: e.target.value })} />
            <button type="button" className="link-btn" onClick={() => setT({ ...t, [k]: config.defaults[k] })}>Reset to default</button>
          </label>
        ))}
        <div className="form-actions">
          <button type="button" className="btn-dark" onClick={() => onSave({ templates: t })}>Save wording</button>
        </div>
      </Panel>
    </div>
  );
}
