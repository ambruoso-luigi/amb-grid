# AMB Grid documentation

The VitePress portal lives under `/docs/`. Install both lockfiles from the
repository root before generating or building it:

```bash
npm ci
npm ci --prefix documentation
```

## Structure and commands

- `.vitepress/` contains the portal configuration, theme and interactive examples.
- `it/` and `en/` contain localized guides and generated API pages.
- `inventory/` contains classified symbols, publication destinations and editorial links.
- `translations/it/` contains fingerprinted Italian descriptions.
- `scripts/` contains extraction, normalization, rendering and checks.

From the repository root:

```bash
npm run docs:api:generate  # regenerate API artifacts
npm run docs:check         # check generated artifacts and translations
npm run docs:test          # run documentation checks
npm run docs:build         # generate API artifacts and build VitePress
npm run dev:site           # start the site development workflow
npm run build:site         # build the site and stage documentation
```

The API Markdown under each locale's `api/` directory is generated; do not edit
it manually. Review and commit generated changes alongside their sources.
`docs:check` checks the generated artifacts without writing them. The GitHub
Actions documentation job runs the checks and builds the portal. The site build
stages documentation under `dist/docs`; `/docs/` opens the Italian portal.

## API publication workflow

English JSDoc is the canonical source for API contracts. The inventory records
classification and coverage, while `inventory/publication.json` assigns canonical
pages and anchors. Normalizers construct shared contracts from extracted JSDoc;
the renderer generates the IT/EN pages. Follow existing inventory and manifest
patterns when changing publication, and preserve canonical destinations.

Italian catalog entries contain a symbol-and-field identifier, translated text
and a fingerprint of the English description. Generation rejects missing, stale,
duplicate and orphan translations and checks technical identifiers. To prepare
translations after changing JSDoc, set `DOCS_TRANSLATION_INVENTORY=1` and run
`npm run docs:api:generate`; review `documentation/translation-inventory.json`,
update the relevant catalogs, remove the temporary inventory and regenerate
normally. In PowerShell, remove the environment variable before normal generation.
`DOCS_TRANSLATIONS_PENDING=1` is available only for reviewing incomplete work.

The generator checks publication models, localized API structure, anchors and
references before writing artifacts. `docs:test` also checks inventories, source
contracts, translations, generated output, editorial navigation and lifecycle
helpers. Source links point to repository files on GitHub's `main` branch, so
line numbers can differ until local changes are published.
