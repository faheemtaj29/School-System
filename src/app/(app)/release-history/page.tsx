"use client";

import { useEffect, useState } from "react";
import { EmptyState, Hero, Panel } from "@/components/ui";

type Release = {
  version: string;
  publishedAt: string;
  feature: string;
  bugFixes: string[];
};

type Data = {
  installedVersion: string;
  latestVersion: string | null;
  releases: Release[];
};

function prettyDate(value: string) {
  try {
    return new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return value;
  }
}

export default function ReleaseHistoryPage() {
  const [data, setData] = useState<Data>();
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/settings/releases")
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Could not load release history");
        setData(body);
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : "Could not load release history"));
  }, []);

  return (
    <>
      <Hero title="Release history" subtitle="Every published version, its new feature and its bug fixes." />
      {error ? <p role="alert" className="alert err">{error}</p> : null}
      {!data ? (
        <p>Loading release history…</p>
      ) : (
        <>
          <Panel title="Installed version" exportable={false}>
            <p>
              <strong>{data.installedVersion}</strong>
              {data.latestVersion && data.installedVersion !== data.latestVersion ? (
                <span className="muted"> — latest published is {data.latestVersion}</span>
              ) : (
                <span className="muted"> — up to date</span>
              )}
            </p>
          </Panel>
          <Panel title="Published releases" meta={`${data.releases.length} VERSIONS`} exportable={false}>
            {data.releases.length ? (
              <div className="table-scroll">
                <table className="reg">
                  <thead>
                    <tr>
                      <th>Version</th>
                      <th>Published</th>
                      <th>New feature</th>
                      <th>Bug fixes / notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.releases.map((release) => (
                      <tr key={release.version}>
                        <td><strong>{release.version}</strong></td>
                        <td>{prettyDate(release.publishedAt)}</td>
                        <td>{release.feature}</td>
                        <td>{release.bugFixes.join("; ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState message="No release history is available." />
            )}
          </Panel>
        </>
      )}
    </>
  );
}
