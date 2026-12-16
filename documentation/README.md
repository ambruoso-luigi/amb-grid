# AMB Grid documentation

VitePress is the official AMB Grid documentation portal at `/docs/`. Its pinned
VitePress and Vue dependencies are separate from the library's runtime
dependencies; JSDoc and its TypeScript compatibility adapter provide structured
source extraction. Install from the lockfiles with `npm ci` and
`npm ci --prefix documentation` before building.

## Structure and commands

- `.vitepress/` contains the configuration and theme integration.
- `it/` and `en/` contain localized editorial guides and generated API pages.
- `scripts/` contains the API extraction, catalog, normalization, rendering
  and document checks. Files under each locale's `api/` directory are generated;
  do not edit them manually.

From the repository root:

```bash
npm run docs:api:generate
npm run docs:test
npm run docs:build
npm run dev:site
npm run build:site
```

`docs:build` generates API pages and builds VitePress. `build:site` also stages
the portal under `dist/docs` alongside the production site. `dev:site` builds
the library, framework demos and documentation before starting the server. It
watches documentation sources, translations, generator and relevant JSDoc
sources; after a successful rebuild the portal reloads automatically. Rebuild
failures are logged without stopping the server. `npm run dev` remains the
isolated library workflow. Open `http://localhost:5173/docs/` while developing.
Production staging writes the portal to `dist/docs`, creates small redirects
for generated `/docs-preview/` routes, and emits `dist/_redirects` for static
hosts that support that format. `/docs/index.html` leads to the Italian portal;
the site navigation links to the selected language.

`docs:test` runs the focused `node:test` checks separately from the library's
Vitest discovery. The independent GitHub Actions `documentation` job installs
both lockfiles, runs those checks and the documentation build, then compares the two
versioned API pages with the generated output. If that comparison fails,
regenerate the pages locally, review the differences and commit the updated
Markdown with the source change; the job does not commit or push.

## API generator

`extract.mjs` invokes JSDoc's JSON output with the existing compatibility
adapter. `catalog.mjs` selects and orders a small explicit public sample and
the related typedefs. `normalize.mjs` matches each selection against
`AMBTableController` and its controller-module doclet. `source.mjs` uses the
existing Babel parser to associate declarations and comments, then matches
balanced original type annotations by tag and full parameter/property name.
The normalizer resolves named callbacks, direct function types, indexed or
qualified member references and typedef aliases where their declarations are
unambiguous, and creates a shared model. Public and implementation contracts
retain separate types, descriptions and provenance. Generic `Function`, missing
or ambiguous declarations and unsupported forms produce explicit warnings
instead of invented public signatures.
`render.mjs` renders that model in both locales. `check.mjs` checks generated
anchors, links and parity before files are written; `generate.mjs` orchestrates
the steps.

To add a method, confirm its public controller property and implementation
doclet, add its name to the appropriate group and source file in `catalog.mjs`,
and add the related typedefs there when needed. Do not copy signatures or
descriptions into the catalog. Review the generated result and any warnings.
Selected missing, inaccessible or ambiguous symbols, lost type annotations,
duplicate anchors and unresolved generated internal links stop generation.
Missing descriptions and detected contract disagreements produce warnings;
intentionally deferred controller properties are counted without individual
warnings. VitePress additionally checks links during its build.

Public callback annotations remain distinct from implementation JSDoc. The
current validator callback return and message type disagreements are reported
by the generator and shown beside the method rather than silently reconciled.
Resolve the source contract separately; do not edit generated output to hide a
disagreement. The comparison covers the selected callback-based contracts and
known documented return-shape pattern, not arbitrary semantic contradictions.
Some referenced implementation members lack their own JSDoc; those contracts
remain unresolved and are labelled as implementation-derived. Parameter names
may differ across a public member reference and its controller facade; both
are retained and reported for review. Documentation signatures use text blocks,
not executable TypeScript, to preserve JSDoc types such as `*` faithfully.
Related typedefs are included when uniquely referenced by selected signatures;
this does not extend the selected method catalog.

Both API pages use one normalized model and stable matching anchors. English
JSDoc remains the canonical technical source; `translations/it/grid-controller.json`
stores Italian text by symbol and field, with a SHA-256 fingerprint of the
normalized English description. The generator rejects missing, stale, duplicate
or orphan entries and altered technical identifiers. Structured warning codes
are localized by reusable templates; signatures and executable examples remain
unchanged. Seven undocumented typedef descriptions are intentionally absent.

When JSDoc changes, run `DOCS_TRANSLATION_INVENTORY=1 npm run docs:api:generate`
(in PowerShell, set `$env:DOCS_TRANSLATION_INVENTORY='1'` first) to produce
`documentation/translation-inventory.json`. Review its source and fingerprint,
update the corresponding catalog entries and regenerate both pages normally;
remove the temporary inventory afterwards. To inspect a work in progress, set
`DOCS_TRANSLATIONS_PENDING=1` explicitly: missing or stale descriptions are
reported and the Italian page visibly identifies the incomplete translation.
Unset the variable and run normal generation before committing.

Source links
target repository-relative files and line numbers on GitHub's `main` branch;
that branch may not yet contain local changes or matching line numbers. No
Git revision, timestamp or local absolute path is embedded. The generator is a
prototype covering the catalogued sample, not the complete public API.
