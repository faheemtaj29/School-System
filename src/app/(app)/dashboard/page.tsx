"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Panel, EmptyState } from "@/components/ui";
import {
  AlertIcon,
  CheckCalendarIcon,
  ExamsIcon,
  FeesIcon,
  PersonIcon,
  StudentsIcon,
} from "@/components/Icons";
import {
  formatCompact,
} from "@/lib/types";
import { canOpenPage } from "@/lib/access";
import {
  StudentDashboard,
  TeacherDashboard,
  StaffDashboard,
  UnlinkedNotice,
  type StudentData,
  type TeacherData,
  type StaffData,
} from "./RoleDashboards";

type Stats = {
  students: number;
  teachers: number;
  classes: number;
  subjects: number;
  exams: number;
  upcomingExamCount: number;
  attendanceToday: number | null;
  fees: {
    billed: number;
    collected: number;
    pending: number;
    overdue: number;
    overdueCount: number;
  };
};

type Charts = {
  attendanceTrend: { date: string; label: string; rate: number; present: number; total: number }[];
  avgAttendance: number;
  feeTrend?: { month: string; label: string; billed: number; collected: number }[];
  classStrength: { label: string; count: number }[];
};

type Attention = {
  absentCount: number;
  absentStudents: { _id: string; name: string; className: string }[];
  unmarkedClasses: number;
  defaulters: { _id: string; name: string; admissionNo: string; due: number; vouchers: number }[];
  pendingLeaves: number;
  pendingApprovals: number;
  lowStock: number;
  newAdmissions: number;
};

function FeeTrendChart({ data }: { data: NonNullable<Charts["feeTrend"]> }) {
  const max = Math.max(...data.map((d) => Math.max(d.billed, d.collected)), 1);
  if (!data.some((d) => d.billed || d.collected)) {
    return <EmptyState message="Issue fee vouchers to see monthly billing and collection." />;
  }
  return (
    <>
      <div className="bar-chart fee-trend">
        {data.map((d) => (
          <div className="bar-col" key={d.month} title={`${d.label}: billed ${formatCompact(d.billed)}, collected ${formatCompact(d.collected)}`}>
            <div className="bar-val">{formatCompact(d.collected)}</div>
            <div className="fee-pair">
              <div className="fee-bar billed" style={{ height: `${Math.max((d.billed / max) * 100, 3)}%` }} />
              <div className="fee-bar collected" style={{ height: `${Math.max((d.collected / max) * 100, 3)}%` }} />
            </div>
            <div className="bar-label">{d.label}</div>
          </div>
        ))}
      </div>
      <div className="legend fee-legend">
        <div><span className="dot-sq" style={{ background: "#cfd6cc" }} />Billed</div>
        <div><span className="dot-sq" style={{ background: "var(--jade)" }} />Collected</div>
      </div>
    </>
  );
}

function NeedsAttention({ data, role }: { data: Attention; role: string }) {
  const rows = [
    {
      show: data.newAdmissions > 0,
      href: "/website?tab=leads",
      tone: "amber",
      text: `${data.newAdmissions} new admission application${data.newAdmissions === 1 ? "" : "s"}`,
      detail: "Review applications in Website.",
    },
    {
      show: data.absentCount > 0,
      href: "/attendance",
      tone: "red",
      text: `${data.absentCount} student${data.absentCount === 1 ? "" : "s"} absent today`,
      detail: data.absentStudents.map((s) => `${s.name}${s.className ? ` (${s.className})` : ""}`).join(", ") +
        (data.absentCount > data.absentStudents.length ? ` +${data.absentCount - data.absentStudents.length} more` : ""),
    },
    {
      show: data.unmarkedClasses > 0,
      href: "/attendance",
      tone: "amber",
      text: `${data.unmarkedClasses} class${data.unmarkedClasses === 1 ? "" : "es"} without attendance today`,
      detail: "Mark attendance so parents can be told about absences.",
    },
    {
      show: data.pendingLeaves > 0,
      href: "/hr",
      tone: "amber",
      text: `${data.pendingLeaves} leave request${data.pendingLeaves === 1 ? "" : "s"} waiting`,
      detail: "Approve or reject in HR & Payroll.",
    },
    {
      show: data.pendingApprovals > 0,
      href: "/approvals",
      tone: "amber",
      text: `${data.pendingApprovals} approval${data.pendingApprovals === 1 ? "" : "s"} waiting for a decision`,
      detail: "",
    },
    {
      show: data.lowStock > 0,
      href: "/inventory",
      tone: "amber",
      text: `${data.lowStock} store item${data.lowStock === 1 ? "" : "s"} at or below reorder level`,
      detail: "Raise a purchase before they run out.",
    },
  ].filter((r) => r.show && canOpenPage(role, r.href));
  const defaulters = canOpenPage(role, "/fees") ? data.defaulters : [];

  if (!rows.length && !defaulters.length) {
    return <div className="attn-clear">All clear — nothing needs attention right now.</div>;
  }
  return (
    <div className="attn-list">
      {rows.map((r) => (
        <Link key={r.text} href={r.href} className={`attn-row ${r.tone}`}>
          <span className="attn-dot" />
          <div>
            <div className="attn-text">{r.text}</div>
            {r.detail ? <div className="attn-detail">{r.detail}</div> : null}
          </div>
        </Link>
      ))}
      {defaulters.length ? (
        <div className="attn-sub">
          <div className="attn-sub-title">Highest overdue fees</div>
          {defaulters.map((d) => (
            <Link key={d._id} href={`/students/${d._id}`} className="deadline-row">
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{d.name}</div>
                <div style={{ fontSize: 11, color: "var(--text-dim)" }}>
                  {d.admissionNo} · {d.vouchers} voucher{d.vouchers === 1 ? "" : "s"}
                </div>
              </div>
              <div className="num" style={{ color: "var(--red)" }}>{formatCompact(d.due)}</div>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function TrendChart({ data }: { data: Charts["attendanceTrend"] }) {
  const w = 560;
  const h = 160;
  const pad = 12;
  const points = data.map((d, i) => {
    const x = data.length <= 1 ? w / 2 : (i / (data.length - 1)) * (w - pad * 2) + pad;
    const y = h - pad - (d.rate / 100) * (h - pad * 2);
    return { x, y, ...d };
  });
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  const area =
    points.length > 0
      ? `${line} L${points[points.length - 1].x},${h} L${points[0].x},${h} Z`
      : "";

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="160" preserveAspectRatio="none">
        <defs>
          <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g stroke="var(--line)" strokeWidth="1">
          <line x1="0" y1="20" x2={w} y2="20" />
          <line x1="0" y1="60" x2={w} y2="60" />
          <line x1="0" y1="100" x2={w} y2="100" />
          <line x1="0" y1="140" x2={w} y2="140" />
        </g>
        {area ? <path d={area} fill="url(#areaFill)" /> : null}
        {line ? (
          <path d={line} fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" />
        ) : null}
        {points.map((p) => (
          <circle key={p.date} cx={p.x} cy={p.y} r="4" fill="var(--primary)" stroke="var(--card)" strokeWidth="2" />
        ))}
      </svg>
      <div className="chart-labels">
        {data.map((d) => (
          <span key={d.date}>{d.label}</span>
        ))}
      </div>
    </div>
  );
}

function BarChart({ data }: { data: Charts["classStrength"] }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  if (!data.length) return <EmptyState message="Add students to see class strength." />;
  return (
    <div className="bar-chart">
      {data.map((d) => (
        <div className="bar-col" key={d.label}>
          <div className="bar-val">{d.count}</div>
          <div className="bar-fill" style={{ height: `${Math.max((d.count / max) * 100, 6)}%` }} />
          <div className="bar-label">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

type RecentStudent = {
  _id: string;
  firstName: string;
  lastName: string;
  admissionNo: string;
  createdAt?: string;
  classId?: { name: string; section: string } | string;
};

type UpcomingExam = {
  _id: string;
  date: string;
  examType?: string;
  classId?: { name: string; section: string } | string;
  subjectId?: { name: string; code?: string } | string;
};

type RoleData =
  | ({ role: "teacher"; linked: boolean } & Partial<TeacherData>)
  | ({ role: "student" | "parent"; linked: boolean } & Partial<StudentData>)
  | { role: "access"; linked: boolean; name: string; accessRoleKey: string; permissions: string[] }
  | { role: "admin" | "staff"; linked: boolean };

export default function DashboardPage() {
  const [role, setRole] = useState<RoleData | null>(null);
  // The active academic session (same as the top bar), not the calendar year.
  const [sessionName, setSessionName] = useState("");
  useEffect(() => {
    fetch("/api/sessions")
      .then((r) => r.json())
      .then((d) => setSessionName(d.active?.name || ""))
      .catch(() => {});
  }, []);
  const [stats, setStats] = useState<Stats | null>(null);
  const [charts, setCharts] = useState<Charts | null>(null);
  const [attention, setAttention] = useState<Attention | null>(null);
  const [recentStudents, setRecentStudents] = useState<RecentStudent[]>([]);
  const [upcomingExams, setUpcomingExams] = useState<UpcomingExam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const response = await fetch("/api/dashboard", { cache: "no-store" });
      if (!response.ok) throw new Error("Dashboard data could not be loaded.");
      const data = await response.json();
      setRole(data);
      setStats(data.stats ?? null);
      setCharts(data.charts ?? null);
      setAttention(data.attention ?? null);
      setRecentStudents(data.recentStudents ?? []);
      setUpcomingExams(data.upcomingExams ?? []);
      setUpdatedAt(new Date());
    } catch {
      setError("Dashboard data could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshDashboard = async () => {
    setLoading(true);
    setError("");
    await loadDashboard();
  };

  useEffect(() => {
    fetch("/api/dashboard", { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("Dashboard data could not be loaded.");
        return response.json();
      })
      .then((data) => {
        setRole(data);
        setStats(data.stats ?? null);
        setCharts(data.charts ?? null);
        setAttention(data.attention ?? null);
        setRecentStudents(data.recentStudents ?? []);
        setUpcomingExams(data.upcomingExams ?? []);
        setUpdatedAt(new Date());
      })
      .catch(() => setError("Dashboard data could not be loaded. Please try again."))
      .finally(() => setLoading(false));
  }, []);

  const fees = stats?.fees;
  const collectedPct =
    fees && fees.billed > 0 ? Math.round((fees.collected / fees.billed) * 100) : 0;
  const pendingPct =
    fees && fees.billed > 0 ? Math.round((Math.max(0, fees.pending - fees.overdue) / fees.billed) * 100) : 0;
  const overduePct =
    fees && fees.billed > 0 ? Math.round((fees.overdue / fees.billed) * 100) : 0;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const kpis = useMemo(
    () => [
      { cls: "c1", icon: <StudentsIcon />, tag: "Total Students", value: stats?.students ?? "—", href: "/students", trend: null as string | null },
      { cls: "c2", icon: <PersonIcon />, tag: "Teaching Staff", value: stats?.teachers ?? "—", href: "/teachers", trend: null },
      {
        cls: "c3",
        icon: <CheckCalendarIcon />,
        tag: "Today's Attendance",
        value: stats?.attendanceToday != null ? `${stats.attendanceToday}%` : "—",
        href: "/attendance",
        trend: charts?.avgAttendance ? `avg ${charts.avgAttendance}%` : null,
      },
      { cls: "c4", icon: <FeesIcon />, tag: "Fee Collected", value: fees ? formatCompact(fees.collected) : "—", href: "/fees", trend: fees ? `${collectedPct}%` : null },
      { cls: "c5", icon: <AlertIcon />, tag: "Fee Overdue", value: fees ? formatCompact(fees.overdue) : "—", href: "/fees", trend: fees?.overdueCount ? `${fees.overdueCount} due` : null },
      { cls: "c6", icon: <ExamsIcon />, tag: "Upcoming Exams", value: stats?.upcomingExamCount ?? "—", href: "/exams", trend: null },
    ],
    [stats, fees, charts, collectedPct]
  );

  if (!role && loading) return <Panel title="Loading dashboard"><p className="dashboard-state">Loading current school data…</p></Panel>;
  if (!role && error) return <Panel title="Dashboard unavailable"><p className="dashboard-state">{error}</p><button type="button" className="btn-primary" onClick={() => refreshDashboard()}>Try again</button></Panel>;

  if (role?.role === "teacher") {
    if (!role.linked) return <UnlinkedNotice role="teacher" />;
    return <TeacherDashboard data={role as unknown as TeacherData} />;
  }
  if (role?.role === "student" || role?.role === "parent") {
    if (!role.linked) return <UnlinkedNotice role={role.role} />;
    return <StudentDashboard data={role as unknown as StudentData} />;
  }
  if (role?.role === "staff") {
    if (!role.linked) return <UnlinkedNotice role="staff" />;
    return <StaffDashboard data={role as unknown as StaffData} />;
  }
  if (role?.role === "access") {
    const modules = [
      { permission: "accounting.read", href: "/accounting", label: "Accounting", detail: "Vouchers, ledgers and statements" },
      { permission: "admissions.read", href: "/website?tab=leads", label: "Admissions", detail: "Applications and applicant verification" },
      { permission: "students.read", href: "/students", label: "Students", detail: "Student register and profiles" },
      { permission: "fees.read", href: "/fees", label: "Fees", detail: "Challans and collections" },
    ].filter((item) => role.permissions.includes(item.permission));
    return <>
      <div className="hero page-hero"><div><h1>{greeting}, {role.name}</h1><p>{role.accessRoleKey.replace(/_/g, " ")} workspace</p></div></div>
      <div className="grid-2">
        {modules.map((item) => <Panel key={item.href} title={item.label}><p className="muted">{item.detail}</p><Link className="btn-dark" href={item.href}>Open {item.label}</Link></Panel>)}
      </div>
    </>;
  }

  return (
    <>
      <div className="hero dashboard-hero">
        <div className="hero-text">
          <h1>{greeting}</h1>
          <div className="sub">
            All-in-one campus command center
            {sessionName ? <span className="live">SESSION {sessionName}</span> : null}
          </div>
        </div>
        <div className="dashboard-actions">
            <>
              <Link href="/students" className="btn-primary">
                New Admission
              </Link>
              <Link
                href="/reports"
                className="btn-primary"
                style={{ background: "rgba(255,255,255,.18)", color: "#fff", boxShadow: "none" }}
              >
                Reports & Print
              </Link>
              <Link
                href="/exams?tab=results"
                className="btn-primary"
                style={{ background: "rgba(255,255,255,.18)", color: "#fff", boxShadow: "none" }}
              >
                Result Cards
              </Link>
              <Link
                href="/help"
                className="btn-primary"
                style={{ background: "rgba(255,255,255,.12)", color: "#fff", boxShadow: "none" }}
              >
                ? Help Guide
              </Link>
            </>
          <button type="button" className="dashboard-refresh" onClick={() => refreshDashboard()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh data"}
          </button>
        </div>
      </div>

      {error ? <div className="alert err" role="alert">{error} <button type="button" className="link-btn" onClick={() => refreshDashboard()}>Retry</button></div> : null}
      {updatedAt ? <p className="dashboard-updated">Updated {updatedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</p> : null}

      {role?.role === "admin" ? (
        <section className="dashboard-workspaces" aria-label="Admin workspaces">
          {[
            { href: "/fees", title: "Fees", detail: "Billing and receipts" },
            { href: "/exams", title: "Exams", detail: "Date sheets and marks" },
            { href: "/inventory", title: "Inventory", detail: "Products and stock" },
            { href: "/hr", title: "Payroll", detail: "Staff and payslips" },
            { href: "/accounting", title: "Accounting", detail: "Vouchers and reports" },
          ].map((workspace) => (
            <Link key={workspace.href} href={workspace.href} className="dashboard-workspace">
              <strong>{workspace.title}</strong>
              <span>{workspace.detail}</span>
            </Link>
          ))}
        </section>
      ) : null}

      <div className="kpi-row colorful">
        {kpis.map((k) => (
          <Link key={k.tag} href={k.href} className={`kpi ${k.cls}`}>
            <div className="kpi-top">
              <div className="kpi-ico">{k.icon}</div>
              {k.trend ? (
                <span className={`trend ${k.cls === "c5" ? "down" : "up"}`}>{k.trend}</span>
              ) : null}
            </div>
            <div className="tag">{k.tag}</div>
            <div className="num">{k.value}</div>
          </Link>
        ))}
      </div>

      <div className="grid-2">
        <div>
          {attention ? (
            <Panel title="Needs Attention" meta="TODAY">
              <NeedsAttention data={attention} role={role?.role ?? ""} />
            </Panel>
          ) : null}

          <Panel title="Fee Trend" meta="BILLED VS COLLECTED · 6 MONTHS">
            <FeeTrendChart data={charts?.feeTrend ?? []} />
          </Panel>

          <Panel title="Attendance Trend" meta={`LAST 7 DAYS · AVG ${charts?.avgAttendance ?? 0}%`}>
            <TrendChart data={charts?.attendanceTrend ?? []} />
          </Panel>

          <Panel title="Class Strength" meta="TOP SECTIONS">
            <BarChart data={charts?.classStrength ?? []} />
          </Panel>

          <Panel title="Operations Snapshot">
            <div className="pay-stat-row" style={{ marginTop: 4 }}>
              <div className="pay-stat"><div className="tag">Classes</div><div className="num">{stats?.classes ?? 0}</div></div>
              <div className="pay-stat"><div className="tag">Subjects</div><div className="num">{stats?.subjects ?? 0}</div></div>
              <div className="pay-stat"><div className="tag">Total Exams</div><div className="num">{stats?.exams ?? 0}</div></div>
              <div className="pay-stat"><div className="tag">Upcoming Exams</div><div className="num">{stats?.upcomingExamCount ?? 0}</div></div>
            </div>
          </Panel>
        </div>

        <div>
          <Panel title="Fee Collection">
            <div className="ring-wrap">
              <div className="ring">
                <svg viewBox="0 0 36 36" width="126" height="126">
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="#F0F2ED" strokeWidth="4" />
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="#157A5C" strokeWidth="4" strokeDasharray={`${collectedPct} 100`} strokeLinecap="round" transform="rotate(-90 18 18)" />
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="#E8992E" strokeWidth="4" strokeDasharray={`${pendingPct} 100`} strokeDashoffset={-collectedPct} strokeLinecap="round" transform="rotate(-90 18 18)" />
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="#D6483D" strokeWidth="4" strokeDasharray={`${overduePct} 100`} strokeDashoffset={-(collectedPct + pendingPct)} strokeLinecap="round" transform="rotate(-90 18 18)" />
                </svg>
                <div className="ring-inner">
                  <b>{collectedPct}%</b>
                  <span>COLLECTED</span>
                </div>
              </div>
              <div className="legend">
                <div><span className="dot-sq" style={{ background: "var(--jade)" }} />Collected<span className="amt">{formatCompact(fees?.collected ?? 0)}</span></div>
                <div><span className="dot-sq" style={{ background: "var(--saffron)" }} />Pending<span className="amt">{formatCompact(fees?.pending ?? 0)}</span></div>
                <div><span className="dot-sq" style={{ background: "var(--red)" }} />Overdue<span className="amt">{formatCompact(fees?.overdue ?? 0)}</span></div>
              </div>
            </div>
          </Panel>

          <Panel title="Fee KPI Summary">
            <div className="deadline-row"><div className="dname">Total Billed</div><div className="num">{formatCompact(fees?.billed ?? 0)}</div></div>
            <div className="deadline-row"><div className="dname">Collected</div><div className="num" style={{ color: "var(--jade-dark)" }}>{formatCompact(fees?.collected ?? 0)}</div></div>
            <div className="deadline-row"><div className="dname">Pending</div><div className="num" style={{ color: "#96650f" }}>{formatCompact(fees?.pending ?? 0)}</div></div>
            <div className="deadline-row"><div className="dname">Overdue</div><div className="num" style={{ color: "var(--red)" }}>{formatCompact(fees?.overdue ?? 0)}</div></div>
            <div className="deadline-row"><div className="dname">Overdue Vouchers</div><div className="num">{fees?.overdueCount ?? 0}</div></div>
          </Panel>

          {/* Recent Admissions */}
          <Panel title="Recent Admissions" meta="LATEST 5 STUDENTS">
            {recentStudents.length === 0 ? (
              <div style={{ padding: "12px 0", color: "var(--text-dim)", fontSize: 13 }}>No students enrolled yet.</div>
            ) : (
              <div>
                {recentStudents.map((s) => {
                  const cls = typeof s.classId === "object" && s.classId
                    ? `${s.classId.name}-${s.classId.section}`
                    : "";
                  return (
                    <div key={s._id} className="deadline-row" style={{ alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{
                          width: 32, height: 32, borderRadius: "50%",
                          background: "var(--primary)", color: "#fff",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: 12, fontWeight: 700, flexShrink: 0,
                        }}>
                          {`${s.firstName?.[0] ?? ""}${s.lastName?.[0] ?? ""}`.toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{s.firstName} {s.lastName}</div>
                          <div style={{ fontSize: 11, color: "var(--text-dim)" }}>{s.admissionNo}{cls ? ` · ${cls}` : ""}</div>
                        </div>
                      </div>
                      <Link href={`/students/${s._id}`} className="link-btn" style={{ fontSize: 12 }}>View</Link>
                    </div>
                  );
                })}
                <div style={{ marginTop: 12, textAlign: "right" }}>
                  <Link href="/students" className="link-btn" style={{ fontSize: 12 }}>All students →</Link>
                </div>
              </div>
            )}
          </Panel>

          {/* Upcoming Exams */}
          {upcomingExams.length > 0 ? (
            <Panel title="Upcoming Exams" meta={`${upcomingExams.length} SCHEDULED`}>
              {upcomingExams.map((e) => {
                const cls = typeof e.classId === "object" && e.classId ? `${e.classId.name}-${e.classId.section}` : "";
                const subj = typeof e.subjectId === "object" && e.subjectId ? e.subjectId.name : "";
                return (
                  <div key={e._id} className="deadline-row">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{subj || e.examType || "Exam"}</div>
                      <div style={{ fontSize: 11, color: "var(--text-dim)" }}>{cls}{cls && e.examType ? ` · ${e.examType}` : e.examType}</div>
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: "var(--primary)" }}>
                      {new Date(e.date).toLocaleDateString("en-PK", { day: "numeric", month: "short" })}
                    </div>
                  </div>
                );
              })}
            </Panel>
          ) : null}
        </div>
      </div>
    </>
  );
}
