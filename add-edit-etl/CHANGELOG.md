# Changelog

Newest first.

## 1.24.0 (2026-12-04)

- Changed: the vendored Esri Edit and Add Data runtime code (`src/vendor/edit`, `src/vendor/add-data`) is updated to the copies that ship with Experience Builder 1.22. Esri's settings code under `src/vendor/*/setting` and its new AI assistant files are not copied; this widget does not use them.
- Fixed (from Esri's 1.22 Edit): selecting several features and pasting now read the layer from `graphic.origin.layer`, so selected features keep their layer on Maps SDK 5.x. Fields hidden in the form configuration are now hidden instead of only read-only. Subtype group layers take edit privileges and item info from the parent layer and refresh the right data source after an edit. The unsaved-changes prompt now counts a newly drawn shape and clears once the edits are saved. Paste waits for the active edit to finish instead of a fixed delay and cleans up when the panel closes.
- Added (from Esri's 1.22 Add Data): a clear message for a corrupted shapefile, a tile matrix set picker for WMTS URLs, reworked WMS and WFS layer pickers, and knowledge graph layers in item search.
- Not changed: the attribute form still uses the SDK `FeatureForm` and `BatchAttributeForm` classes, because Esri's own 1.22 Edit widget still does.
- Docs: READMEs updated for Experience Builder 1.22.
- Esri check (Maps SDK, authentication and accessibility guidance):
  - Update and upsert key lookup: the key field must be a plain field name and numeric keys must be real numbers. A value that is not is left out of the query instead of being pasted into the SQL. The lookup moved to `src/runtime/etl/query-utils.ts`.
  - Cancelling: zoom to features passes an AbortSignal to the extent query and to the map, and a new zoom cancels the one in flight. Load and Check data stop when the widget closes. A cancelled zoom is no longer logged or sent to telemetry as an error.
  - Load and Check data results are now read out by screen readers.
  - The progress bar stops animating when the system asks for reduced motion.
  - Six error messages moved from code into `translations/default.ts`.
  - Tests: `tests/esri-check.test.ts` (16 tests).

## 1.23.0 (2026-11-23)

- Changed: the vendored Esri Edit widget source (`src/vendor/edit`) is updated to the copy that ships with Experience Builder 1.21. The geometry editor now runs on the `<arcgis-editor>` web component instead of the `Editor` widget class. Copy and paste uses the component's events. No settings change, no config change.
- Not changed: the attribute form still uses the SDK `FeatureForm` and `BatchAttributeForm` classes, because Esri's own 1.21 Edit widget still does. Those move when Esri moves them.
- Reason: Esri deprecated the widgets in the ArcGIS Maps SDK for JavaScript at version 5.0 and plans to remove them as early as Q1 2027. Web components replace them. See [Deprecation: Widgets in ArcGIS Maps SDK for JavaScript](https://support.esri.com/en-us/knowledge-base/deprecation-widgets-in-arcgis-maps-sdk-for-javascript-000040437).

## 1.22.3 (2026-09-18)

- Settings: a **Show help guide** option. Turn it off and the question-mark button and the first-run hint both disappear; the guide itself is untouched. Undefined means on, so apps configured before this release keep their help button.

## 1.22.2 (2026-09-18)

- Security: the beacon's session id now falls back to `crypto.getRandomValues` and then to a clock value instead of `Math.random`, which CodeQL flags as insecure randomness (shared beacon 1.1.1). The id only groups one page load's events; it is never a secret or a credential.
- Build: `tsconfig.json` is `jsx: react-jsx` with `jsxImportSource: @emotion/react`, matching the Experience Builder client. ts-loader reads the widget tsconfig, and the previous classic `jsx: react` setting made the settings panel and runtime fail with "Cannot convert undefined or null to object" after a full rebuild. No functional change.

## 1.22.1 (2026-09-18)

- Added: anonymous usage and error telemetry (shared beacon module; off unless the portal publishes an exb-beacon-sink table; telemetry: false in config disables it).

## 1.22.0 (2026-09-17)

- Added: in-widget help guide (Help button, searchable guide, first-run hint)
- Packaging: the Visual Studio editor shims are no longer in the release zip. `publish.ps1` strips them from a staging copy (`$ReleaseOnlyExclude`) and refuses to zip if any ambient `declare module` of react, jimu or esri survives. The shims stay in the GitHub repo; clone users delete them before building.
- Editor: widget-level `tsconfig.json` moved to the self-contained mode B setup for Experience Builder 1.21 (pnpm): no `paths`, `"types": []`, master `src/exb-editor-shims.d.ts` copied from `widgets\_vs`, widget-specific declarations in `src/vendor-shims.d.ts`. `npx tsc -p .` is clean for the widget's own files; remaining errors, if any, are in the vendored Esri code under `src/vendor` and are not actionable. Webpack output is unchanged (jsx settings kept).

## 1.21.0

- Prior releases: see GitHub releases.
