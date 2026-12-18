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
const signature = (name, params, returns) => {
  const entries = params.filter(p => !p.name.includes('.')).map(p => `${p.name}${p.optional ? '?' : ''}${p.originalType ? `: ${p.originalType}` : ''}`);
  const joined = entries.join(', ');
  const args = joined.length > 78 || entries.length > 3 ? `\n  ${entries.join(',\n  ')}\n` : joined;
  return `grid.${name}(${args})${returns[0]?.originalType ? `: ${formatType(returns[0].originalType)}` : ''}`;
};
const callbackParameter = p => p.originalType.startsWith('...')
  ? `...${p.name}: ${p.originalType.slice(3)}`
  : `${p.name}${p.optional ? '?' : ''}: ${p.originalType}`;
const typeReference = (text, types) => {
  const array = text.endsWith('[]');
  const name = array ? text.slice(0, -2) : text;
  return types.has(name) ? `[${code(name)}](#type-${name.toLowerCase()})${array ? '[]' : ''}` : code(text);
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
function block(item, locale, types, warnings) {
  const out = [`### ${item.name} {#${item.name.toLowerCase()}}`, '', locale === 'it' ? 'Firma documentale (non eseguibile):' : 'Documentation signature (not executable):', '', fence(signature(item.name, item.params, item.returns)), ''];
  if (item.description) out.push(description(item.description), '');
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
function renderType(item, locale, types) {
  const out = [`### ${item.name} {#type-${item.name.toLowerCase()}}`, ''];
  if (item.description) out.push(description(item.description), '');
  if (item.params.length || item.returns.length) {
    const args = item.params.map(callbackParameter).join(', ');
    out.push(fence(`type ${item.name} = (${args}) => ${item.returns[0]?.originalType || 'void'};`), '');
    if (item.params.length) out.push(table(item.params, locale, types), '');
    if (item.returns[0]?.description) out.push(`${typeReference(item.returns[0].originalType, types)} — ${description(item.returns[0].description)}`, '');
  } else if (item.type && item.type !== 'object') out.push(fence(`type ${item.name} = ${item.type};`), '');
  if (item.properties.length) out.push(table(item.properties, locale, types), '');
  out.push(...sourceLinks(item, locale));
  return out.join('\n');
}
export function render(model, locale) {
  const it = locale === 'it';
  const types = new Set(model.types.map(type => type.name));
  const intro = it ? 'Il controller restituito da `AMB.table()` espone le operazioni pubbliche della griglia. Le descrizioni tecniche seguenti provengono dalle sorgenti JSDoc.' : 'The controller returned by `AMB.table()` exposes the public grid operations. The technical descriptions below are generated from the JSDoc sources.';
  const notice = it ? 'I collegamenti sorgente puntano al ramo main su GitHub; eventuali modifiche locali potrebbero non essere ancora presenti online.' : 'Source links point to the main branch on GitHub; local changes may not yet be available there.';
  return ['---', 'outline: [2, 3]', '---', '<!-- Generated by documentation/scripts/generate.mjs. Do not edit manually. -->', '', `# ${it ? 'Controller della griglia' : 'Grid Controller'}`, '', intro, '', ...(it && model.translationPending ? [`> Attenzione: ${model.translationPending} descrizioni richiedono una traduzione o una revisione e sono riportate in inglese.`, ''] : []), notice, '', `## ${it ? 'Categorie' : 'Groups'}`, '', ...model.categories.map(g => `- [${it ? g.titleIt : g.title}](#${g.id})`), '', ...model.categories.flatMap(g => [`## ${it ? g.titleIt : g.title} {#${g.id}}`, '', ...g.methods.map(m => block(m, locale, types, model.warnings))]), `## ${it ? 'Tipi correlati' : 'Related types'} {#related-types}`, '', ...model.types.map(t => renderType(t, locale, types))].join('\n') + '\n';
}
