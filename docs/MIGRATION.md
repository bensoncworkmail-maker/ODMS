# Major source migration

Base: original full source ZIP (v2.2.1) + v2.3.0 Phase 6A upgrade ZIP. Extract the v3 source ZIP as a separate root. Do not overlay it onto the old folder.

- Moved `Connector/{Db,Policy,PolicyFile,ConnectionDiagnostics,ExecutionPilot,CommitPolicy,GovernancePolicy,EnterprisePolicy,EnterpriseAudit}.cs` into `src/ODMS.Infrastructure/`. Request/result records from `Connector/Program.cs` are in `Contracts.cs`. Existing Oracle query bodies/identifier validation preserved; Db.Open and diagnostics accept an explicit native password override.
- Shared typed read route bodies in `src/ODMS.Application/ReadOnlyOperations.cs`; legacy HTTP host references them; Desktop adapter checks all local policies before prompting and again before running.
- Original duplicated HTML becomes one template, base CSS, desktop CSS, and seven JS files in `src/ODMS.WebUI/`. Generated `ODMS_Offline.html`, `Connector/wwwroot/index.html`, and `src/ODMS.WebUI/dist/desktop/` are included.
- Old versioned Studio HTMLs and older duplicate Journal Viewer intentionally omitted from the NEW source. Latest Profile Generator and Journal Viewer remain. Historical phase docs moved to `docs/history/`; older reports are historical only.
- Old actual profiles and backups, `bin/`, `obj/`, credentials, journals are intentionally omitted; do not delete these on your workstation. No old-folder deletion required. For local authorized use, migrate approved configuration with DBA and preserve journal separately. Do not configure Desktop if enterprise authentication is required until D5 supports it.
- Native bridge version is a development baseline, not a claim of security certification. No compiled binary or installer is supplied. Legacy HTTP loopback remains available only for regression/development; Desktop does not start it.
