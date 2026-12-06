<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Repo navigation

Start module investigations with the [system map](SYSTEM-MAP.md) and [source inventory](SYSTEM-INDEX.md). Verify the linked source and the deployed version before editing a workflow. Update the relevant handoff and regenerate the inventory with `node scripts/update-system-map.mjs` when indexed paths, handlers or model relationships change.

## Release process

For any change that must reach installed schools (UI, features, security, DB migrations, updater/runtime), follow [RELEASING.md](RELEASING.md). Do not patch installed servers manually; ship a signed release.

Own each requested improvement through release. Finish and verify the change, update the version and release notes, run the release checks, and publish the signed GitHub release. Verify the matching installer, complete source ZIP, and signed update files in `D:\Sabaq-v0.1.9\`, then confirm the published version and test installation health. A local build or GitHub draft is an intermediate result. If a required step is blocked, report the exact blocker and what remains.

The owner has authorized routine stable publication of new signed updates to `faheemtaj29/School-System` and refreshing the matching D: artifacts. Proceed without asking for publication confirmation on each update. If a disposable Windows test environment is unavailable, complete the packaged checks and isolated upgrade with data preservation before publishing, and explicitly report the pending Windows installer and service checks. Failed checks must be investigated before publication.
