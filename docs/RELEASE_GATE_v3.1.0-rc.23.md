# RC23 · Phase 2F

Source RC22.3 d7bf853427e94611d78214165e2817b910df23b8, Draft PR #3.
Approved v11 design SHA-256 6324c3bde04bbac761a22a3cd493d1bb51b9c4463e1d1611ba8cdbab060c0206.
See tests/acceptance/phase2f.json for all 25 cases and DE01–70.
Retain RC22.3 controls, RC20 workflow tests, RC19 reference profiles and independent release gates.
Simulation controls and sample data belong to the offline lab only.

- 2F.1–2. Run ODMS-Auto-Acceptance.cmd in a trusted clean checkout on Windows.
  Use F for full acceptance. Check artifacts/acceptance-bootstrap.json.
  Only artifacts/acceptance-venv may be repaired. A failed probe triggers one
  quarantine and recreation, never a system install. See the previous gate for prerequisites.
- 2F.3–6. Fit WebView2 to 1184 or 944 by 636 CSS pixels where supported.
  Review actual dimensions, runtime, DPR, rail, density and zoom. No fallback
  across profiles. Missing profiles and drift above 3% require human review.
  Do not promote CI output automatically.
- 2F.7–13. Inspect standard, compact and focus modes at five widths. Check
  keyboard disclosure, alignment within 1 px, gap 6–8 px, overflow and
  keyboard/wheel scrolling. Review 15 synthetic Chromium captures and eight
  WebView2 frames. The native Explorer frame stops at connection selection.
  Only synthetic browser fixtures provide connected Explorer data.
- 2F.14–16. Read the report, D01–200 and Explorer group evidence. Confirm both
  push and PR workflow results against the source head. The PR merge ref may
  have a different SHA. Never run workflow_dispatch for acceptance.
- 2F.17–20. Check focus loss and explicit reconfirmation. Nonempty clipboard
  skips native readback. Test repeated ZIP timestamp suffixes, paths, contents,
  partial consent and write outcomes. Keep the Windows overwrite prompt.
- 2F.21–22. Use isolated WebView2 and temporary legacy settings. Compare only
  desktop-window.json before and after in memory. If changed, stop and review
  concurrent app activity. Never restore or overwrite personal files automatically.
- 2F.23–25. Review bounded failure signals and summary.json. R rechecks eligible
  failures on the same clean revision only. R never substitutes for F.
  Live Oracle, physical multi-monitor DPI, installation, signing and rollback
  remain manual. No direct execution, publication or merge.

Rollback by reverting this change including generated assets, version and
manifest together. No database, user preference or bridge schema changes.
