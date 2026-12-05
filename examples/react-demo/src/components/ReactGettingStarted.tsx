import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

type Language = 'it' | 'en';

// Display-only excerpts: never execute these strings or mount another grid.
const snippets = {
  lifecycle: `const gridElementRef = useRef<HTMLDivElement | null>(null);
useEffect(() => {
  if (!gridElementRef.current) return;
  const grid = AMB.table({
    selector: gridElementRef.current, data: [], toolbar: false,
    columns: [{ title: 'Product name', field: 'productName' }],
  });
  return () => grid.destroy();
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

return () => {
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
// In effect cleanup: supplierDialog.destroy();`,
  request: `function reviewChanges(grid: InventoryGridController): SaveReview {
  grid.validateChanges();
  const report = grid.getStateReport();
  const payload = grid.getSavePayload({
    savePolicy: 'valid-only', includeInvalid: true,
  });
  return { report, payload, signature: JSON.stringify({
    changes: payload.changes, invalid: report.invalidChangedRows,
  }) };
}

// Excerpt from prepareSave: save gate, feedback and tutorial notifications omitted.
const prepareSave = async (confirmed?: SaveReview) => {
  if (!grid) return;
  const ticket = tutorialRef.current?.capture() ?? null;
  const current = reviewChanges(grid);
  syncFromGrid(grid);
  if (!current.payload.canSave) { setReview(current); return; }
  if (confirmed && current.signature !== confirmed.signature) {
    setReview(current); return;
  }
  if (!confirmed && current.payload.isPartialSave) {
    setReview(current);
    setPartialSaveOpen(true);
    return;
  }
  await sendReviewedChanges(current, Boolean(confirmed), ticket);
};
// PartialSaveAlert onConfirm: () => review && void prepareSave(review)`,
  acknowledge: `async function sendValidChanges(
  grid: InventoryGridController, current: SaveReview,
  send: typeof fetch = fetch, signal?: AbortSignal,
) {
  const candidates = current.report.validChangedRows.map(
    ({ key, tempId, state }) => ({ key, tempId, state }),
  );
  const response = await send('/api/products/save', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(current.payload.changes),
  });
  if (!response.ok) throw new Error(\`POST /api/products/save failed with \${response.status}\`);
  try {
    // The demo also verifies the Content-Type before parsing JSON.
    const result = await response.json() as { insertedIds: { tempId?: string; id: number }[] };
    signal?.throwIfAborted();
    if (!result || !Array.isArray(result.insertedIds) || !result.insertedIds.every(
      item => item && Number.isSafeInteger(item.id)
        && (item.tempId === undefined || typeof item.tempId === 'string')
    )) throw new Error('Invalid save response');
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
    if (!grid.markRowsSaved(identifiers)) throw new Error('Rows could not be acknowledged');
    return { identifiers, status: response.status };
  } catch (error) {
    throw new Error('Local reconciliation failed after server response', { cause: error });
  }
}`,
} as const;

const copy = {
  it: {
    title: 'Inizia con AMB Grid in React',
    intro: "Scopri come integrare AMB Grid in un'applicazione React con TypeScript attraverso quattro passaggi: inizializzazione, sincronizzazione dello stato, ricerca asincrona e salvataggio delle modifiche.",
    introDetail: "Gli esempi sono estratti dal gestionale dimostrativo e illustrano come utilizzare le API pubbliche della libreria all'interno di un'architettura React.",
    disclaimer: "Gli estratti evidenziano specifici aspetti dell'integrazione e non costituiscono un'applicazione completa.",
    installPrompt: 'Devi ancora installare AMB Grid?',
    installLink: 'Vai alla pagina Installazione →',
    codeLabel: 'Codice TypeScript / TSX',
    steps: [
      {
        title: 'Integra AMB Grid nel lifecycle React',
        description: 'React gestisce il contenitore HTML, mentre AMB Grid si occupa della costruzione e del funzionamento della griglia. Attraverso useRef e useEffect, la libreria si integra direttamente nel ciclo di vita del componente, anche con StrictMode attivo.',
        note: 'La disattivazione della toolbar integrata tramite toolbar: false consente di realizzare controlli applicativi personalizzati, mantenendo le funzionalità della griglia accessibili attraverso le API pubbliche.',
        extra: "Il cleanup dell'effetto distrugge l'istanza e ne rilascia le risorse. Il controller è disponibile immediatamente, mentre l'evento tableBuilt segnala il completamento della costruzione. Nell'esempio, la griglia parte da un dataset vuoto in attesa dei dati gestiti dall'applicazione. L'estratto utilizza un array di dipendenze vuoto perché non dipende da valori reattivi esterni. L'applicazione rimane responsabile delle proprie operazioni asincrone.",
      },
      {
        title: 'Sincronizza AMB Grid con lo stato React',
        description: 'AMB Grid gestisce dati, validazione e stati CRUD; React coordina lo stato dell’interfaccia. Attraverso gli eventi della griglia, InventoryGrid comunica le variazioni a InventoryShell mediante onStateChange.',
        note: 'getStateReport() e getSavePayload() restituiscono le informazioni; setSnapshot() e setPayload() aggiornano lo stato React senza duplicare gli stati CRUD. inventorySnapshot() è un helper applicativo per le card; i totali inferiori usano i calcoli delle colonne.',
        extra: 'Il cleanup rimuove le sottoscrizioni: onCrud() restituisce una funzione di disiscrizione, mentre quelle create con on() vengono rimosse tramite off().',
      },
      {
        title: 'Configura una ricerca asincrona dei fornitori',
        description: 'AMB Grid permette lookup asincroni collegati a servizi applicativi. La ricerca usa richieste HTTP tramite request, la funzione iniettata normalmente corrispondente a fetch; MSW intercetta le richieste e simula il backend senza un server dedicato.',
        note: 'L’editor completa automaticamente il codice del fornitore oppure apre con F2 un dialogo di ricerca per codice, nome e città. Il dialogo viene distrutto durante il cleanup.',
        extra: 'Attraverso mapToRow, la selezione aggiorna contemporaneamente codice, nome e città nella riga.',
      },
      {
        title: 'Gestisci il salvataggio asincrono',
        description: 'AMB Grid tiene traccia delle modifiche e prepara il payload, mentre React comunica con il backend. Prima dell’invio la demo valida le modifiche e, se coesistono righe valide e righe con errori, consente la conferma del salvataggio parziale.',
        note: 'Dopo la conferma, prepareSave esegue una nuova validazione e confronta la signature con il riepilogo approvato. Prima di riallineare le righe locali, sendValidChanges verifica che l’operazione non sia stata invalidata attraverso il segnale di annullamento; il controllo non annulla un’operazione già elaborata dal backend.',
        extra: 'applyBackendIds() associa gli identificativi restituiti e markRowsSaved() conferma solo le righe salvate. Un errore HTTP è distinto da una risposta non valida o da un errore di riallineamento: dopo una risposta positiva la demo li raccoglie in “Local reconciliation failed after server response”. Il backend potrebbe aver già elaborato le modifiche, quindi non viene suggerito un nuovo invio automatico. Gli estratti omettono save gate, feedback, notifiche del tutorial e controllo del tipo della risposta.',
      },
    ],
  },
  en: {
    title: 'Get started with AMB Grid in React',
    intro: 'Learn how to integrate AMB Grid into a React application with TypeScript in four steps: initialization, state synchronization, asynchronous search, and saving changes.',
    introDetail: "The examples are drawn from the inventory demonstration and illustrate how to use the library's public APIs within a React architecture.",
    disclaimer: 'The excerpts highlight specific aspects of the integration and do not constitute a complete application.',
    installPrompt: 'Still need to install AMB Grid?',
    installLink: 'Go to the Installation page →',
    codeLabel: 'TypeScript / TSX code',
    steps: [
      {
        title: 'Integrate AMB Grid into the React lifecycle',
        description: 'React manages the HTML container, while AMB Grid handles the construction and operation of the grid. Through useRef and useEffect, the library integrates directly into the component lifecycle, including when StrictMode is enabled.',
        note: 'Disabling the built-in toolbar through toolbar: false allows developers to create custom application controls while keeping grid functionality accessible through the public APIs.',
        extra: 'The effect cleanup destroys the instance and releases its resources. The controller is available immediately, while the tableBuilt event signals that construction is complete. In this example, the grid starts with an empty dataset while waiting for application-managed data. The excerpt uses an empty dependency array because it does not depend on external reactive values. The application remains responsible for its own asynchronous operations.',
      },
      {
        title: 'Synchronize AMB Grid with React state',
        description: 'AMB Grid manages data, validation and row CRUD states; React coordinates application interface state. Through grid events, InventoryGrid communicates changes to InventoryShell using onStateChange.',
        note: 'getStateReport() and getSavePayload() provide information; setSnapshot() and setPayload() update React state without duplicating CRUD tracking. inventorySnapshot() is an application helper for the cards; bottom totals use column calculations.',
        extra: 'Cleanup removes subscriptions: onCrud() returns an unsubscribe function, while subscriptions created with on() are removed with off().',
      },
      {
        title: 'Configure asynchronous supplier search',
        description: 'AMB Grid supports asynchronous lookups connected to application services. Supplier search uses HTTP through request, the injected function normally corresponding to fetch; MSW intercepts requests and simulates backend responses without a dedicated server.',
        note: 'The editor supports automatic supplier code completion and a search dialog, accessible through F2, for code, name and city. The dialog is destroyed during cleanup.',
        extra: 'Through mapToRow, selecting a supplier updates the row’s code, name and city together.',
      },
      {
        title: 'Handle asynchronous saving',
        description: 'AMB Grid tracks changes and prepares the payload while React communicates with the backend. Before submission, the demo validates changes and allows partial-save confirmation when valid and invalid rows coexist.',
        note: 'After confirmation, prepareSave validates again and compares the signature with the approved review. Before reconciling local rows, sendValidChanges checks that the operation has not been invalidated through the abort signal; this does not undo work already processed by the backend.',
        extra: 'applyBackendIds() assigns returned identifiers and markRowsSaved() acknowledges only saved rows. HTTP errors are distinct from invalid responses or reconciliation errors: after a successful response, the demo wraps the latter as “Local reconciliation failed after server response”. The backend may already have processed the changes, so an automatic retry is not suggested. The excerpts omit the save gate, feedback, tutorial notifications and response content-type check.',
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

const inlineTerms = /(useRef|useEffect|StrictMode|tableBuilt|toolbar: false|InventoryGrid|InventoryShell|onStateChange|getStateReport\(\)|getSavePayload\(\)|inventorySnapshot\(\)|onCrud\(\)|on\(\)|off\(\)|AMB\.lookup\(\)|mapToRow|request|fetch|prepareSave|sendValidChanges|payload\.changes|data: \[\])/g;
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
