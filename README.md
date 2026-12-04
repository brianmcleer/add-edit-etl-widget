# Add, Map & Edit Data widget

[![License](https://img.shields.io/github/license/brianmcleer/add-edit-etl-widget)](LICENSE) [![Release](https://img.shields.io/github/v/release/brianmcleer/add-edit-etl-widget?display_name=tag)](https://github.com/brianmcleer/add-edit-etl-widget/releases) [![Issues](https://img.shields.io/github/issues/brianmcleer/add-edit-etl-widget)](https://github.com/brianmcleer/add-edit-etl-widget/issues)

A custom ArcGIS Experience Builder widget for the City of Grand Junction, CO. It
joins Esri's stock Add Data and Edit widgets into one settings-driven widget and
inserts a field-mapping step between them. A user adds data from a file, a URL, or
ArcGIS content, maps the source fields onto an editable target layer across one to
one, many to one, one to many, and many to many relationships, loads the records,
and edits them on the map. It is a lightweight ETL tool inside the app: transforms
cover date parsing, value maps, unit conversion, templates, and expressions; loads
can insert, update, or upsert by a key field; and a preflight data check reports
nulls, bad values, truncations, domain violations, and duplicate keys before
anything is written. An author can configure more than one target layer and let
the user choose where to load, the user can restyle a layer's symbology on the
map, and mapping configurations export and import as XML, so repetitive loads do
not have to be rebuilt by hand.

The downloadable widget lives in the `add-edit-etl` subfolder. Download a release,
drop that folder into your Experience Builder install, and run the standard client
install (`pnpm install` on Experience Builder 1.21 and later). See the widget's own README for the feature list and install steps.

## Repository layout

```
add-edit-etl-widget/             <- this repo
├── README.md                    <- this file (GitHub landing page)
├── LICENSE                      <- Apache-2.0
├── NOTICE                       <- attribution for the derivative work
├── .gitignore                   <- ignores node_modules, .vs, dist, OS cruft
├── SECURITY.md                  <- how to report a vulnerability
├── publish.ps1                  <- one-command publish and update automation
└── add-edit-etl/                <- the widget (drops into your-extensions/widgets)
    ├── package.json
    ├── package-lock.json        <- generated in the EB environment
    ├── manifest.json
    ├── config.json
    ├── icon.svg
    ├── README.md                <- install steps and feature list
    ├── LICENSE
    ├── NOTICE
    ├── .gitignore
    ├── .npmignore
    └── src/ ...
```

## Install (for users)

See [add-edit-etl/README.md](add-edit-etl/README.md). In short: download the
release zip, place the `add-edit-etl` folder so its `manifest.json` sits directly
inside `client/your-extensions/widgets/add-edit-etl/`, then run `pnpm install` in
the `client` folder and restart.

### The release zip and the editor shims

The zip is the widget only. The Visual Studio type shims in the repo (`add-edit-etl/src/exb-editor-shims.d.ts`, `add-edit-etl/src/vendor-shims.d.ts`) are left out on purpose: their ambient `declare module` blocks are not file-scoped and would rewrite the react, jimu and esri types for every other widget in your `your-extensions` folder.

If you clone the repository instead of using the zip, delete `add-edit-etl/src/exb-editor-shims.d.ts` and the other shim files listed above before building; nothing else depends on them.

## Requirements

- ArcGIS Experience Builder Developer Edition 1.22 (Maps SDK 5.x, React 19). Use an
  earlier release of this widget for 1.19 to 1.21. EB 1.18 and earlier are not supported.

## Publishing updates (for the maintainer)

The widget is developed in the Experience Builder install, then synced into this
repo and pushed with `publish.ps1`. Edit the three variables at the top of the
script the first time on a new machine, then:

```
# Code update only
powershell -ExecutionPolicy Bypass -File .\publish.ps1

# Code update plus a new downloadable release
powershell -ExecutionPolicy Bypass -File .\publish.ps1 -Release v1.1.0
```

The script mirrors the widget from the EB folder into the `add-edit-etl` subfolder
(skipping `node_modules` and `.vs`), commits, pushes, and optionally cuts a
versioned GitHub release with a downloadable zip. Tags must increase and never
repeat.

Note on the lockfile: `package-lock.json` is generated in the real Experience
Builder environment by running `npm install` in the widget folder, so downstream
users get the exact tested dependency versions. It is not committed from a
development machine that lacks the EB toolchain.

## Esri Community

Post: https://community.esri.com/t5/experience-builder-custom-widgets/add-map-amp-edit-data-etl-widget/ba-p/1709186

## Credits and license

This widget is a derivative work based on Esri's ArcGIS Experience Builder
Add Data and Edit widgets, both by the Esri R&D Center Beijing, which Esri
publishes under the Apache License, Version 2.0. It has been combined, modified,
and extended by the City of Grand Junction, CO.

Licensed under Apache-2.0. See [LICENSE](LICENSE) for the full terms and
[NOTICE](NOTICE) for attribution. Original work copyright Esri; modifications
copyright City of Grand Junction, CO. This software is free to use, modify, and
redistribute under those terms.

<!-- exb-i18n:languages -->
## Languages

The widget follows the Experience Builder app language: the ArcGIS profile language, the browser, `?locale=xx` in the URL, or the Language Switcher widget. Interface text lives in `src/runtime/translations/default.ts` (and `src/setting/translations/default.ts` for the settings panel), with language files for all 39 Experience Builder locales made by [exb-i18n-kit](https://github.com/brianmcleer/exb-i18n-kit).

- Esri's own Experience Builder translations are used first, so shared words match the out-of-the-box widgets.
- Other strings come from the kit's shared translation memory. Machine translations are marked for review.
- Anything not translated yet shows in English.
- Coverage per language: `add-edit-etl/i18n/STATUS.md`.
- To fix a translation for every widget that uses it, open a pull request on `memory/<locale>.json` in exb-i18n-kit.
