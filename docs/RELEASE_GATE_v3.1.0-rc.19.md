# ODMS v3.1.0-rc.19 · Phase 2D

Use the reviewed checkout and ODMS-Auto-Acceptance.cmd (F for full, R for targeted retry followed by F). See [RC18](RELEASE_GATE_v3.1.0-rc.18.md) and [prerequisites](RELEASE_GATE_v3.1.0-rc.17.md). No live credentials, Oracle writes, publication or automatic merge. Only synthetic data is permitted for acceptance.

| Phase | Implementation and review |
|---|---|
|2D.1|Desktop navigation.css defines the shared palette, component heights and spacing. Production tools, extra routes, real metadata checks and explicit confirmations remain available.|
|2D.2|212px rail above 1120, temporary 66px icons down to 741, drawer below. Manual compact override does not persist over the saved wide-screen preference. Test at 1121, 1120, 944, 741 and 740 including Escape.|
|2D.3|Single primary footer action. Template exchange in More and Templates. At 1120 or less parameter paste moves to More.|
|2D.4|Standard, compact and large use 36/32/42px minimum action heights. Retain focus mode. Check long names with a physical Windows display.|
|2D.5|Contextual status and alert semantics, cancel/retry and reduced motion. Check invalid data and correction without losing inputs.|
|2D.6|Paste, sample and file actions reuse the existing import validation. Check six-row home preview, mappings, transaction review and output. Explicit advanced navigation inside batch remains available.|
|2D.7|Native profiles use an exact key of scene, pixel size, runtime, DPI, zoom, CSS viewport, rail, density and device scale. Four original PNGs stay in the run folder. Compare luminance on 64×40 samples. Never overwrite references in tests.|
|2D.8|ENV DIFF and missing profiles require review. Above 3% drift requires review. Layout findings block readiness. Missing captures after startup fail. Compare only trusted reports of the identical SHA.|
|2D.9|D62/146/148 require RC19 shell, D122/147 require RC19 notices, D200 requires RC19 isolation plus the existing bridge refusal and regression suite. Human review of security and readability stays independent.|
|2D.10|Only a clean matching full local run with 200 direct cases, full required suites and clean visuals can be READY FOR REVIEW. CI stays REVIEW. Inspect both workflows, test evidence and the 15 scenarios. Stable remains blocked for live Oracle, physical DPI, clipboard, signing, clean install, rollback and independent approval.|

The offline prototype's simulated review and design controls are represented by the isolated acceptance suite and HTML report. They never become production permission switches. Legacy and Offline editions retain their existing workflows.

## Reviewed RC19 evidence

The Windows run [#51007066589](https://github.com/bensoncworkmail-maker/ODMS/actions/runs/51007066589) on 2978d8665b4d71b5398574c8fed8d907d5450f4e supplies four native profile grids and six routed Chromium grids (1440×900, default density, 100%). Compare later runs independently. Do not promote a different environment automatically. The approved v8 HTML SHA-256 is b87014de5ac00dee532cb4454459ec2ad2eb2942e1e102164eda8c0036995471. Home, mapping and strategy use v8 references. Detailed Generator, comparison and results views retain v5, v6 and v7 references respectively. The static prototype has a smaller menu and simplified metadata fixtures. Prototype differences remain visible separately from regression drift.
