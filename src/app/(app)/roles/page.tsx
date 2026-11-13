"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Field, Hero, Panel, inputClass } from "@/components/ui";

type Role = { key: string; name: string; permissions: string[]; isDefault: boolean; isActive: boolean };
type StaffLogin = { _id: string; name: string; email: string; accessRoleKey: string; isActive: boolean };
type Data = { roles: Role[]; users: StaffLogin[]; permissions: string[] };
const emptyRole: Role = { key: "", name: "", permissions: ["workspace.read"], isDefault: false, isActive: true };

export default function RolesPage() {
  const [data, setData] = useState<Data | null>(null);
  const [role, setRole] = useState<Role>(emptyRole);
  const [user, setUser] = useState({ name: "", email: "", password: "", accessRoleKey: "" });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch("/api/access-roles", { cache: "no-store" });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Could not load roles");
    setData(body);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load().catch((cause: Error) => setError(cause.message)); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function submit(payload: Record<string, unknown>, success: string) {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/access-roles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not save");
      await load();
      setMessage(success);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save"); }
    finally { setBusy(false); }
  }

  async function saveRole(event: FormEvent) {
    event.preventDefault();
    await submit({ kind: "role", key: role.key || undefined, name: role.name, permissions: role.permissions, isActive: role.isActive }, "Role permissions saved. Changes take effect on the next request.");
  }

  async function createUser(event: FormEvent) {
    event.preventDefault();
    await submit({ kind: "user", ...user }, "Login created. Give the password directly to the staff member.");
    setUser((previous) => ({ ...previous, name: "", email: "", password: "" }));
  }

  return <>
    <Hero title="Roles & Logins" subtitle="The school owner controls staff access to accounts, admissions, student records and fees." />
    {error ? <div className="alert err">{error}</div> : null}
    {message ? <div className="alert ok">{message}</div> : null}
    {!data ? <Panel title="Access control"><p>{error || "Loading roles…"}</p></Panel> : <>
      <div className="grid-2">
        <Panel title="Role permissions" meta={`${data.roles.length} ROLES`}>
          <div className="chips" style={{ marginBottom: 16 }}>
            <button type="button" className={!role.key ? "filter-chip active" : "filter-chip"} onClick={() => setRole({ ...emptyRole })}>New role</button>
            {data.roles.map((item) => <button key={item.key} type="button" className={role.key === item.key ? "filter-chip active" : "filter-chip"} onClick={() => setRole({ ...item })}>{item.name}</button>)}
          </div>
          <form onSubmit={saveRole} className="stack">
            <Field label="Role name" required><input className={inputClass} value={role.name} onChange={(event) => setRole({ ...role, name: event.target.value })} required minLength={3} /></Field>
            {role.key ? <p className="muted small">Role key: {role.key}{role.isDefault ? " · default role" : ""}</p> : <p className="muted small">A role key is generated from the name.</p>}
            <div className="form-section-title">Access</div>
            {data.permissions.map((permission) => <label key={permission} style={{ display: "flex", alignItems: "center", gap: 10, padding: "4px 0" }}>
              <input type="checkbox" checked={role.permissions.includes(permission)} onChange={(event) => setRole({ ...role, permissions: event.target.checked ? [...role.permissions, permission] : role.permissions.filter((value) => value !== permission) })} />
              <span>{permission.replace(".", " · ")}</span>
            </label>)}
            <label style={{ display: "flex", gap: 10, alignItems: "center" }}><input type="checkbox" checked={role.isActive} onChange={(event) => setRole({ ...role, isActive: event.target.checked })} /> Active role</label>
            <button className="btn-dark" type="submit" disabled={busy}>Save role</button>
          </form>
        </Panel>
        <Panel title="Create staff login" meta="OWNER ONLY">
          <p className="muted small">Each Accounts, Admissions or Front Desk member signs in with their own email and password. Passwords are stored as hashes in the database.</p>
          <form onSubmit={createUser} className="stack">
            <Field label="Full name" required><input className={inputClass} value={user.name} onChange={(event) => setUser({ ...user, name: event.target.value })} required minLength={2} /></Field>
            <Field label="Email" required><input className={inputClass} type="email" value={user.email} onChange={(event) => setUser({ ...user, email: event.target.value })} required /></Field>
            <Field label="Password (10+ characters)" required><input className={inputClass} type="password" autoComplete="new-password" value={user.password} onChange={(event) => setUser({ ...user, password: event.target.value })} required minLength={10} /></Field>
            <Field label="Role" required><select className={inputClass} value={user.accessRoleKey} onChange={(event) => setUser({ ...user, accessRoleKey: event.target.value })} required><option value="">Select role</option>{data.roles.filter((item) => item.isActive).map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}</select></Field>
            <button className="btn-dark" type="submit" disabled={busy}>Create login</button>
          </form>
        </Panel>
      </div>
      <Panel title="Staff access" meta={`${data.users.length} LOGINS`}>
        {!data.users.length ? <p className="muted">No role-specific staff logins yet.</p> : <div className="table-scroll"><table className="reg"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>
          {data.users.map((member) => <tr key={member._id}><td>{member.name}</td><td>{member.email}</td><td><select className={inputClass} value={member.accessRoleKey} onChange={(event) => void submit({ kind: "assign", userId: member._id, accessRoleKey: event.target.value, isActive: member.isActive }, "Staff role updated.")} disabled={busy}>{data.roles.filter((item) => item.isActive || item.key === member.accessRoleKey).map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}</select></td><td>{member.isActive ? "Active" : "Inactive"}</td><td><button className="link-btn" type="button" disabled={busy} onClick={() => void submit({ kind: "assign", userId: member._id, accessRoleKey: member.accessRoleKey, isActive: !member.isActive }, member.isActive ? "Login disabled." : "Login enabled.")}>{member.isActive ? "Disable" : "Enable"}</button></td></tr>)}
        </tbody></table></div>}
      </Panel>
    </>}
  </>;
}
