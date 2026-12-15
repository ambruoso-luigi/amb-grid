// Check generated identifiers and internal links before touching output files.
export function checkPages(pages) {
  let baseline;
  for (const [locale, page] of Object.entries(pages)) {
    const anchors = [...page.matchAll(/^#{2,3} .* \{#([^}]+)\}$/gm)].map(match => match[1]);
    const ids = new Set();
    for (const anchor of anchors) {
      if (ids.has(anchor)) throw new Error(`Duplicate anchor #${anchor} in ${locale}`);
      ids.add(anchor);
    }
    for (const match of page.matchAll(/\]\(#([^)]+)\)/g)) {
      if (!ids.has(match[1])) throw new Error(`Unresolved internal link #${match[1]} in ${locale}`);
    }
    const structure = anchors.join('\n');
    if (baseline !== undefined && structure !== baseline) throw new Error(`Localized anchors differ in ${locale}`);
    baseline = structure;
  }
}
