# ODMS 3.1.0-rc.27.1 · Phase 2I.101–200

Based on RC27 c0e19377fa9d and approved v19. Open RC27.1 → 2I.101–200.
Search for an ID, change sides in comparison mode, record a verdict, export JSON
before leaving the application and return to the original workspace. The 200 entries
in src/ODMS.WebUI/phase2i.json give the individual action and expected behaviour.
The first 100 also retain the original RC27 walkthrough.

The desktop host blocks frames. Two scoped shadow roots reuse bundled UI modules,
synthetic responses and scratch storage instead. These are trusted local UI assets,
not a sandbox for third-party scripts. Keep the existing origin, CSP, host and
read-only policies. No production connection, clipboard replacement or SQL execution
is required. Do not use secrets or production records in rehearsals or exports.
Historical views are examples, including RC26.1 images in 185–188. Simulated
retries, environment choices and release checks cannot change the real verdict.

Run python tools/build-webui.py --check and python tools/source-integrity.py --check,
then python tests/acceptance/run.py in an isolated checkout with the documented
dependencies. The Phase 2I browser test covers the catalogue, data and editor transfers,
rapid switching, invalid/valid review imports and preservation of the host state.
Check wide and narrow displays, zoom, keyboard and both comparison panes manually.
Keep REVIEW for unobserved items. CI does not grant Oracle, physical DPI or Stable signoff.

Rollback by closing the review and reopening the previous RC27 build. No settings
migration or database rollback is needed. Keep exported reviews separate by version.
