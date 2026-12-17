// Pages and heading identifiers come from the VitePress renderer at build time.
export function languageDestination(pages, currentPath, language, hash = '') {
  const path = currentPath.replace(/^\/docs/, '').replace(/\.html$/, '');
  const match = path.match(/^\/(it|en)(\/.*)?$/);
  const current = match ? `/${match[1]}${match[2] || '/'}` : '';
  const target = match ? `/${language}${match[2] || '/'}` : `/${language}/`;
  if (!Object.hasOwn(pages, target)) return `/docs/${language}/`;
  if (!hash || !Object.hasOwn(pages, current)) return `/docs${target}`;

  let id;
  try { id = decodeURIComponent(hash.slice(1)); } catch { return `/docs${target}`; }
  const source = pages[current], destination = pages[target];
  if (destination.some(heading => heading.id === id)) return `/docs${target}#${encodeURIComponent(id)}`;
  const index = source.findIndex(heading => heading.id === id);
  // Only pair translated headings when both pages share the same structure.
  if (index >= 0 && source.length === destination.length && source.every((heading, i) => heading.level === destination[i].level)) {
    return `/docs${target}#${encodeURIComponent(destination[index].id)}`;
  }
  return `/docs${target}`;
}
