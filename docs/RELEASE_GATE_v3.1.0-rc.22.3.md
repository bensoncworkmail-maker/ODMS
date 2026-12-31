# ODMS 3.1.0-rc.22.3 · One-click Copy DDL

[RC22.2 checks](RELEASE_GATE_v3.1.0-rc.22.2.md) still apply. Keep RC21 paused and PR #3 in draft.

| Cases | Expected evidence |
| --- | --- |
| DE61–63 | Check the foreground, trusted source, current reference generation, session expiry and metadata status separately before each write. Short metadata waits use up to six 75 ms intervals per check. Windows clipboard contention still has four bounded attempts. |
| DE64–66 | Leaving the window while collecting or waiting stops automatic copy. Refocusing alone never writes. Show the pending definition count and preview. Explicit confirmation reuses the original references if still valid. Reject stale, duplicate or forged references. |
| DE67–68 | Check collection progress, writing status, confirmation, retry, select all and SQL save. Closing a pending copy requests cancellation. A late reply cannot replace a newer panel or show a stale success toast. A completed clipboard write cannot be undone. |
| DE69–70 | Exercise three consecutive five-table copies, focus loss before the last response, foreground confirmation, cancellation, session expiry and interrupted retries. WPF opens a separate test window to verify deactivation delivery. Only an empty Windows clipboard receives the five synthetic definitions. |

Workstation verification on an approved read-only profile: keep ODMS in front until the success notification, then paste into Notepad. Repeat while switching immediately to Notepad before collection finishes. Return to ODMS and confirm once. Check the five definitions and do not run SQL. The Windows test does not access live Oracle or automate Notepad.

No new database permissions, clipboard reads in production, preferences or persistent DDL. Roll back the patch and generated assets together, then restart the earlier build to invalidate in-memory requests.
