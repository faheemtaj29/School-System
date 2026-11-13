"use client";

import { FormEvent, useState } from "react";
import { Field, ModalForm, inputClass } from "@/components/ui";

type Channel = "whatsapp" | "email" | "download";

/**
 * "Send" button for any printable document: opens one small window to choose WhatsApp, email or
 * a PDF download. The PDF is made on the server from the same print page the school prints.
 */
export function SendDocument({
  path,
  filename,
  label = "Send",
  className = "link-btn",
  phone = "",
  email = "",
  text = "",
  subject = "",
}: {
  /** The print page, e.g. /print/transcript?studentId=… */
  path: string;
  filename: string;
  label?: string;
  className?: string;
  phone?: string;
  email?: string;
  text?: string;
  subject?: string;
}) {
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  function show() {
    setChannel(phone ? "whatsapp" : email ? "email" : "whatsapp");
    setTo(phone || email || "");
    setMessage(text || `Assalam o Alaikum. Please find ${filename} attached.`);
    setErr("");
    setOk("");
    setOpen(true);
  }

  function pick(next: Channel) {
    setChannel(next);
    setTo(next === "whatsapp" ? phone : next === "email" ? email : "");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setOk("");
    try {
      const res = await fetch("/api/documents/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path, filename, channel, to, text: message, subject: subject || filename }),
      });
      if (channel === "download" && res.ok) {
        const url = URL.createObjectURL(await res.blob());
        const a = document.createElement("a");
        a.href = url;
        a.download = `${filename}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        setOk("PDF downloaded.");
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not send");
      if (channel === "email") setOk(`Email sent to ${to}.`);
      else if (data.sent) setOk(data.attached ? "Sent on WhatsApp with the PDF attached." : "Sent on WhatsApp with a link to the PDF.");
      else if (data.waLink) {
        window.open(data.waLink, "_blank", "noopener");
        setOk(
          data.linked
            ? "WhatsApp opened with the message and the PDF link — just press send."
            : "WhatsApp opened with the message. The PDF could not be linked (set PUBLIC_BASE_URL) — use Download PDF and attach it yourself."
        );
      } else throw new Error(data.error || "Could not send");
    } catch (cause) {
      setErr(cause instanceof Error ? cause.message : "Could not send");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={show}>
        {label}
      </button>
      <ModalForm
        open={open}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        title="Send document"
        subtitle={`${filename}.pdf`}
        submitLabel={busy ? "Preparing PDF…" : channel === "download" ? "Download PDF" : channel === "email" ? "Send email" : "Send on WhatsApp"}
      >
        {err ? <div className="alert err">{err}</div> : null}
        {ok ? <div className="alert ok">{ok}</div> : null}
        <div className="form-grid">
          <Field label="Send by">
            <select className={inputClass} value={channel} onChange={(e) => pick(e.target.value as Channel)}>
              <option value="whatsapp">WhatsApp (message + PDF)</option>
              <option value="email">Email (message + PDF attached)</option>
              <option value="download">Only download the PDF</option>
            </select>
          </Field>
          {channel !== "download" ? (
            <Field label={channel === "email" ? "Email address" : "WhatsApp number"} required>
              <input
                className={inputClass}
                type={channel === "email" ? "email" : "tel"}
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder={channel === "email" ? "parent@example.com" : "0300-1234567"}
                required
              />
            </Field>
          ) : null}
          {channel !== "download" ? (
            <div style={{ gridColumn: "1 / -1" }}>
              <Field label="Message">
                <textarea className={inputClass} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />
              </Field>
            </div>
          ) : null}
        </div>
      </ModalForm>
    </>
  );
}
