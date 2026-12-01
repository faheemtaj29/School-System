"use client";

import { ChangeEvent, FormEvent, Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";

type Branch = { code: string; name: string };
type Course = { _id: string; code: string; title: string };
type ClassOption = { name: string; label: string; stage?: string; stream?: string; branchCode?: string };
type FeeQuote = { academicYear: string; lines: { head: string; amount: number }[]; amount: number; dueDays: number };

const PROVINCES = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Jammu & Kashmir",
];

const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const blank = {
  applicantName: "",
  gender: "" as "" | "male" | "female" | "other",
  dateOfBirth: "",
  placeOfBirth: "",
  nationality: "Pakistani",
  religion: "Islam",
  bloodGroup: "",
  studentCnic: "",
  previousSchool: "",
  previousClass: "",
  lastResult: "",
  hasPreviousEducation: false,
  photoData: "",
  guardianName: "",
  guardianRelation: "father" as "father" | "mother" | "guardian" | "other",
  guardianCnic: "",
  guardianPhone: "",
  guardianEmail: "",
  guardianOccupation: "",
  motherName: "",
  motherCnic: "",
  motherPhone: "",
  motherOccupation: "",
  email: "",
  phone: "",
  whatsapp: "",
  address: "",
  city: "",
  province: "Punjab",
  postalCode: "",
  emergencyName: "",
  emergencyPhone: "",
  emergencyRelation: "",
  branchCode: "",
  academicYear: "",
  interest: "school" as "school" | "course",
  classApplied: "",
  courseId: "",
  transportRequired: false,
  medicalNotes: "",
  howHeard: "",
  message: "",
  declaration: false,
};

/** Formats digits as 12345-1234567-1 while typing. */
function formatCnic(raw: string) {
  const d = raw.replace(/\D/g, "").slice(0, 13);
  if (d.length <= 5) return d;
  if (d.length <= 12) return `${d.slice(0, 5)}-${d.slice(5)}`;
  return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
}

export default function AdmissionsPage() {
  return (
    <Suspense fallback={<section className="site-section">Loading form…</section>}>
      <AdmissionForm />
    </Suspense>
  );
}

function AdmissionForm() {
  const params = useSearchParams();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [classOptions, setClassOptions] = useState<ClassOption[]>([]);
  const [content, setContent] = useState({
    admissionsTitle: "Apply for admission",
    admissionsBody: "",
    tagline: "",
  });
  const [form, setForm] = useState(blank);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [access, setAccess] = useState<"checking" | "signup" | "verify" | "login" | "ready">("checking");
  const [account, setAccount] = useState({ email: "", phone: "", password: "", code: "" });
  const [codeDelivery, setCodeDelivery] = useState<"email" | "phone" | "office">("email");
  const [application, setApplication] = useState<{ applicantName: string; status: string; challan?: { number: string; amount: number; status: string } } | null>(null);
  const [feePreview, setFeePreview] = useState<{ key: string; quote?: FeeQuote; error?: string } | null>(null);
  const feeKey = [form.branchCode, form.interest, form.classApplied, form.courseId].join("|");

  useEffect(() => {
    if (access !== "ready" || !form.branchCode || !(form.interest === "school" ? form.classApplied : form.courseId)) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ branchCode: form.branchCode, interest: form.interest, classApplied: form.classApplied, courseId: form.courseId });
    fetch(`/api/site/admission-quote?${query}`, { signal: controller.signal })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || "Fee details unavailable"); return data as FeeQuote; })
      .then((quote) => setFeePreview({ key: feeKey, quote }))
      .catch((error) => { if (!controller.signal.aborted) setFeePreview({ key: feeKey, error: (error as Error).message }); });
    return () => controller.abort();
  }, [access, feeKey, form.branchCode, form.classApplied, form.courseId, form.interest]);

  useEffect(() => {
    fetch("/api/site/applicant").then((response) => response.json()).then(async (data) => {
      if (!data.applicant) { setAccess("signup"); return; }
      setAccount((current) => ({ ...current, email: data.applicant.email, phone: data.applicant.phone }));
      const result = await fetch("/api/site/my-admission").then((response) => response.json());
      setApplication(result.application || null);
      setAccess("ready");
    }).catch(() => { setErr("Could not check applicant access. Please refresh."); setAccess("signup"); });
  }, []);

  useEffect(() => {
    fetch("/api/site")
      .then((r) => r.json())
      .then((d) => {
        const list: Branch[] = d.branches || [];
        setBranches(list);
        setCourses(d.courses || []);
        setClassOptions(d.classOptions || []);
        if (d.content) setContent(d.content);
        const branchParam = params.get("branch");
        const courseParam = params.get("course");
        setForm((f) => ({
          ...f,
          branchCode: branchParam || list[0]?.code || "MAIN",
          courseId: courseParam || "",
          interest: courseParam ? "course" : "school",
          academicYear: d.academicYear || "",
        }));
      })
      .catch(() => setErr("Could not load the form. Please refresh."));
  }, [params]);

  function set<K extends keyof typeof blank>(key: K, value: (typeof blank)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function accountSubmit(event: FormEvent) {
    event.preventDefault();
    setErr("");
    setLoading(true);
    try {
      const response = await fetch("/api/site/applicant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: access, ...account }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not continue");
      if (access === "signup") { setCodeDelivery(data.delivery === "email" ? "email" : data.delivery === "phone" ? "phone" : "office"); setAccess("verify"); }
      else { setAccess("ready"); setForm((current) => ({ ...current, email: account.email })); const result = await fetch("/api/site/my-admission").then((r) => r.json()); setApplication(result.application || null); }
    } catch (error) { setErr((error as Error).message); }
    finally { setLoading(false); }
  }

  function photoPicked(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 500_000) { setErr("Choose a JPG, PNG or WebP photo under 500 KB."); return; }
    const reader = new FileReader();
    reader.onload = () => { set("photoData", String(reader.result || "")); setErr(""); };
    reader.readAsDataURL(file);
  }

  async function resendCode() {
    setLoading(true); setErr("");
    try {
      const response = await fetch("/api/site/applicant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "signup", ...account }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not resend code");
      setCodeDelivery(data.delivery === "email" ? "email" : data.delivery === "phone" ? "phone" : "office");
    } catch (error) { setErr((error as Error).message); }
    finally { setLoading(false); }
  }

  async function signOut() {
    await fetch("/api/site/applicant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
    setApplication(null); setDone(false); setAccess("login"); setAccount({ email: "", phone: "", password: "", code: "" });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    if (!form.declaration) {
      setErr("Please accept the declaration before submitting.");
      return;
    }
    if (!form.photoData) { setErr("Please upload the student's photo before submitting."); return; }
    setLoading(true);
    try {
      const payload = {
        ...form,
        gender: form.gender || undefined,
        courseId: form.courseId || null,
        photoData: form.photoData || undefined,
      };
      const res = await fetch("/api/site/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not submit application");
        return;
      }
      setDone(true);
      setApplication({ applicantName: form.applicantName, status: "new", challan: data.challan });
    } catch (error) { setErr((error as Error).message || "Could not submit application"); }
    finally {
      setLoading(false);
    }
  }

  if (access === "checking") return <section className="site-section"><p>Checking your applicant account…</p></section>;

  if (access !== "ready") return <section className="site-section site-page-section"><div className="site-page-intro"><span className="site-section-eyebrow">Admissions</span><h2>{access === "verify" ? "Verify your email" : access === "login" ? "Applicant sign in" : "Create an applicant account"}</h2><p className="site-lead">{access === "verify" ? "Enter the six-digit verification code sent to your email." : "Create an account first, then complete the admission application."}</p></div><form className="site-form site-applicant-auth" onSubmit={accountSubmit}>
    {err ? <div className="alert err">{err}</div> : null}
    {access !== "verify" ? <><label>Email *<input type="email" required value={account.email} onChange={(event) => setAccount({ ...account, email: event.target.value })} /></label>{access === "signup" ? <label>Mobile number *<input required type="tel" value={account.phone} onChange={(event) => setAccount({ ...account, phone: event.target.value })} /></label> : null}<label>Password *<input type="password" minLength={access === "signup" ? 8 : 1} required value={account.password} onChange={(event) => setAccount({ ...account, password: event.target.value })} /></label></> : <><p>{codeDelivery === "email" ? `Code sent to ${account.email}.` : codeDelivery === "phone" ? `Email is not configured; code sent to ${account.phone}.` : "Email and WhatsApp/SMS are not set up on this server yet. The school office will issue your six-digit code from Website → Admission inquiries — please contact them with the email you registered."}</p><label>Verification code *<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={account.code} onChange={(event) => setAccount({ ...account, code: event.target.value })} /></label></>}
    <button className="site-btn" disabled={loading}>{loading ? "Please wait…" : access === "signup" ? "Send verification code" : access === "verify" ? "Verify & open form" : "Sign in & open form"}</button>
    {access === "verify" && codeDelivery !== "office" ? <button type="button" className="site-btn site-btn-outline" disabled={loading} onClick={resendCode}>Resend code</button> : null}
    <button type="button" className="site-btn site-btn-outline" onClick={() => { setErr(""); setAccess(access === "login" ? "signup" : "login"); }}>{access === "login" ? "Create an account" : "Already registered? Sign in"}</button>
  </form></section>;

  if (done || application) {
    return (
      <section className="site-section">
        <div className="site-card" style={{ maxWidth: 560 }}>
          <span className="site-tag">Application received</span>
          <h2>{application?.applicantName || "Thank you"}</h2>
          <p>
            Your application is saved. Status: <b>{application?.status || "new"}</b>. Our office will review it.
          </p>
          {application?.challan ? <p>Challan <b>{application.challan.number}</b> · {application.challan.amount > 0 ? `PKR ${application.challan.amount.toLocaleString("en-PK")}` : "Fee setup pending"}</p> : null}
          <a className="site-btn" href="/admissions/challan" target="_blank" rel="noreferrer">View & print application and challan</a>
          <button type="button" className="site-btn site-btn-outline" onClick={signOut}>Sign out</button>
        </div>
      </section>
    );
  }

  return (
    <section className="site-section site-page-section">
      <div className="site-page-intro"><span className="site-section-eyebrow">{content.tagline}</span>
        <h2>{content.admissionsTitle}</h2>
        <p className="site-lead">{content.admissionsBody}</p>
      </div>
      {form.academicYear ? (
        <p className="site-session-note">Applying for session <b>{form.academicYear}</b></p>
      ) : null}
      <button type="button" className="site-btn site-btn-outline" onClick={signOut}>Applicant sign out</button>

      <form className="site-form site-form-admission" onSubmit={onSubmit}>
        {err ? <div className="alert err">{err}</div> : null}

        <div className="site-form-section">
          <h3>1. Student details</h3>
          <div className="site-admission-photo"><label>Student photo * (JPG, PNG or WebP, under 500 KB)<input type="file" accept="image/jpeg,image/png,image/webp" required={!form.photoData} onChange={photoPicked} /></label>{form.photoData ? <Image src={form.photoData} alt="Student photo preview" width={100} height={120} unoptimized /> : <span>Photo preview</span>}</div>
          <div className="site-form-grid">
            <label>
              Full name (as on Form-B / CNIC) *
              <input
                value={form.applicantName}
                onChange={(e) => set("applicantName", e.target.value)}
                required
              />
            </label>
            <label>
              Gender *
              <select
                value={form.gender}
                onChange={(e) => set("gender", e.target.value as typeof form.gender)}
                required
              >
                <option value="">Select</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label>
              Date of birth *
              <input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => set("dateOfBirth", e.target.value)}
                required
              />
            </label>
            <label>
              Place of birth
              <input
                value={form.placeOfBirth}
                onChange={(e) => set("placeOfBirth", e.target.value)}
              />
            </label>
            <label>
              CNIC / Form-B
              <input
                value={form.studentCnic}
                onChange={(e) => set("studentCnic", formatCnic(e.target.value))}
                placeholder="12345-1234567-1"
                inputMode="numeric"
              />
            </label>
            <label>
              Nationality
              <input
                value={form.nationality}
                onChange={(e) => set("nationality", e.target.value)}
              />
            </label>
            <label>
              Religion
              <input value={form.religion} onChange={(e) => set("religion", e.target.value)} />
            </label>
            <label>
              Blood group
              <select
                value={form.bloodGroup}
                onChange={(e) => set("bloodGroup", e.target.value)}
              >
                <option value="">Select</option>
                {BLOOD.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="site-form-section">
          <h3>2. Previous education</h3>
          <label className="site-declare"><input type="checkbox" checked={form.hasPreviousEducation} onChange={(event) => { set("hasPreviousEducation", event.target.checked); if (!event.target.checked) setForm((current) => ({ ...current, previousSchool: "", previousClass: "", lastResult: "" })); }} /><span>Student attended a school or college before</span></label>
          {form.hasPreviousEducation ? (
          <div className="site-form-grid">
            <label>
              Previous school / college
              <input
                value={form.previousSchool}
                onChange={(e) => set("previousSchool", e.target.value)}
                required={form.hasPreviousEducation}
              />
            </label>
            <label>
              Last class / grade passed
              <input
                value={form.previousClass}
                onChange={(e) => set("previousClass", e.target.value)}
                required={form.hasPreviousEducation}
                placeholder="e.g. Class 5"
              />
            </label>
            <label>
              Last result / percentage
              <input
                value={form.lastResult}
                onChange={(e) => set("lastResult", e.target.value)}
                placeholder="e.g. 82% / A grade"
              />
            </label>
          </div>) : <p>First admission? No previous school details needed.</p>}
        </div>

        <div className="site-form-section">
          <h3>3. Father / guardian</h3>
          <div className="site-form-grid">
            <label>
              Full name *
              <input
                value={form.guardianName}
                onChange={(e) => set("guardianName", e.target.value)}
                required
              />
            </label>
            <label>
              Relation *
              <select
                value={form.guardianRelation}
                onChange={(e) =>
                  set("guardianRelation", e.target.value as typeof form.guardianRelation)
                }
              >
                <option value="father">Father</option>
                <option value="mother">Mother</option>
                <option value="guardian">Guardian</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label>
              CNIC *
              <input
                value={form.guardianCnic}
                onChange={(e) => set("guardianCnic", formatCnic(e.target.value))}
                placeholder="12345-1234567-1"
                inputMode="numeric"
                required
              />
            </label>
            <label>
              Occupation
              <input
                value={form.guardianOccupation}
                onChange={(e) => set("guardianOccupation", e.target.value)}
              />
            </label>
            <label>
              Phone
              <input
                value={form.guardianPhone}
                onChange={(e) => set("guardianPhone", e.target.value)}
                placeholder="03XX-XXXXXXX"
              />
            </label>
            <label>
              Email
              <input
                type="email"
                value={form.guardianEmail}
                onChange={(e) => set("guardianEmail", e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="site-form-section">
          <h3>4. Mother (optional)</h3>
          <div className="site-form-grid">
            <label>
              Full name
              <input
                value={form.motherName}
                onChange={(e) => set("motherName", e.target.value)}
              />
            </label>
            <label>
              CNIC
              <input
                value={form.motherCnic}
                onChange={(e) => set("motherCnic", formatCnic(e.target.value))}
                placeholder="12345-1234567-1"
                inputMode="numeric"
              />
            </label>
            <label>
              Phone
              <input
                value={form.motherPhone}
                onChange={(e) => set("motherPhone", e.target.value)}
              />
            </label>
            <label>
              Occupation
              <input
                value={form.motherOccupation}
                onChange={(e) => set("motherOccupation", e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="site-form-section">
          <h3>5. Contact & address</h3>
          <div className="site-form-grid">
            <label>
              Student / primary phone *
              <input
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder="03XX-XXXXXXX"
                required
              />
            </label>
            <label>
              WhatsApp
              <input
                value={form.whatsapp}
                onChange={(e) => set("whatsapp", e.target.value)}
                placeholder="Same as phone if applicable"
              />
            </label>
            <label>
              Email
              <input type="email" value={account.email} readOnly />
            </label>
            <label>
              City *
              <input value={form.city} onChange={(e) => set("city", e.target.value)} required />
            </label>
            <label>
              Province
              <select
                value={form.province}
                onChange={(e) => set("province", e.target.value)}
              >
                {PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Postal code
              <input
                value={form.postalCode}
                onChange={(e) => set("postalCode", e.target.value)}
              />
            </label>
          </div>
          <label className="site-form-wide">
            Home address *
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => set("address", e.target.value)}
              placeholder="House / street, area, landmark"
              required
            />
          </label>
        </div>

        <div className="site-form-section">
          <h3>6. Emergency contact</h3>
          <div className="site-form-grid">
            <label>
              Name
              <input
                value={form.emergencyName}
                onChange={(e) => set("emergencyName", e.target.value)}
              />
            </label>
            <label>
              Relation
              <input
                value={form.emergencyRelation}
                onChange={(e) => set("emergencyRelation", e.target.value)}
                placeholder="Uncle / neighbour"
              />
            </label>
            <label>
              Phone
              <input
                value={form.emergencyPhone}
                onChange={(e) => set("emergencyPhone", e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="site-form-section">
          <h3>7. Admission preference</h3>
          <div className="site-form-grid">
            <label>
              Campus / branch *
              <select
                value={form.branchCode}
                onChange={(e) => setForm((current) => ({ ...current, branchCode: e.target.value, classApplied: "" }))}
                required
              >
                {branches.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Applying for *
              <select
                value={form.interest}
                onChange={(e) => set("interest", e.target.value as "school" | "course")}
              >
                <option value="school">School / college / university class</option>
                <option value="course">Online course / diploma</option>
              </select>
            </label>
            {form.interest === "school" ? (
              <label>
                Class / programme applied for *
                <select
                  value={form.classApplied}
                  onChange={(e) => set("classApplied", e.target.value)}
                  required={form.interest === "school"}
                >
                  <option value="">Select class</option>
                  {classOptions.filter((c) => !c.branchCode || c.branchCode === form.branchCode).map((c) => (
                    <option key={c.label} value={c.label}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                Course *
                <select
                  value={form.courseId}
                  onChange={(e) => set("courseId", e.target.value)}
                  required={form.interest === "course"}
                >
                  <option value="">Select a course</option>
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              School transport needed?
              <select
                value={form.transportRequired ? "yes" : "no"}
                onChange={(e) => set("transportRequired", e.target.value === "yes")}
              >
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </label>
            <label>
              How did you hear about us?
              <select
                value={form.howHeard}
                onChange={(e) => set("howHeard", e.target.value)}
              >
                <option value="">Select</option>
                <option value="Website">Website</option>
                <option value="Facebook">Facebook</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Friend / family">Friend / family</option>
                <option value="Banner / outdoor">Banner / outdoor</option>
                <option value="Other">Other</option>
              </select>
            </label>
          </div>
          <label className="site-form-wide">
            Medical notes / allergies (if any)
            <textarea
              rows={2}
              value={form.medicalNotes}
              onChange={(e) => set("medicalNotes", e.target.value)}
            />
          </label>
          <label className="site-form-wide">
            Additional message
            <textarea
              rows={3}
              value={form.message}
              onChange={(e) => set("message", e.target.value)}
            />
          </label>
        </div>

        <div className="site-form-section site-fee-preview" aria-live="polite">
          <h3>8. Estimated admission fee</h3>
          {!form.branchCode || !(form.interest === "school" ? form.classApplied : form.courseId) ? <p>Select a class or course to see its fee heads.</p> : feePreview?.key !== feeKey ? <p>Loading fee details…</p> : feePreview.error ? <p className="alert err">{feePreview.error}</p> : feePreview.quote ? <>
            {feePreview.quote.lines.length ? <div className="site-fee-lines">{feePreview.quote.lines.map((line, index) => <div key={`${line.head}-${index}`}><span>{line.head}</span><strong>PKR {line.amount.toLocaleString("en-PK")}</strong></div>)}</div> : <p>Fee setup is pending for this class or course.</p>}
            <div className="site-fee-total"><span>Estimated total</span><strong>PKR {feePreview.quote.amount.toLocaleString("en-PK")}</strong></div>
            <p>Your application and printable challan are generated when you submit. The final amount is saved from the school&apos;s current fee settings.</p>
          </> : null}
        </div>

        <label className="site-declare">
          <input
            type="checkbox"
            checked={form.declaration}
            onChange={(e) => set("declaration", e.target.checked)}
          />
          <span>
            I declare that the information provided is true and complete. I understand that false
            particulars may lead to cancellation of admission. *
          </span>
        </label>

        <button type="submit" className="site-btn" disabled={loading}>
          {loading ? "Submitting…" : "Submit admission application"}
        </button>
      </form>
    </section>
  );
}
