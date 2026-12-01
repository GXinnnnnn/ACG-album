# Electron installer and browsing refinement

WinUI3 work is paused. Preserve existing work and personal library data.

1. Trace Standard installer control painting and fix native control readability; validate with NSIS compile and wizard capture where available.
2. Keep the import action consistently busy across scan/resolve stages; verify full-range Ctrl+wheel density and viewport-aware rating inset.
3. Expand bounded data/image prewarm to two screens (maximum 2400 CSS pixels each direction), independent of live DOM. Bound image warmup to 4 concurrent / 64 covers / 24 MiB; decoded-card reuse to 96 cards / 48 MiB. Preserve route invalidation and navigation bounds. Avoid unbounded cache and new dependencies.
4. Run regression suite and isolated packaged GUI checks. Build Standard in a fresh release output directory, verify payload identity and publish local artifacts. Preserve Full runtime local index.

Evidence: Electron performance guidance recommends measuring hot paths, avoiding synchronous work and unnecessary dependencies. Modern web performance guidance requires bounded caches and prioritizing only 1–2 critical images. Existing grid only warms one screen capped at 1200 px; detached decoded cards are capped at 48 / 32 MiB.
