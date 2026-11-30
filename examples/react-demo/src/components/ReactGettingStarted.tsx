import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

type Language = 'it' | 'en';

// Display-only excerpts: never execute these strings or mount another grid.
const snippets = {
  lifecycle: `const gridElementRef = useRef<HTMLDivElement | null>(null);
useEffect(() => {
  if (!gridElementRef.current) return;
  let destroyGrid = () => {};
  const initializeGrid = window.setTimeout(() => {
    if (!gridElementRef.current) return;
    const grid = AMB.table({
      selector: gridElementRef.current, data: [], toolbar: false,
      columns: [{ title: 'Product name', field: 'productName' }],
    });
    destroyGrid = () => grid.destroy();
  }, 0);
  return () => {
    window.clearTimeout(initializeGrid);
    destroyGrid();
  };
}, []);
return <div className="react-demo-grid" ref={gridElementRef} />;`,
  state: `const [snapshot, setSnapshot] = useState<InventorySnapshot>(emptySnapshot);
const [payload, setPayload] = useState<InventoryPayload>(emptyPayload);
const syncFromGrid = useCallback((controller: InventoryGridController) => {
  const report = controller.getStateReport();
  const nextPayload = controller.getSavePayload({
    savePolicy: 'valid-only', includeInvalid: true,
  });
  setSnapshot(inventorySnapshot(report));
  setPayload(nextPayload);
}, []);
<InventoryGrid language={language} onConfirmDelete={confirmDelete}
  onReady={handleGridReady} onStateChange={syncFromGrid} />;`,
  events: `let isActive = true;
const refresh = () => queueMicrotask(() => {
  if (isActive) onStateChange(grid);
});
const removeCrudListeners = [grid.onCrud('row-state-changed', refresh)];
grid.on('dataFiltered', refresh);

destroyGrid = () => {
  isActive = false;
  grid.off('dataFiltered', refresh);
  removeCrudListeners.forEach((removeListener) => removeListener());
  grid.destroy();
};`,
  lookup: `const createSupplierLookup = (request: typeof fetch) => AMB.lookup({
  keyField: 'id', valueField: 'code', labelField: 'description',
  columns: [
    { field: 'code', title: 'Code', visible: true, width: 92 },
    { field: 'name', title: 'Supplier', visible: true, width: 200 },
    { field: 'city', title: 'City', visible: true, width: 120 },
    { field: 'category', title: 'Category', visible: true, width: 170 },
  ],
  search: { fields: ['code', 'name', 'city'] },
  mapToRow: { supplierCode: 'code', supplierName: 'name', supplierCity: 'city' },
  load: async ({ query }) => {
    const response = await request(
      \`/api/suppliers?query=\${encodeURIComponent(query)}\`,
    );
    if (!response.ok) throw new Error(\`GET /api/suppliers failed with \${response.status}\`);
    const body = await response.json() as { suppliers: Supplier[] };
    return body.suppliers;
  },
});`,
  editor: `const supplierDialog = new AMB.LookupDialog();
const supplierLookup = createSupplierLookup(request);
const supplierEditor = AMB.editors.lookup(supplierLookup, {
  allowEmpty: false, dialog: supplierDialog,
  dialogTitle: 'Search supplier', searchPlaceholder: 'Search supplier...',
  invalidMessage: 'Unknown supplier code',
  autoComplete: true, autoCompleteMinChars: 1,
  autoCompleteOnTab: true, showDescription: true,
  dialogOptions: { closeOnBackdropClick: false, destroyOnClose: true },
});
// In columns: { title: 'Supplier', field: 'supplierCode', editor: supplierEditor, ... }
// In destroyGrid: supplierDialog.destroy();`,
  request: `// reviewChanges prepares the report; prepareSave confirms partial saves.
grid.validateChanges();
const report = grid.getStateReport();
const payload = grid.getSavePayload({
  savePolicy: 'valid-only', includeInvalid: true,
});
// Only after canSave and any required partial-save confirmation:
if (!payload.canSave) return;
const response = await send('/api/products/save', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload.changes),
});
if (!response.ok) throw new Error(\`POST /api/products/save failed with \${response.status}\`);
if (!/^application\\/(?:[\\w.+-]+\\+)?json(?:\\s*;|\\s*$)/i.test(
  response.headers.get('content-type') ?? ''
)) throw new Error('Save returned a non-JSON response');
const result = await response.json() as { insertedIds: { tempId?: string; id: number }[] };
if (!result || !Array.isArray(result.insertedIds) || !result.insertedIds.every(
  item => item && Number.isSafeInteger(item.id)
    && (item.tempId === undefined || typeof item.tempId === 'string')
)) throw new Error('Invalid save response');`,
  acknowledge: `const candidates = current.report.validChangedRows.map(
  ({ key, tempId, state }) => ({ key, tempId, state }),
);
const idByTempId = new Map(result.insertedIds
  .filter(({ tempId }) => Boolean(tempId))
  .map(({ tempId, id }) => [tempId as string, id]));
const newRows = candidates.filter(row => row.state === 'new');
if (newRows.some(row => !row.tempId || !idByTempId.has(row.tempId)))
  throw new Error('Missing backend identifiers');
const mappings = newRows.map(row => ({
  tempId: row.tempId as string, id: idByTempId.get(row.tempId as string) as number,
}));
const applied = grid.applyBackendIds(mappings);
if (applied.applied.length !== mappings.length || applied.notFound.length
    || applied.invalid.length || applied.duplicates.length)
  throw new Error('Backend identifiers could not be applied');
const identifiers = candidates.map(({ key, tempId }) =>
  tempId ? idByTempId.get(tempId) ?? key : key);
if (!grid.markRowsSaved(identifiers)) throw new Error('Rows could not be acknowledged');`,
} as const;

const copy = {
  it: {
    title: 'Inizia con AMB Grid in React',
    intro: "Quattro passaggi per integrare AMB Grid in un'applicazione React con TypeScript: inizializza la griglia, sincronizza lo stato dell'interfaccia, configura una ricerca asincrona e gestisci il salvataggio delle modifiche.",
    introDetail: "Gli esempi sono estratti semplificati dal gestionale mostrato sopra e illustrano come utilizzare le API pubbliche della libreria all'interno di un'applicazione reale.",
    disclaimer: 'Gli estratti illustrano parti dell’implementazione e non costituiscono necessariamente quattro blocchi da copiare consecutivamente per ottenere un’applicazione completa.',
    installPrompt: 'Devi ancora installare AMB Grid?',
    installLink: 'Vai alla pagina Installazione →',
    codeLabel: 'Codice TypeScript / TSX',
    steps: [
      {
        title: 'Integra AMB Grid nel lifecycle React',
        description: 'React gestisce il contenitore HTML, mentre AMB Grid crea la griglia al suo interno e gestisce le interazioni con le celle. useRef ottiene il riferimento DOM e useEffect coordina creazione e distruzione.',
        note: 'La demo differisce l’inizializzazione con un timer, annullato nel cleanup: è una scelta della demo, non un requisito della libreria. data: [] è intenzionale, perché i prodotti vengono caricati dopo. Le dipendenze vuote valgono per questo frammento minimo; l’effetto reale dipende da callback e request e gestisce anche eventi e dialogo fornitori.',
        extra: 'Quando il componente viene smontato, la griglia e le risorse associate vengono rilasciate.',
      },
      {
        title: 'Sincronizza AMB Grid con lo stato React',
        description: 'InventoryGrid comunica le variazioni a InventoryShell tramite onStateChange. getStateReport() e getSavePayload() aggiornano lo stato React senza duplicare la gestione delle modifiche di AMB Grid.',
        note: 'inventorySnapshot() è un helper applicativo per le card; i totali inferiori dipendono dai calcoli delle colonne. Gli estratti mostrano parte delle sottoscrizioni: onCrud() restituisce una funzione di disiscrizione, mentre on() richiede off(). Il cleanup rimuove i listener.',
        extra: 'I tipi, i valori iniziali e le callback usati nell’estratto sono definiti nella demo.',
      },
      {
        title: 'Configura una ricerca asincrona dei fornitori',
        description: 'AMB.lookup() configura la ricerca per codice, nome e città. La richiesta HTTP usa request, normalmente fetch, e MSW simula la risposta locale. mapToRow aggiorna insieme codice, nome e città.',
        note: 'L’editor supporta autocomplete e dialogo di ricerca, apribile con F2. Il dialogo viene creato durante l’inizializzazione e distrutto nel cleanup; il frammento mostra la configurazione della colonna Supplier.',
        extra: 'L’autocompletamento propone codici; il dialogo consente anche la ricerca per nome e città.',
      },
      {
        title: 'Gestisci il salvataggio asincrono',
        description: 'AMB Grid tiene traccia delle righe, mentre l’applicazione comunica con il backend. La demo valida le modifiche e prepara il payload delle righe valide; prepareSave gestisce la conferma quando il salvataggio è parziale.',
        note: 'Dopo la conferma, sendValidChanges invia payload.changes tramite HTTP e MSW simula la risposta. La demo distingue errori HTTP, risposta non valida ed errori di riallineamento locale: questi ultimi non implicano un nuovo invio automatico. Gli estratti omettono controlli secondari, tra cui l’annullamento della richiesta.',
        extra: 'Dopo la verifica della risposta, applyBackendIds() associa gli identificativi e markRowsSaved() conferma solo le righe salvate. Le righe non valide restano disponibili per la correzione.',
      },
    ],
  },
  en: {
    title: 'Get started with AMB Grid in React',
    intro: 'Four steps to integrate AMB Grid into a React application with TypeScript: initialize the grid, synchronize the application interface, configure asynchronous search and handle saving changes.',
    introDetail: "The examples are simplified excerpts from the inventory application above and illustrate how to use the library's public APIs within a real application.",
    disclaimer: 'The excerpts illustrate parts of the implementation and are not necessarily four consecutive blocks to copy into a complete application.',
    installPrompt: 'Still need to install AMB Grid?',
    installLink: 'Go to the Installation page →',
    codeLabel: 'TypeScript / TSX code',
    steps: [
      {
        title: 'Integrate AMB Grid into the React lifecycle',
        description: 'React manages the HTML container while AMB Grid creates the grid and handles cell interactions. useRef obtains the DOM reference and useEffect coordinates initialization and destruction.',
        note: 'The demo defers initialization with a timer cancelled during cleanup: this is a demo choice, not a library requirement. data: [] is intentional because products load later. Empty dependencies apply to this minimal excerpt; the real effect depends on callbacks and request and also manages events and the supplier dialog.',
        extra: 'When the component unmounts, the grid and its associated resources are released.',
      },
      {
        title: 'Synchronize AMB Grid with React state',
        description: 'InventoryGrid communicates changes to InventoryShell through onStateChange. getStateReport() and getSavePayload() update React state without duplicating AMB Grid change tracking.',
        note: 'inventorySnapshot() is an application helper for the cards; bottom totals use column calculations. The excerpts show part of the subscriptions: onCrud() returns an unsubscribe function, while on() requires off(). Cleanup removes listeners.',
        extra: 'The types, initial values and callbacks used in the excerpt are defined in the demo.',
      },
      {
        title: 'Configure asynchronous supplier search',
        description: 'AMB.lookup() configures search by code, name and city. The HTTP request uses request, normally fetch, and MSW simulates the local response. mapToRow updates code, name and city together.',
        note: 'The editor supports autocomplete and a search dialog, also accessible with F2. The dialog is created during initialization and destroyed during cleanup; the excerpt shows the Supplier column configuration.',
        extra: 'Autocomplete suggests codes; the dialog also supports searching by name and city.',
      },
      {
        title: 'Handle asynchronous saving',
        description: 'AMB Grid tracks rows while the application communicates with the backend. The demo validates changes and prepares a payload of valid rows; prepareSave handles confirmation when saving partially.',
        note: 'After confirmation, sendValidChanges submits payload.changes over HTTP and MSW simulates the response. The demo distinguishes HTTP errors, invalid responses and local reconciliation errors; the latter do not imply an automatic retry. The excerpts omit secondary checks, including request cancellation.',
        extra: 'After checking the response, applyBackendIds() assigns identifiers and markRowsSaved() acknowledges only saved rows. Invalid rows remain available for correction.',
      },
    ],
  },
} as const;

// A small, local tokenizer for these fixed excerpts. React escapes all text.
function ReactGuideCodePanel({ code, label, language, syntax }: { code: string; label: string; language: Language; syntax: 'TSX' | 'TypeScript' }) {
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const operation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { operation.current += 1; if (timer.current) clearTimeout(timer.current); }, []);
  const copyText = async () => {
    const id = ++operation.current;
    if (timer.current) clearTimeout(timer.current);
    setStatus('idle');
    let result: 'success' | 'error' = 'success';
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(code);
    } catch { result = 'error'; }
    if (id !== operation.current) return;
    setStatus(result);
    timer.current = setTimeout(() => { if (id === operation.current) setStatus('idle'); }, 1600);
  };
  const caption = status === 'success' ? (language === 'it' ? 'Copiato' : 'Copied')
    : status === 'error' ? (language === 'it' ? 'Copia non riuscita' : 'Copy failed')
      : (language === 'it' ? 'Copia' : 'Copy');
  const tokens = code.split(/(\/\/[^\n]*|'[^'\n]*'|"[^"\n]*"|`[^`]*`|\b(?:const|let|if|return|useEffect|useRef|useState|useCallback|async|await|as|new|typeof|true|false|null)\b|\bAMB\b|\b\d+\b|\b[A-Za-z_$][\w$]*(?=\())/g);
  return (
    <div className="react-start-panel">
      <div className="react-start-panel__header"><span>{syntax}</span><button type="button" className="react-start-panel__copy" data-status={status} onClick={() => void copyText()} aria-label={`${caption}: ${label}`}>
        {status === 'success' ? <Check aria-hidden="true" size={14} strokeWidth={2} /> : <Copy aria-hidden="true" size={14} strokeWidth={2} />}<span>{caption}</span>
      </button></div>
      <span className="react-start-panel__live" aria-live="polite">{status === 'idle' ? '' : caption}</span>
      <pre aria-label={label} className="react-start-code" tabIndex={0}><code>{tokens.map((token, index) => {
      const kind = token.startsWith('//') ? 'comment'
        : /^['"`]/.test(token) ? 'string'
          : token === 'AMB' ? 'api'
            : /^\d+$/.test(token) ? 'number'
              : /^(const|let|if|return|async|await|as|new|typeof|true|false|null)$/.test(token) ? 'keyword'
                : index % 2 === 1 ? 'function' : undefined;
      return kind ? <span className={`react-start-token--${kind}`} key={index}>{token}</span> : token;
    })}</code></pre>
    </div>
  );
}

const stepCode = [
  [snippets.lifecycle],
  [snippets.state, snippets.events],
  [snippets.lookup, snippets.editor],
  [snippets.request, snippets.acknowledge],
];

const inlineTerms = /(useRef|useEffect|InventoryGrid|InventoryShell|onStateChange|getStateReport\(\)|getSavePayload\(\)|inventorySnapshot\(\)|onCrud\(\)|on\(\)|off\(\)|AMB\.lookup\(\)|mapToRow|request|fetch|prepareSave|sendValidChanges|payload\.changes|data: \[\])/g;
function GuideParagraph({ text }: { text: string }) {
  return <p>{text.split(inlineTerms).map((part, index) => index % 2 ? <code key={index}>{part}</code> : part)}</p>;
}

export function ReactGettingStarted({ language }: { language: Language }) {
  const text = copy[language];
  return (
    <section aria-labelledby="react-getting-started-title" className="react-start-guide" id="react-getting-started">
      <header className="react-start-guide__heading">
        <p className="react-start-guide__kicker">REACT · TYPESCRIPT</p>
        <h2 id="react-getting-started-title">{text.title}</h2>
        <p>{text.intro}</p>
        <p>{text.introDetail}</p>
        <p>{text.disclaimer}</p>
        <p className="react-start-guide__install">{text.installPrompt} <a href="/install/">{text.installLink}</a></p>
      </header>
      <ol className="react-start-guide__steps">
        {text.steps.map((step, index) => (
          <li className="react-start-step" key={index}>
            <div className="react-start-step__body">
              <div className="react-start-step__heading"><span aria-hidden="true" className="react-start-step__number">{index + 1}</span><h3>{step.title}</h3></div>
              <GuideParagraph text={step.description} />
              <GuideParagraph text={step.note} />
              <GuideParagraph text={step.extra} />
            </div>
            <div className="react-start-step__code">{stepCode[index].map((code, block) => <ReactGuideCodePanel code={code} key={block} language={language} syntax={index === 0 || (index === 1 && block === 0) ? 'TSX' : 'TypeScript'} label={`${step.title} — ${text.codeLabel} ${block + 1}`} />)}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}
