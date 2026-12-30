// Canonical routes are shared by the development server and static staging.
// Targets omit fragments so browsers retain an incoming fragment on redirect.
export const legacyDocumentationRoutes = new Map([
  ['/docs', '/docs/'],
  ['/docs/index.html', '/docs/'],
  ['/docs/security.md', '/docs/it/guides/security'],
  ['/docs/AMB.html', '/docs/it/api/amb-namespace'],
  ['/docs/AMB.date.html', '/docs/it/api/date-configuration'],
  ['/docs/editors.html', '/docs/it/api/editors-basic'],
  ['/docs/formatters.html', '/docs/it/api/formatters-numeric-date'],
  ['/docs/parsers.html', '/docs/it/api/parsers'],
  ['/docs/validators.html', '/docs/it/api/validators-basic-format'],
  ['/docs/LookupDialog.html', '/docs/it/api/lookup-dialog'],
  ['/docs/SearchFiltersDialog.html', '/docs/it/api/search-filters-dialog'],
  ['/docs/ConfirmDialog.html', '/docs/it/api/confirm-dialog'],
  ['/docs/FeedbackRegion.html', '/docs/it/api/feedback-region'],
  ['/docs/CrudHelper.html', '/docs/it/api/package-exports']
]);

export function documentationRouteForFile(file) {
  return `/docs/${file.replace(/index\.html$/, '').replace(/\.html$/, '')}`;
}

export function previewRouteForFile(file) {
  return documentationRouteForFile(file).replace(/^\/docs\//, '/docs-preview/');
}

export function redirectDocument(target) {
  const encoded = JSON.stringify(target).replaceAll('<', '\\u003c');
  const html = target.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${html}"><script>location.replace(${encoded}+location.search+location.hash)</script></head><body><a href="${html}">Continue to AMB Grid documentation</a></body></html>`;
}
