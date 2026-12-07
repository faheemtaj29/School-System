"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { canOpenPage } from "@/lib/access";
import { ReactNode, useEffect, useState } from "react";
import { AssistantPanel } from "@/components/AssistantPanel";
import {
  ApprovalIcon,
  MessageIcon,
  AccountingIcon,
  AttendanceIcon,
  BellIcon,
  CampusIcon,
  ChevronDownIcon,
  ClassesIcon,
  DashboardIcon,
  DistanceIcon,
  ExamsIcon,
  FeesIcon,
  GlobeIcon,
  HelpIcon,
  HrIcon,
  InventoryIcon,
  LogoutIcon,
  MenuIcon,
  NoticeIcon,
  PersonIcon,
  ReportsIcon,
  SearchIcon,
  SettingsIcon,
  StudentsIcon,
  SubjectsIcon,
  TeachersIcon,
} from "@/components/Icons";

type NavSubItem = { href: string; label: string };
type NavTree = {
  key: "accounting" | "inventory";
  sections: { label: string; items: NavSubItem[] }[];
};

type NavItem = {
  href: string;
  label: string;
  Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  roles?: string[];
  tree?: NavTree;
};

type NavGroup = { label: string; items: NavItem[] };

/** `roles` limits an entry; leaving it out means every signed-in role sees it. */
const navGroups: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", Icon: DashboardIcon },
      { href: "/history", label: "Activity History", Icon: ReportsIcon, roles: ["admin"] },
      { href: "/portal", label: "My Children", Icon: StudentsIcon, roles: ["parent"] },
      { href: "/portal", label: "My Profile", Icon: StudentsIcon, roles: ["student"] },
      { href: "/reports", label: "Reports & Print", Icon: ReportsIcon, roles: ["admin", "teacher", "student", "parent"] },
      { href: "/approvals", label: "Approvals", Icon: ApprovalIcon, roles: ["admin", "staff", "teacher"] },
      { href: "/messages", label: "Parent Messages", Icon: MessageIcon, roles: ["admin", "staff", "teacher"] },
    ],
  },
  {
    label: "Academics",
    items: [
      { href: "/students", label: "Students", Icon: StudentsIcon, roles: ["admin", "teacher"] },
      { href: "/classes", label: "Classes & Sections", Icon: ClassesIcon, roles: ["admin", "teacher"] },
      { href: "/subjects", label: "Subjects", Icon: SubjectsIcon, roles: ["admin", "teacher"] },
      { href: "/programs", label: "Programs", Icon: SubjectsIcon, roles: ["admin"] },
      { href: "/attendance", label: "Attendance", Icon: AttendanceIcon, roles: ["admin", "teacher"] },
      { href: "/homework", label: "Homework & Diary", Icon: SubjectsIcon, roles: ["admin", "teacher", "student", "parent"] },
      { href: "/exams", label: "Exams & Results", Icon: ExamsIcon, roles: ["admin", "teacher"] },
      { href: "/academics", label: "Academics (Syllabus & Papers)", Icon: SubjectsIcon, roles: ["admin", "teacher"] },
      { href: "/visual-lessons", label: "Interactive Lessons", Icon: SubjectsIcon, roles: ["admin", "teacher"] },
      { href: "/distance-learning", label: "Distance Learning", Icon: DistanceIcon },
    ],
  },
  {
    label: "People & HR",
    items: [
      { href: "/teachers", label: "Teachers", Icon: TeachersIcon, roles: ["admin"] },
      { href: "/teachers/me", label: "My Profile", Icon: PersonIcon, roles: ["teacher"] },
      { href: "/staff", label: "Campus Staff", Icon: PersonIcon, roles: ["admin"] },
      { href: "/hr", label: "HR & Payroll", Icon: HrIcon, roles: ["admin", "teacher", "staff"] },
    ],
  },
  {
    label: "Finance & Ops",
    items: [
      { href: "/fees", label: "Fee Vouchers", Icon: FeesIcon, roles: ["admin", "staff", "student", "parent"] },
      {
        href: "/accounting",
        label: "Accounting",
        Icon: AccountingIcon,
        roles: ["admin"],
        tree: {
          key: "accounting",
          sections: [
            {
              label: "Overview",
              items: [{ href: "/accounting?tab=overview&node=accounting-dashboard", label: "Dashboard" }],
            },
            {
              label: "Vouchers",
              items: [
                { href: "/accounting?tab=vouchers&type=payment&mode=cash_payment&node=cpv", label: "Cash Payment Voucher" },
                { href: "/accounting?tab=vouchers&type=payment&mode=bank_payment&node=bpv", label: "Bank Payment Voucher" },
                { href: "/accounting?tab=vouchers&type=receipt&mode=cash_receipt&node=crv", label: "Cash Receipt Voucher" },
                { href: "/accounting?tab=vouchers&type=receipt&mode=bank_receipt&node=brv", label: "Bank Receipt Voucher" },
                { href: "/accounting?tab=vouchers&type=journal&node=jv", label: "Journal Entry" },
                { href: "/accounting?tab=vouchers&type=contra&node=cv", label: "Contra Entry" },
                { href: "/accounting?tab=vouchers&type=payment&mode=expense&node=expv", label: "Expense Voucher" },
              ],
            },
            {
              label: "Ledgers",
              items: [
                { href: "/accounting?tab=coa&node=chart-of-accounts", label: "Chart of Accounts" },
                { href: "/accounting?tab=ledger&node=party-ledger", label: "Party Ledger" },
                { href: "/accounting?tab=ledger&node=general-ledger", label: "General Ledger" },
                { href: "/accounting?tab=daybook&mode=cash_book&node=cash-book", label: "Cash Book" },
                { href: "/accounting?tab=daybook&mode=bank_book&node=bank-book", label: "Bank Book" },
              ],
            },
            {
              label: "Reports",
              items: [
                { href: "/accounting?tab=trial&node=trial-balance", label: "Trial Balance" },
                { href: "/accounting?tab=pnl&node=income-statement", label: "Income Statement" },
                { href: "/accounting?tab=balance&node=balance-sheet", label: "Balance Sheet" },
                { href: "/accounting?tab=cashflow&node=cash-flow", label: "Cash Flow Statement" },
                { href: "/accounting?tab=equity&node=changes-in-equity", label: "Changes in Equity" },
                { href: "/accounting?tab=bank&node=bank-reconciliation", label: "Bank Reconciliation" },
                { href: "/accounting?tab=aging&node=aging", label: "Aging (Payables / Receivables)" },
                { href: "/accounting?tab=budget&node=budget", label: "Budget vs Actual" },
                { href: "/accounting?tab=overview&node=accounting-reports", label: "Accounting Reports" },
              ],
            },
          ],
        },
      },
      {
        href: "/inventory",
        label: "Inventory",
        Icon: InventoryIcon,
        roles: ["admin", "staff"],
        tree: {
          key: "inventory",
          sections: [
            {
              label: "Master",
              items: [
                { href: "/inventory?tab=vouchers&node=inventory-dashboard", label: "Dashboard" },
                { href: "/inventory?tab=products&node=products", label: "Products" },
                { href: "/inventory?tab=products&node=categories", label: "Categories" },
                { href: "/inventory?tab=products&node=warehouses", label: "Warehouses" },
              ],
            },
            {
              label: "Transactions",
              items: [
                { href: "/inventory?tab=vouchers&type=purchase&node=purchase", label: "Purchase" },
                { href: "/inventory?tab=vouchers&type=purchase_return&node=purchase-return", label: "Purchase Return" },
                { href: "/inventory?tab=vouchers&type=sales&node=sales", label: "Sales" },
                { href: "/inventory?tab=vouchers&type=sales_return&node=sales-return", label: "Sales Return" },
                { href: "/inventory?tab=vouchers&type=adjustment&node=stock-adjustment", label: "Stock Adjustment" },
                { href: "/inventory?tab=vouchers&type=transfer&node=stock-transfer", label: "Stock Transfer" },
              ],
            },
            {
              label: "Ledgers & Reports",
              items: [
                { href: "/inventory?tab=products&node=product-ledger", label: "Product Ledger" },
                { href: "/inventory?tab=vouchers&node=stock-ledger", label: "Stock Ledger" },
                { href: "/inventory?tab=vouchers&node=stock-movement", label: "Stock Movement" },
                { href: "/inventory?tab=products&node=barcode", label: "Barcode Generation" },
                { href: "/inventory?tab=vouchers&node=inventory-reports", label: "Inventory Reports" },
              ],
            },
          ],
        },
      },
      { href: "/campus", label: "Campus Ops", Icon: CampusIcon, roles: ["admin", "staff", "teacher"] },
      { href: "/frontdesk", label: "Front Desk", Icon: CampusIcon, roles: ["admin", "staff"] },
      { href: "/chat", label: "Live Chat", Icon: CampusIcon, roles: ["admin", "staff"] },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/website", label: "Website & Admissions", Icon: GlobeIcon, roles: ["admin"] },
      { href: "/careers-admin", label: "Careers & Vacancies", Icon: GlobeIcon, roles: ["admin"] },
      { href: "/notices", label: "Notices & Events", Icon: NoticeIcon },
      { href: "/settings", label: "Settings", Icon: SettingsIcon, roles: ["admin"] },
      { href: "/ai-control", label: "AI Control Center", Icon: HelpIcon, roles: ["admin"] },
      { href: "/release-history", label: "Release History", Icon: HelpIcon, roles: ["admin"] },
      { href: "/roles", label: "Roles & Logins", Icon: PersonIcon, roles: ["admin"] },
      { href: "/help", label: "Help & Guide", Icon: HelpIcon },
    ],
  },
];

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function AppShell({
  children,
  user,
}: {
  children: ReactNode;
  user: { name: string; email: string; role: string; accessRoleKey?: string; permissions?: string[] };
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [branches, setBranches] = useState<{ code: string; name: string }[]>([
    { code: "MAIN", name: "Main Campus" },
  ]);
  const [campus, setCampus] = useState("MAIN");
  const [academicYear, setAcademicYear] = useState("");
  const [school, setSchool] = useState<{ name: string; logoUrl: string | null }>({
    name: "",
    logoUrl: null,
  });
  const [expandedTrees, setExpandedTrees] = useState({ accounting: false, inventory: false });
  const currentRole = (user.role || "").toLowerCase();

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        canOpenPage(user.role, item.href, user.permissions, user.accessRoleKey) &&
        (user.accessRoleKey || !item.roles || item.roles.includes(currentRole))
      ).map((item) => user.accessRoleKey && item.href === "/website"
        ? { ...item, href: "/website?tab=leads", label: "Admissions Desk" }
        : item),
    }))
    .filter((group) => group.items.length);
  const searchResults = visibleGroups
    .flatMap((group) => group.items.flatMap((item) => [
      { href: item.href, label: item.label, group: group.label },
      ...(item.tree?.sections.flatMap((section) => section.items.map((sub) => ({
        href: sub.href, label: sub.label, group: section.label,
      }))) || []),
    ]))
    .filter((item) => `${item.label} ${item.group}`.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    .slice(0, 8);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setExpandedTrees((prev) => ({
      accounting: prev.accounting || pathname.startsWith("/accounting"),
      inventory: prev.inventory || pathname.startsWith("/inventory"),
    }));
  }, [pathname]);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        const list = d.settings?.branches;
        if (list?.length) {
          setBranches(list);
          const saved = typeof window !== "undefined" ? localStorage.getItem("sabaq_branch") : null;
          const def = saved || d.settings.defaultBranchCode || list[0].code;
          setCampus(def);
        }
        const year =
          d.activeSession?.name || d.settings?.academicYear || "";
        if (year) setAcademicYear(year);
        if (d.settings?.schoolName) {
          setSchool({ name: d.settings.schoolName, logoUrl: d.settings.logoUrl || null });
        }
      })
      .catch(() => {});
  }, []);

  function switchCampus(code: string) {
    setCampus(code);
    if (typeof window !== "undefined") localStorage.setItem("sabaq_branch", code);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function hrefActive(href: string) {
    const [path, rawQuery = ""] = href.split("?");
    if (!(pathname === path || pathname.startsWith(`${path}/`))) return false;
    if (!rawQuery) return pathname === path;
    const qp = new URLSearchParams(rawQuery);
    for (const [key, value] of qp.entries()) {
      if (searchParams.get(key) !== value) return false;
    }
    return true;
  }

  function renderTree(item: NavItem) {
    if (!item.tree) return null;
    const isExpanded = expandedTrees[item.tree.key];
    const isActive =
      pathname === item.href ||
      pathname.startsWith(`${item.href}/`) ||
      item.tree.sections.some((section) => section.items.some((sub) => hrefActive(sub.href)));

    return (
      <div className="nav-tree-wrap" key={item.href}>
        <button
          type="button"
          className={`nav-item nav-tree-btn${isActive ? " active" : ""}`}
          aria-expanded={isExpanded}
          onClick={() =>
            setExpandedTrees((prev) => ({
              ...prev,
              [item.tree!.key]: !prev[item.tree!.key],
            }))
          }
        >
          <item.Icon />
          <span>{item.label}</span>
          <ChevronDownIcon className={`tree-caret${isExpanded ? " open" : ""}`} />
        </button>
        {isExpanded ? (
          <div className="nav-subtree">
            {item.tree.sections.map((section) => (
              <div className="nav-subsection" key={section.label}>
                <div className="nav-sublabel">{section.label}</div>
                {section.items.map((sub) => (
                  <Link
                    key={sub.href}
                    href={sub.href}
                    className={`nav-subitem${hrefActive(sub.href) ? " active" : ""}`}
                    onClick={() => setOpen(false)}
                  >
                    {sub.label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="app" data-section={pathname.split("/")[1] || "dashboard"} data-role={currentRole}>
      <aside className={`sidebar${open ? " open" : ""}`}>
        <div className="brand">
          <div className={`brand-badge${school.logoUrl ? " has-logo" : ""}`}>
            {school.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={school.logoUrl} alt="" />
            ) : (
              school.name.slice(0, 1).toUpperCase()
            )}
          </div>
          <div className="brand-text">
            {school.name}
            <small>MANAGEMENT SYSTEM</small>
          </div>
        </div>

        <div className="nav-scroll">
          {visibleGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <h2 className="nav-label">{group.label}</h2>
              {group.items.map((item) => {
                if (item.tree) return renderTree(item);
                const active = hrefActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`nav-item${active ? " active" : ""}`}
                    onClick={() => setOpen(false)}
                  >
                    <item.Icon />
                    <span className="nav-item-text">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </div>

        <div className="sidebar-foot">
          <div className="avatar">{initials(user.name)}</div>
          <Link href="/account" className="who-link" title="My account · change password">
            <div className="who">{user.name}</div>
            <div className="role">{user.accessRoleKey?.replace(/_/g, " ") || user.role} · my account</div>
          </Link>
          <button type="button" className="logout-btn" onClick={logout} title="Sign out">
            <LogoutIcon />
          </button>
        </div>
      </aside>

      <div className="main">
        <div className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              type="button"
              className="menu-btn"
              aria-label={open ? "Close navigation" : "Open navigation"}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              <MenuIcon />
            </button>
            <div className="search admin-search">
              <SearchIcon />
              <input
                aria-label="Find a page"
                placeholder="Find a page…"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setSearchQuery("");
                  if (event.key === "Enter" && searchResults.length) {
                    router.push(searchResults[0].href);
                    setSearchQuery("");
                  }
                }}
              />
              {searchQuery.trim() ? (
                <div className="admin-search-results">
                  {searchResults.length ? searchResults.map((result) => (
                    <Link key={result.href} href={result.href} onClick={() => setSearchQuery("")}>
                      <span>{result.label}</span><small>{result.group}</small>
                    </Link>
                  )) : <div className="admin-search-empty">No matching page</div>}
                </div>
              ) : null}
            </div>
          </div>
          <div className="topbar-right">
            {!user.accessRoleKey && ["admin", "staff", "teacher"].includes(currentRole) ? (
              <Link href="/approvals" className="icon-btn" aria-label="Open approvals" title="Approvals">
                <BellIcon />
              </Link>
            ) : null}
            <div className="term-pill">
              SESSION <b>{academicYear || "—"}</b>
            </div>
            <div className="campus-switch" style={{ padding: 0, overflow: "hidden" }}>
              <select
                aria-label="Campus"
                value={campus}
                onChange={(e) => switchCampus(e.target.value)}
                style={{
                  border: 0,
                  background: "transparent",
                  font: "inherit",
                  padding: "8px 28px 8px 12px",
                  cursor: "pointer",
                  color: "inherit",
                  appearance: "none",
                  minWidth: 120,
                }}
              >
                {branches.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.name}
                  </option>
                ))}
              </select>
              <ChevronDownIcon style={{ width: 13, height: 13, position: "absolute", right: 10, pointerEvents: "none" }} />
            </div>
          </div>
        </div>

        <div className="content">{children}</div>
      </div>
      {["admin", "staff", "teacher", "student"].includes(currentRole) ? <AssistantPanel key={user.email + currentRole} role={currentRole} account={user.email} /> : null}

      <div
        className={`sidebar-overlay${open ? " open" : ""}`}
        onClick={() => setOpen(false)}
      />
    </div>
  );
}
