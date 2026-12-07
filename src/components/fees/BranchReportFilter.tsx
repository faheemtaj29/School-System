"use client";

import { useEffect, useState } from "react";
import { inputClass } from "@/components/ui";

export function BranchReportFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [branches, setBranches] = useState<{ code: string; name: string }[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/settings", { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error("Could not load branches.");
        const data = await response.json();
        if (!controller.signal.aborted) setBranches(data.settings?.branches || []);
      })
      .catch(() => { if (!controller.signal.aborted) setError("Branch list unavailable."); });
    return () => controller.abort();
  }, []);

  return (
    <label>Branch{" "}
      <select className={inputClass} value={value} onChange={event => onChange(event.target.value)}>
        <option value="">All branches</option>
        {branches.map(branch => <option key={branch.code} value={branch.code}>{branch.name}</option>)}
      </select>
      {error ? <small role="status">{error}</small> : null}
    </label>
  );
}
