"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

type Application = {
  applicantName: string; photoData?: string; dateOfBirth?: string; guardianName?: string; phone: string;
  address: string; city?: string; classApplied?: string; academicYear?: string; branchCode: string;
  previousSchool?: string; previousClass?: string; lastResult?: string; status: string;
  challan?: { number: string; lines: { head: string; amount: number }[]; amount: number; dueDate: string; status: string };
};

export default function ApplicantPrintPage() {
  const [application, setApplication] = useState<Application | null>(null);
  const [school, setSchool] = useState("");
  const [officialChallanUrl, setOfficialChallanUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([fetch("/api/site/my-admission").then((r) => r.json()), fetch("/api/site").then((r) => r.json())])
      .then(([own, site]) => { setApplication(own.application || null); setOfficialChallanUrl(own.officialChallanUrl || null); setSchool(site.content?.brandName || "School"); if (!own.application) setError("Sign in to your applicant account to view this document."); })
      .catch(() => setError("Could not load the application."));
  }, []);
  if (error) return <main className="site-section"><p>{error}</p><a href="/admissions">Open admissions</a></main>;
  if (!application) return <main className="site-section"><p>Loading application…</p></main>;
  const challan = application.challan;
  return <main className="site-section site-admission-print">
    <div className="site-print-actions"><button type="button" className="site-btn" onClick={() => window.print()}>Print / save PDF</button>{officialChallanUrl ? <a href={officialChallanUrl} target="_blank" rel="noreferrer">Official fee voucher</a> : null}<a href="/admissions">Back to application</a></div>
    <article className="site-print-sheet">
      <header><span>APPLICATION COPY</span><h1>{school}</h1><p>Admission application · {application.academicYear || "Current session"}</p></header>
      <section className="site-print-student">{application.photoData ? <Image src={application.photoData} alt="Student" width={90} height={110} unoptimized /> : <div className="site-print-photo-empty">Photo</div>}<div><h2>{application.applicantName}</h2><p>{application.classApplied || "Course application"} · {application.branchCode}</p><p>Guardian: {application.guardianName || "—"}</p><p>Contact: {application.phone}</p></div></section>
      <div className="site-print-facts"><p><b>Date of birth</b><span>{application.dateOfBirth ? new Date(application.dateOfBirth).toLocaleDateString("en-PK") : "—"}</span></p><p><b>Address</b><span>{application.address}, {application.city}</span></p><p><b>Previous education</b><span>{application.previousSchool ? `${application.previousSchool}${application.previousClass ? ` · ${application.previousClass}` : ""}${application.lastResult ? ` · ${application.lastResult}` : ""}` : "First admission / none"}</span></p><p><b>Status</b><span>{application.status}</span></p></div>
      <h2>Admission fee challan</h2>
      {challan ? <><div className="site-print-facts"><p><b>Challan no.</b><span>{challan.number}</span></p><p><b>Due date</b><span>{new Date(challan.dueDate).toLocaleDateString("en-PK")}</span></p></div><table><thead><tr><th>Fee head</th><th>Amount (PKR)</th></tr></thead><tbody>{challan.lines.map((line, index) => <tr key={`${line.head}-${index}`}><td>{line.head}</td><td>{line.amount.toLocaleString("en-PK")}</td></tr>)}</tbody><tfoot><tr><th>Total</th><th>{challan.amount.toLocaleString("en-PK")}</th></tr></tfoot></table>{challan.status === "awaiting-fee-setup" ? <p className="site-print-note">Fee amounts are awaiting school setup. This is not a payable challan yet; contact the admissions office.</p> : <p className="site-print-note">Please pay according to school office instructions. Keep this challan for your records.</p>}</> : <p>Fee challan is being prepared.</p>}
    </article>
  </main>;
}
