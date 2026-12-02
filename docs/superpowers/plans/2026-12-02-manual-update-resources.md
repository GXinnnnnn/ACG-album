# Manual updates and shared offline resources

Task: user requested a minimal manual updater that automatically chooses the installed edition and update method, downloads with progress, then installs and restarts. A current version produces only a latest-version notice. Add a Complete offline resources row between update and quit; publish one cross-platform database payload and install inside the application directory. No startup checks, no personal-data writes.

## Isolation and impact

Worktree C:/ACG/worktrees/manual-update-20261202 contains an exact 592-file snapshot of the current dirty Electron source. Root baseline and hashes are C:/ACG/release/manual-update-resources-20261202/ROOT-BEFORE.json. Do not reset, broadly stage, or overwrite concurrent changes. Integrate only reviewed files under baseline SHA guards. Native is already isolated at C:/ACG/WinUI3/代码库/native; snapshot its affected files before edits. Build and GUI tests are root-only and serial.

Affected paths: renderer about/app controllers and preload IPC; application handlers; update discovery/download/install; offline-index reader lifecycle; independent offline-resource service; native settings and OfflineIndex resolver; release assets and packaging tests. User libraries and wallpapers remain external and untouched. Fix actual Full SOURCE.md/SQLite sidecar validation without allowing arbitrary files.

## Resource contract

Preserve the original complete schema-1 SQLite (4,734,013,440 bytes, SHA-256 d4aea4e16c0b2aacf00c2947c66fb8d78428a4a9103f257f4f458e67c77787ff). Do not adopt the experimental slim profiles. Publish a single streamed gzip database payload plus a small JSON descriptor containing compressed and uncompressed byte/hash limits, original index manifest and provenance. Node zlib and .NET GZipStream read the same bytes; no archive extraction or new runtime dependency. Download and decompress to an owned staging directory within the application installation, validate exact sizes/hashes and SQLite header, then activate only a missing known local-index directory. Existing valid resources are reported complete. Unknown contents, links or write denial abort with a clear message. Do not overwrite arbitrary existing catalogues. Close/reopen Electron index readers around activation; Native uses an installation-local fallback only when the explicit OfflineIndex preference is empty.

Electron location: resources/local-index (macOS Contents/Resources/local-index). Native: executable-directory/local-index. Descriptor origin is fixed official GitHub release v1.2.4. Publish additively; retain six accepted existing release assets and originals.

## Steps

1. Freeze baseline and define contracts (this plan).
2. Simplify Electron UI and meaningful controller tests: no selects, latest-only notice, progress, auto download/install once, cancel/error lifecycle; add resource row and progress.
3. Implement streamed shared-resource service/IPC and tests for bounded download/decompression, integrity, cancellation, existing index and path ownership. Add Native completion UI and local discovery against the same format.
4. Fix manual updater metadata fallback under API rate limiting and Full index allowlist. Preserve exact offer/edition/hash binding and unknown-edition refusal.
5. Build resource, verify both readers against its decoded bytes, publish additively with complete readback hashes. Verify focused unit/native checks and real GUI in isolated profiles. Review final diff with a fresh reviewer.
6. Integrate approved source only, bump application version consistently, build and validate affected software, update local runtime with ownership/rollback guards; publish complete reviewable deliverables as warranted by scope. Record actual tests and untested platform limits, keep goal active until concrete UI, local payload and shared public resource are delivered.

## Acceptance

No startup network check. Current version opens only a notice with no edition/method/install choices. An update uses the installed supported edition, starts download and installs/restarts once after verified completion; never installs on cancel/error/stale panel. Resource button is between update and quit. Shared bytes are readable by Electron and Native, activate in installation directories, preserve personal profile, explicit offline path and original images. Actual API-limit and SOURCE.md regressions covered. No package-size justification in descriptions.
