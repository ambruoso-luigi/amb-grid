import { createReferenceContext } from './references.mjs';
import { posix } from 'node:path';

const escape = text => String(text ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('{', '&#123;').replaceAll('}', '&#125;').replaceAll('|', '&#124;');
const code = text => `<code>${escape(text).replaceAll('`', '&#96;')}</code>`;
// JSDoc's TypeScript adapter emits encoded text inside plain <code> tags.
// Decode only that fragment, then escape it again as code; never trust HTML.
const decodeCodeEntities = text => text.replace(/&(?:amp|lt|gt|quot|#39|#\d+|#x[0-9a-f]+);/gi, entity => {
  const named = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
  if (Object.hasOwn(named, entity.toLowerCase())) return named[entity.toLowerCase()];
  const numeric = entity.slice(2, -1);
  const value = numeric[0].toLowerCase() === 'x' ? Number.parseInt(numeric.slice(1), 16) : Number.parseInt(numeric, 10);
  return value >= 0 && value <= 0x10ffff && !(value >= 0xd800 && value <= 0xdfff) ? String.fromCodePoint(value) : entity;
});
export const description = text => String(text ?? '').replace(/\r\n?/g, '\n').trim()
  .split(/(<code>[^<]*<\/code>|\x60[^\x60\n]+\x60)/g).map(part => {
    if (part.startsWith('<code>') && part.endsWith('</code>')) return code(decodeCodeEntities(part.slice(6, -7)));
    if (part.startsWith('\x60') && part.endsWith('\x60')) return code(part.slice(1, -1));
    return escape(part);
  }).join('');
const source = item => `https://github.com/ambruoso-luigi/amb-grid/blob/main/${item.source}#L${item.line}`;
const sourceLinks = (item, locale, contract) => {
  const links = [];
  if (contract?.line) links.push(`[${locale === 'it' ? 'Sorgente del contratto' : 'Contract source'}](${source(contract)})`);
  links.push(`[${locale === 'it' ? 'Sorgente' : 'Source'}](${source(item)})`);
  return ['<div class="amb-api-sources">', '', links.join(' '), '', '</div>', ''];
};
const warningIt = {
  missingDescription: () => 'Descrizione JSDoc assente.',
  implementationParameter: (name, contract) => `Il parametro ${name} dell'implementazione è assente dal contratto pubblico ${contract}.`,
  parameterType: (name, publicType, implementationType) => `Parametro ${name}: tipo pubblico ${publicType}; tipo JSDoc dell'implementazione ${implementationType}.`,
  parameterOptionality: name => `Il parametro ${name} ha obbligatorietà diversa nella documentazione pubblica e in quella dell'implementazione.`,
  parameterDefault: (name, declared, implementation) => `Parametro ${name}: valore predefinito pubblico ${declared}; valore predefinito JSDoc dell'implementazione ${implementation}.`,
  publicParameter: name => `Il parametro pubblico ${name} è assente dalla documentazione dell'implementazione.`,
  returnType: () => 'I tipi restituiti differiscono tra la documentazione pubblica e quella dell’implementazione.',
  unresolvedContract: (contract, status) => `Il contratto pubblico ${contract} è ${status}; i dettagli della firma seguente provengono dalla documentazione dell'implementazione.`,
  callbackResult: name => `La callback pubblica ${name} restituisce boolean; il JSDoc dell'implementazione descrive anche risultati oggetto. Il contratto pubblico tipizzato non dichiara tali risultati oggetto.`
};
const fence = (text, language = 'text') => {
  const runs = [...text.matchAll(/`+/g)].map(m => m[0].length);
  const marker = '`'.repeat(Math.max(3, ...runs.map(n => n + 1)));
  return `${marker}${language}\n${text}\n${marker}`;
};
// Split only at the outer level, preserving nested records, generics and quotes.
function outerParts(text, delimiter) {
  const result = []; let start = 0, quote = '', stack = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = ''; continue; }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if ('{[<('.includes(ch)) stack.push(ch);
    else if ('}]>)'.includes(ch)) { if (ch !== '>' || text[i - 1] !== '=') stack.pop(); }
    else if (ch === delimiter && stack.length === 0) { result.push(text.slice(start, i).trim()); start = i + 1; }
  }
  result.push(text.slice(start).trim());
  return result;
}
export function formatType(value, indent = '') {
  const text = value.trim();
  if (!text.startsWith('{') || !text.endsWith('}')) return text;
  const fields = outerParts(text.slice(1, -1), ',').filter(Boolean);
  if (fields.length < 2 && text.length < 90) return text;
  return `{\n${fields.map(field => {
    const parts = outerParts(field, ':');
    const formatted = parts.length === 2 ? `${parts[0]}: ${formatType(parts[1], indent + '  ')}` : field;
    return `${indent}  ${formatted},`;
  }).join('\n')}\n${indent}}`;
}
const signature = (name, params, returns, prefix = '') => {
  const entries = params.filter(p => !p.name.includes('.')).map(p => p.originalType?.startsWith('...')
    ? `...${p.name}: ${p.originalType.slice(3)}`
    : `${p.name}${p.optional ? '?' : ''}${p.originalType ? `: ${p.originalType}` : ''}`);
  const joined = entries.join(', ');
  const args = joined.length > 78 || entries.length > 3 ? `\n  ${entries.join(',\n  ')}\n` : joined;
  return `${prefix ? `${prefix}.` : ''}${name}(${args})${returns[0]?.originalType ? `: ${formatType(returns[0].originalType)}` : ''}`;
};
const callbackParameter = p => p.originalType.startsWith('...')
  ? `...${p.name}: ${p.originalType.slice(3)}`
  : `${p.name}${p.optional ? '?' : ''}: ${p.originalType}`;
const typeReference = (text, types, id) => {
  const array = text.endsWith('[]');
  const name = array ? text.slice(0, -2) : text;
  const href = types.resolve(name, id);
  return href ? `[${code(name)}](${href})${array ? '[]' : ''}` : code(text);
};
function table(items, locale, types, callable = false) {
  if (!items.length) return '';
  const hasDefault = items.some(p => p.defaultvalue !== undefined);
  const headers = locale === 'it' ? ['Parametro', 'Tipo', 'Obbligatorio', 'Predefinito', 'Descrizione'] : ['Parameter', 'Type', 'Required', 'Default', 'Description'];
  if (!hasDefault) headers.splice(3, 1);
  const rows = items.map(p => {
    const row = [`${p.anchor ? `<span id="${p.anchor}"></span>` : ''}${code(p.name)}`, typeReference(p.originalType || '', types, p.referenceId), p.optional || (callable && p.originalType?.startsWith('...')) ? 'No' : (locale === 'it' ? 'Sì' : 'Yes')];
    if (hasDefault) row.push(p.defaultvalue === undefined ? '—' : code(p.defaultvalue));
    row.push([description(p.description).replace(/\n+/g, '<br>'), p.notice ? `<strong>${description(p.notice)}</strong>` : ''].filter(Boolean).join('<br>'));
    return `| ${row.join(' | ')} |`;
  });
  return [`| ${headers.join(' | ')} |`, `| ${headers.map(() => '---').join(' | ')} |`, ...rows].join('\n');
}
const furtherReading = (links, locale) => links.length ? [`#### ${locale === 'it' ? 'Approfondimenti' : 'Further reading'}`, '', ...links.map(link => `- [${link.label}](${link.href})`), ''] : [];
function block(item, locale, types, warnings, anchor, prefix, notice, links) {
  const out = [`### ${item.name} {#${anchor}}`, '', locale === 'it' ? 'Firma documentale (non eseguibile):' : 'Documentation signature (not executable):', '', fence(signature(item.name, item.params, item.returns, prefix)), ''];
  if (item.description) out.push(description(item.description), '');
  if (notice) out.push(`> ${description(notice)}`, '');
  for (const warning of warnings.filter(w => w.method === item.name)) {
    if (locale === 'it' && !warningIt[warning.code]) throw new Error(`Missing warning translation: ${warning.code}`);
    out.push(`> ${locale === 'it' ? 'Nota sul contratto' : 'Contract note'}: ${description(locale === 'it' ? warningIt[warning.code](...(warning.args || [])) : warning.text)}`, '');
  }
  if (item.params.length) out.push(`#### ${locale === 'it' ? 'Parametri' : 'Parameters'}`, '', table(item.params, locale, types, true), '');
  const publicParams = item.params.filter(p => !p.name.includes('.'));
  const implParams = item.implementation?.params.filter(p => !p.name.includes('.')) || [];
  if (item.publicContract?.status === 'resolved' && implParams.some(p => !publicParams.some(q => q.name === p.name && q.originalType === p.originalType && !!q.optional === !!p.optional))) {
    out.push(`#### ${locale === 'it' ? 'Parametri JSDoc dell’implementazione' : 'Implementation JSDoc parameters'}`, '', table(item.implementation.params, locale, types, true), '');
  }
  if (item.returns.length) out.push(`#### ${locale === 'it' ? 'Valore restituito' : 'Returns'}`, '', ...item.returns.map(r => `${typeReference(r.originalType, types, r.referenceId)}${r.description ? ` — ${description(r.description)}` : ''}`), '');
  const implementationReturn = item.implementation?.returns[0]?.originalType;
  if (implementationReturn && implementationReturn !== item.returns[0]?.originalType) out.push(`${locale === 'it' ? 'Tipo JSDoc dell’implementazione' : 'Implementation JSDoc return type'}: ${code(implementationReturn)}`, '');
  if (item.examples.length) out.push(`#### ${locale === 'it' ? 'Esempio' : 'Example'}`, '', ...item.examples.flatMap(e => [fence(e, 'js'), '']));
  out.push(...furtherReading(links, locale), ...sourceLinks(item, locale, item.publicContract));
  return out.join('\n');
}
function renderType(item, locale, types, anchor, notice, warnings = [], includeExamples = true, links = []) {
  const out = [`### ${item.name} {#${anchor}}`, ''];
  if (item.description) out.push(description(item.description), '');
  if (notice) out.push(`> ${description(notice)}`, '');
  for (const warning of warnings) {
    if (locale === 'it' && !warningIt[warning.code]) throw new Error(`Missing warning translation: ${warning.code}`);
    out.push(`> ${locale === 'it' ? 'Nota sul contratto' : 'Contract note'}: ${description(locale === 'it' ? warningIt[warning.code](...(warning.args || [])) : warning.text)}`, '');
  }
  if (item.params.length || item.returns.length) {
    const args = item.params.map(callbackParameter).join(', ');
    out.push(fence(`type ${item.name} = (${args}) => ${item.returns[0]?.originalType || 'void'};`), '');
    if (item.params.length) out.push(table(item.params, locale, types), '');
    if (item.returns[0]?.description) out.push(`${typeReference(item.returns[0].originalType, types, item.returns[0].referenceId)} — ${description(item.returns[0].description)}`, '');
  } else if (item.type && item.type !== 'object') out.push(fence(`type ${item.name} = ${item.type};`), '');
  if (item.type && item.type !== item.name && /^[A-Z][A-Za-z0-9_]*$/.test(item.type)) {
    const target = types.resolve(item.type);
    if (target) out.push(`${locale === 'it' ? 'Tipo correlato' : 'Related type'}: [${code(item.type)}](${target})`, '');
  }
  if (item.properties.length) out.push(table(item.properties, locale, types), '');
  if (includeExamples && item.examples?.length) out.push(`#### ${locale === 'it' ? 'Esempio' : 'Example'}`, '', ...item.examples.flatMap(example => [fence(example, 'js'), '']));
  out.push(...furtherReading(links, locale), ...sourceLinks(item, locale));
  return out.join('\n');
}
const localized = (editorial, key, locale) => locale === 'it' ? editorial[`${key}It`] : editorial[key];

function renderProperty(item, locale, types, anchor, notice, warnings = [], links = [], includeLead = true) {
  if (!item.originalType && !item.type) throw new Error(`Missing property type: ${item.name}`);
  const out = [`### ${item.name} {#${anchor}}`, ''];
  if (includeLead && item.description) out.push(description(item.description), '');
  if (notice) out.push(`> ${description(notice)}`, '');
  for (const warning of warnings) {
    if (locale === 'it' && !warningIt[warning.code]) throw new Error(`Missing warning translation: ${warning.code}`);
    out.push(`> ${locale === 'it' ? 'Nota sul contratto' : 'Contract note'}: ${description(locale === 'it' ? warningIt[warning.code](...(warning.args || [])) : warning.text)}`, '');
  }
  out.push(table([{ ...item, originalType: item.originalType || item.type }], locale, types), '');
  if (item.properties?.length) out.push(table(item.properties, locale, types), '');
  if (item.examples?.length) out.push(`#### ${locale === 'it' ? 'Esempio' : 'Example'}`, '', ...item.examples.flatMap(example => [fence(example, 'js'), '']));
  out.push(...furtherReading(links, locale), ...sourceLinks(item, locale));
  return out.join('\n');
}

export function renderPage(page, locale, context = createReferenceContext({ pages: [page] }, locale, { standalone: true })) {
  if (!['it', 'en'].includes(locale)) throw new Error(`Unsupported locale: ${locale}`);
  const editorial = page.editorial || {}, title = localized(editorial, 'title', locale);
  if (!title || !Array.isArray(page.sections)) throw new Error(`Missing page metadata: ${page.id}`);
  const types = { resolve: (name, id) => context.resolve(page, name, id) };
  const out = ['---', 'outline: [2, 3]', '---', '<!-- Generated by documentation/scripts/generate.mjs. Do not edit manually. -->', '', `# ${title}`, ''];
  const intro = localized(editorial, 'intro', locale), notice = localized(editorial, 'notice', locale), indexTitle = localized(editorial, 'indexTitle', locale);
  if (intro) out.push(intro, '');
  if (locale === 'it' && page.translationPending) out.push(`> Attenzione: ${page.translationPending} descrizioni richiedono una traduzione o una revisione e sono riportate in inglese.`, '');
  if (notice) out.push(notice, '');
  if (indexTitle) out.push(`## ${indexTitle}`, '', ...page.sections.filter(section => section.editorial?.list !== false).map(section => {
    const name = localized(section.editorial || {}, 'title', locale);
    if (!name) throw new Error(`Missing section title: ${section.id}`);
    return `- [${name}](#${section.id})`;
  }), '');
  for (const section of page.sections) {
    const name = localized(section.editorial || {}, 'title', locale);
    if (!name) throw new Error(`Missing section title: ${section.id}`);
    out.push(`## ${name} {#${section.id}}`, '');
    const factory = section.editorial?.factory;
    if (factory) {
      if (!Array.isArray(factory.params) || !Array.isArray(factory.returns) || !factory.source || !factory.line) throw new Error(`Incomplete factory: ${factory.id}`);
      const prefix = ['AMB', ...factory.id.replace(/^namespace\./, '').split('.').slice(0, -1)].join('.');
      out.push(locale === 'it' ? 'Firma documentale (non eseguibile):' : 'Documentation signature (not executable):', '', fence(factory.uiConstructor ? `new ${signature(factory.name, factory.params, factory.returns, 'AMB')}` : signature(factory.name, factory.params, factory.returns, prefix)), '');
      if (factory.description) out.push(description(factory.description), '');
      const rows = section.symbols.map(symbol => {
        if (!['parameter', 'option'].includes(symbol.kind) || symbol.classification !== 'PUBLIC' || !symbol.contract?.originalType) throw new Error(`Invalid factory detail: ${symbol.id}`);
        return { ...symbol.contract, anchor: symbol.anchor };
      });
      if (rows.length) out.push(`### ${locale === 'it' ? 'Parametri e opzioni' : 'Parameters and options'}`, '', table(rows, locale, types, true), '');
      if (factory.returns.length) out.push(`### ${locale === 'it' ? 'Valore restituito' : 'Returns'}`, '', ...factory.returns.map(value => `${typeReference(value.originalType, types, value.referenceId)}${value.description ? ` — ${description(value.description)}` : ''}`), '');
      const guideLinks = (section.editorial.factoryLinks || []).map(link => ({ label: link.labels[locale], href: `${posix.relative(posix.dirname(page.path), link.path)}.md${link.anchor ? `#${link.anchor}` : ''}` }));
      out.push(...furtherReading(guideLinks, locale), ...sourceLinks(factory, locale));
      continue;
    }
    if (section.editorial?.grouped) {
      const rows = section.symbols.map(symbol => {
        if (!['parameter', 'option'].includes(symbol.kind) || symbol.classification !== 'PUBLIC' || !symbol.contract?.originalType) throw new Error(`Invalid grouped option: ${symbol.id}`);
        return { ...symbol.contract, anchor: symbol.anchor };
      });
      out.push(table(rows, locale, types, true), '');
      continue;
    }
    for (const symbol of section.symbols) {
      const item = symbol.contract;
      if (!item || item.name !== symbol.name || !symbol.anchor || !item.source || !item.line) throw new Error(`Incomplete contract: ${symbol.id}`);
      if (!['PUBLIC', 'ADVANCED', 'RUNTIME_REFERENCE', 'LEGACY'].includes(symbol.classification)) throw new Error(`Invalid publication classification: ${symbol.id}`);
      if (symbol.classification !== 'PUBLIC' && !['it', 'en'].every(language => typeof symbol.notice?.[language] === 'string' && symbol.notice[language].trim())) throw new Error(`Missing publication notice: ${symbol.id}`);
      const notice = symbol.notice?.[locale];
      const links = (symbol.editorialLinks || []).map(link => ({ label: link.labels[locale], href: `${posix.relative(posix.dirname(page.path), link.path)}.md${link.anchor ? `#${link.anchor}` : ''}` }));
      if (item.parentMethod) continue;
      if (item.groupedMethod) {
        const params = section.symbols.filter(child => child.contract?.parentMethod === symbol.id).map(child => ({ ...child.contract, name: child.name.slice(symbol.name.length + 1), anchor: child.anchor, notice: child.notice?.[locale] }));
        out.push(block({ ...item, params }, locale, types, symbol.warnings || [], symbol.anchor, item.methodPrefix || 'lookup', notice, links));
        continue;
      }
      if (['method', 'function', 'factory'].includes(symbol.kind)) {
        if (!Array.isArray(item.params) || !Array.isArray(item.returns) || !Array.isArray(item.examples)) throw new Error(`Incomplete callable: ${symbol.id}`);
        out.push(block(item, locale, types, symbol.warnings || [], symbol.anchor, editorial.signaturePrefix || '', notice, links));
      } else if (symbol.kind === 'typedef' && item.compactReferences) {
        const refs = item.compactReferences.map(id => { const ref = context.resolveSymbol(page, id); return `- [${code(id)}](${ref.href})`; });
        out.push([`### ${item.name} {#${symbol.anchor}}`, '', locale === 'it' ? 'Contratto aggregato: consultare le pagine API seguenti per proprietà, classificazioni e avvertenze.' : 'Aggregate contract: see the following API pages for properties, classifications and notices.', '', ...refs, '', ...sourceLinks(item, locale)].join('\n'));
      } else if (['typedef', 'named-callback', 'callback'].includes(symbol.kind)) {
        if (!Array.isArray(item.params) || !Array.isArray(item.returns) || !Array.isArray(item.properties) || ((item.params.length || ['named-callback', 'callback'].includes(symbol.kind)) && !item.returns[0]?.originalType) || (!item.type && !item.properties.length && !item.returns.length)) throw new Error(`Incomplete type: ${symbol.id}`);
        out.push(renderType(item, locale, types, symbol.anchor, notice, symbol.warnings, editorial.typeExamples !== false, links));
      } else if (['property', 'option'].includes(symbol.kind)) out.push(renderProperty(item, locale, types, symbol.anchor, notice, symbol.warnings, links, symbol.kind !== 'option'));
      else if (['member', 'export', 'class-type', 'enum-type'].includes(symbol.kind)) {
        const summary = [`### ${item.displayName || item.name} {#${symbol.anchor}}`, ''];
        if (item.description) summary.push(description(item.description), '');
        if (item.inlineContract) summary.push(locale === 'it' ? 'Firma documentale (non eseguibile):' : 'Documentation signature (not executable):', '', fence(item.inlineContract.signature), '', description(item.inlineContract[locale]), '');
        if (item.canonicalId) {
          const target = context.resolveSymbol(page, item.canonicalId);
          summary.push(`${locale === 'it' ? 'Riferimento canonico' : 'Canonical reference'}: [${code(item.canonicalLabel || item.canonicalId)}](${target.href})`, '');
        }
        if (item.factoryReference) summary.push(`${locale === 'it' ? 'API dettagliata' : 'Detailed API'}: [${code(item.displayName || item.name)}](${context.resolveFactory(page, item.factoryReference)})`, '');
        summary.push(...furtherReading(links, locale), ...sourceLinks(item, locale));
        out.push(summary.join('\n'));
      }
      else if (['event', 'event-channel', 'event-example'].includes(symbol.kind)) {
        const outEvent = [`### ${code(item.name)} {#${symbol.anchor}}`, '', description(item.description), ''];
        if (notice) outEvent.push(`> ${description(notice)}`, '');
        outEvent.push(`${locale === 'it' ? 'Contratti correlati' : 'Related contracts'}: ${item.references.map(id => { const ref = context.resolveSymbol(page, id); return `[${code(id)}](${ref.href})`; }).join(', ')}`, '', ...sourceLinks(item, locale));
        out.push(outEvent.join('\n'));
      } else throw new Error(`Unsupported contract: ${symbol.id}`);
    }
  }
  if (page.references?.length) out.push(`## ${locale === 'it' ? 'Riferimenti correlati' : 'Related references'} {#related-references}`, '', ...page.references.map(id => { const reference = context.resolveSymbol(page, id); return `- [${code(reference.id)}](${reference.href})`; }), '');
  return out.join('\n').replace(/\n+$/, '') + '\n';
}
