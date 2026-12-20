import { controllerEditorial } from './document-model.mjs';

const escape = text => String(text ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('{', '&#123;').replaceAll('}', '&#125;').replaceAll('|', '&#124;');
const code = text => `<code>${escape(text).replaceAll('`', '&#96;')}</code>`;
export const description = text => String(text ?? '').replace(/\r\n?/g, '\n').trim()
  .split(/(`[^`\n]+`)/g).map(part => part.startsWith('`') && part.endsWith('`') ? code(part.slice(1, -1)) : escape(part)).join('');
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
  const entries = params.filter(p => !p.name.includes('.')).map(p => `${p.name}${p.optional ? '?' : ''}${p.originalType ? `: ${p.originalType}` : ''}`);
  const joined = entries.join(', ');
  const args = joined.length > 78 || entries.length > 3 ? `\n  ${entries.join(',\n  ')}\n` : joined;
  return `${prefix ? `${prefix}.` : ''}${name}(${args})${returns[0]?.originalType ? `: ${formatType(returns[0].originalType)}` : ''}`;
};
const callbackParameter = p => p.originalType.startsWith('...')
  ? `...${p.name}: ${p.originalType.slice(3)}`
  : `${p.name}${p.optional ? '?' : ''}: ${p.originalType}`;
const typeReference = (text, types) => {
  const array = text.endsWith('[]');
  const name = array ? text.slice(0, -2) : text;
  return types.has(name) ? `[${code(name)}](#${types.get(name)})${array ? '[]' : ''}` : code(text);
};
function table(items, locale, types) {
  if (!items.length) return '';
  const hasDefault = items.some(p => p.defaultvalue !== undefined);
  const headers = locale === 'it' ? ['Parametro', 'Tipo', 'Obbligatorio', 'Predefinito', 'Descrizione'] : ['Parameter', 'Type', 'Required', 'Default', 'Description'];
  if (!hasDefault) headers.splice(3, 1);
  const rows = items.map(p => {
    const row = [code(p.name), typeReference(p.originalType || '', types), p.optional ? 'No' : (locale === 'it' ? 'Sì' : 'Yes')];
    if (hasDefault) row.push(p.defaultvalue === undefined ? '—' : code(p.defaultvalue));
    row.push(description(p.description).replace(/\n+/g, '<br>'));
    return `| ${row.join(' | ')} |`;
  });
  return [`| ${headers.join(' | ')} |`, `| ${headers.map(() => '---').join(' | ')} |`, ...rows].join('\n');
}
function block(item, locale, types, warnings, anchor, prefix, notice) {
  const out = [`### ${item.name} {#${anchor}}`, '', locale === 'it' ? 'Firma documentale (non eseguibile):' : 'Documentation signature (not executable):', '', fence(signature(item.name, item.params, item.returns, prefix)), ''];
  if (item.description) out.push(description(item.description), '');
  if (notice) out.push(`> ${description(notice)}`, '');
  for (const warning of warnings.filter(w => w.method === item.name)) {
    if (locale === 'it' && !warningIt[warning.code]) throw new Error(`Missing warning translation: ${warning.code}`);
    out.push(`> ${locale === 'it' ? 'Nota sul contratto' : 'Contract note'}: ${description(locale === 'it' ? warningIt[warning.code](...(warning.args || [])) : warning.text)}`, '');
  }
  if (item.params.length) out.push(`#### ${locale === 'it' ? 'Parametri' : 'Parameters'}`, '', table(item.params, locale, types), '');
  const publicParams = item.params.filter(p => !p.name.includes('.'));
  const implParams = item.implementation?.params.filter(p => !p.name.includes('.')) || [];
  if (item.publicContract?.status === 'resolved' && implParams.some(p => !publicParams.some(q => q.name === p.name && q.originalType === p.originalType && !!q.optional === !!p.optional))) {
    out.push(`#### ${locale === 'it' ? 'Parametri JSDoc dell’implementazione' : 'Implementation JSDoc parameters'}`, '', table(item.implementation.params, locale, types), '');
  }
  if (item.returns.length) out.push(`#### ${locale === 'it' ? 'Valore restituito' : 'Returns'}`, '', ...item.returns.map(r => `${typeReference(r.originalType, types)}${r.description ? ` — ${description(r.description)}` : ''}`), '');
  const implementationReturn = item.implementation?.returns[0]?.originalType;
  if (implementationReturn && implementationReturn !== item.returns[0]?.originalType) out.push(`${locale === 'it' ? 'Tipo JSDoc dell’implementazione' : 'Implementation JSDoc return type'}: ${code(implementationReturn)}`, '');
  if (item.examples.length) out.push(`#### ${locale === 'it' ? 'Esempio' : 'Example'}`, '', ...item.examples.flatMap(e => [fence(e, 'js'), '']));
  out.push(...sourceLinks(item, locale, item.publicContract));
  return out.join('\n');
}
function renderType(item, locale, types, anchor, notice, warnings = [], includeExamples = true) {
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
    if (item.returns[0]?.description) out.push(`${typeReference(item.returns[0].originalType, types)} — ${description(item.returns[0].description)}`, '');
  } else if (item.type && item.type !== 'object') out.push(fence(`type ${item.name} = ${item.type};`), '');
  if (item.properties.length) out.push(table(item.properties, locale, types), '');
  if (includeExamples && item.examples?.length) out.push(`#### ${locale === 'it' ? 'Esempio' : 'Example'}`, '', ...item.examples.flatMap(example => [fence(example, 'js'), '']));
  out.push(...sourceLinks(item, locale));
  return out.join('\n');
}
const localized = (editorial, key, locale) => locale === 'it' ? editorial[`${key}It`] : editorial[key];

function renderProperty(item, locale, types, anchor, notice, warnings = []) {
  if (!item.originalType && !item.type) throw new Error(`Missing property type: ${item.name}`);
  const out = [`### ${item.name} {#${anchor}}`, ''];
  if (item.description) out.push(description(item.description), '');
  if (notice) out.push(`> ${description(notice)}`, '');
  for (const warning of warnings) {
    if (locale === 'it' && !warningIt[warning.code]) throw new Error(`Missing warning translation: ${warning.code}`);
    out.push(`> ${locale === 'it' ? 'Nota sul contratto' : 'Contract note'}: ${description(locale === 'it' ? warningIt[warning.code](...(warning.args || [])) : warning.text)}`, '');
  }
  out.push(table([{ ...item, originalType: item.originalType || item.type }], locale, types), '');
  if (item.properties?.length) out.push(table(item.properties, locale, types), '');
  if (item.examples?.length) out.push(`#### ${locale === 'it' ? 'Esempio' : 'Example'}`, '', ...item.examples.flatMap(example => [fence(example, 'js'), '']));
  out.push(...sourceLinks(item, locale));
  return out.join('\n');
}

// Render only the supplied published page; cross-page references are deferred.
export function renderPage(page, locale) {
  if (!['it', 'en'].includes(locale)) throw new Error(`Unsupported locale: ${locale}`);
  const editorial = page.editorial || {}, title = localized(editorial, 'title', locale);
  if (!title || !Array.isArray(page.sections)) throw new Error(`Missing page metadata: ${page.id}`);
  const types = new Map();
  for (const section of page.sections) for (const symbol of section.symbols) {
    if (['typedef', 'named-callback', 'callback'].includes(symbol.kind)) {
      if (types.has(symbol.name)) throw new Error(`Ambiguous local type: ${symbol.name}`);
      types.set(symbol.name, symbol.anchor);
    }
  }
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
    for (const symbol of section.symbols) {
      const item = symbol.contract;
      if (!item || item.name !== symbol.name || !symbol.anchor || !item.source || !item.line) throw new Error(`Incomplete contract: ${symbol.id}`);
      if (!['PUBLIC', 'ADVANCED', 'RUNTIME_REFERENCE', 'LEGACY'].includes(symbol.classification)) throw new Error(`Invalid publication classification: ${symbol.id}`);
      if (symbol.classification !== 'PUBLIC' && !symbol.notice?.trim()) throw new Error(`Missing publication notice: ${symbol.id}`);
      if (['method', 'function', 'factory'].includes(symbol.kind)) {
        if (!Array.isArray(item.params) || !Array.isArray(item.returns) || !Array.isArray(item.examples)) throw new Error(`Incomplete callable: ${symbol.id}`);
        out.push(block(item, locale, types, symbol.warnings || [], symbol.anchor, editorial.signaturePrefix || '', symbol.notice));
      } else if (['typedef', 'named-callback', 'callback'].includes(symbol.kind)) {
        if (!Array.isArray(item.params) || !Array.isArray(item.returns) || !Array.isArray(item.properties) || ((item.params.length || ['named-callback', 'callback'].includes(symbol.kind)) && !item.returns[0]?.originalType) || (!item.type && !item.properties.length && !item.returns.length)) throw new Error(`Incomplete type: ${symbol.id}`);
        out.push(renderType(item, locale, types, symbol.anchor, symbol.notice, symbol.warnings, editorial.typeExamples !== false));
      } else if (['property', 'option'].includes(symbol.kind)) out.push(renderProperty(item, locale, types, symbol.anchor, symbol.notice, symbol.warnings));
      else throw new Error(`Unsupported contract: ${symbol.id}`);
    }
  }
  return out.join('\n') + '\n';
}

// Temporary interface for the current generator; shares the page renderer.
export function render(model, locale) {
  const editorial = controllerEditorial(model);
  const sections = model.categories.map(group => ({ id: group.id, editorial: editorial.sections[group.id], symbols: group.methods.map(contract => ({ id: `controller.${contract.name}`, name: contract.name, kind: 'method', classification: 'PUBLIC', anchor: contract.name.toLowerCase(), contract, warnings: model.warnings.filter(warning => warning.method === contract.name) })) }));
  sections.push({ id: 'related-types', editorial: editorial.sections['related-types'], symbols: model.types.map(contract => ({ id: `type.${contract.name}`, name: contract.name, kind: 'typedef', classification: 'PUBLIC', anchor: `type-${contract.name.toLowerCase()}`, contract })) });
  return renderPage({ id: 'grid-controller', editorial, sections, translationPending: model.translationPending }, locale);
}
