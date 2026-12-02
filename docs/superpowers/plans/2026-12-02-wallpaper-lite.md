# Two Wallpaper Defaults Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every Electron edition (Windows Standard/Full and Mac) and native WinUI3 ships only Light05/Dark07 wallpaper images, with new/default frost blur 6px.
**Architecture:** Keep the same two stable wallpaper identities and existing custom-file stores. Retire the other five built-ins without invalidating old gallery/custom/crop records. Omit optional online extras this iteration: adding a new remote trust/download/cache subsystem is unnecessary to fulfill the user's allowed fallback. Filter packaged assets, preserve originals and all personal data, verify payload contents and build actual target artifacts before publication.
**Tech Stack:** Electron CommonJS/Chromium/sharp/electron-builder; WinUI3 C#/XAML/NativeAOT; existing build and publication tools.
**Spec:** User request 2026-12-02: only two default light/dark wallpapers, optional remote extras or omit; frost blur default 6px across editions.

## Global Constraints
- Preserve custom wallpapers, selected custom identity, crop, theme enablement, and explicit existing blur values.
- New/missing/invalid blur uses 6; existing explicit 14 or other valid value remains user-owned.
- Installed retired built-in selections fall back to the corresponding retained default without disabling wallpaper or losing unrelated gallery data.
- Do not delete original image sources or blindly edit any unrelated dirty/staged source.
- Root serializes native build/GUI and Electron build/GUI; no broad git staging; no production personal-profile testing.
- Version bump follows current project rules after checking all version/build/release contracts; publish only fully verified resources, preserving rollback.

## Review Focus
- Old gallery includes retired IDs and custom crop: retain custom records while removing unusable built-in entries.
- Retired selected built-in: deterministic theme-specific fallback.
- User explicit blur 14 versus missing blur: preserve only explicit valid choices.
- Extra old images remain in checkout: packaging still excludes them.
- User hides defaults or has no gallery: preserve hidden/custom semantics and avoid crashing.

### Task 1: Electron defaults and gallery compatibility
**Files:** src/wallpaper-settings.cjs, src/wallpaper.cjs, package.json, related wallpaper tests and exact packaging checks.
**Interfaces:** Existing settings normalize/validation and wallpaper service API; preserve consumer signatures.
- [ ] Pin two built-in IDs, default 6 and legacy custom/crop/retired-selection regressions.
- [ ] Implement explicit legacy gallery reconciliation and exact image packaging selection; keep original images in source checkout.
- [ ] Run focused wallpaper/settings/application payload regressions and inspect diff against pre-existing changes.

### Task 2: Native preferences and payload
**Files:** native/ACGAlbum.WinUI3/Services/PreferenceService.cs, native/ACGAlbum.WinUI3/ACGAlbum.WinUI3.csproj, native/ParityAcceptance/AppearanceChecks.cs, resource provenance and allowlists.
**Interfaces:** EnsureBuiltInWallpapers(string assetsDirectory), existing ThemeWallpaper, save/epoch/source-generation barriers unchanged.
- [ ] Pin missing/explicit blur and two-file/fresh/legacy gallery behaviors.
- [ ] Reconcile only retained built-in filenames; keep custom selection/crop/enablement.
- [ ] Update exact two-image csproj content and source/runtime provenance allowlists without weakening release gates.
- [ ] Run production preference/pixel checks and fresh AOT GUI appearance checks.

### Task 3: Cross-platform builds and delivery
**Files:** Existing build scripts/CI/tool contracts, new dated evidence directories, delivery notes and public release metadata.
- [ ] Reuse audited Windows and genuine native Mac workflows; measure actual before/after package composition.
- [ ] Verify fresh payload has only 05/07 wallpaper assets and 6px defaults; verify native theme/save/wallpaper and Electron galleries.
- [ ] Review whole final diff independently, freeze/hash builds, create verified program/source archives and maintain rollback/daily launcher.
- [ ] Update corresponding GitHub assets/descriptions only after platform acceptance; verify unauthenticated download hashes and all links.

Self-review: all requested changes covered; optional hosting intentionally omitted under the user's allowed fallback; compatibility and payload boundaries explicitly tested. Execute inline without an approval pause, as authorized by the user and session developer instructions.
