# Introduzione

AMB Grid è una libreria di griglie CRUD indipendente dal framework per applicazioni business. Offre editor e validazione delle celle, gestione degli stati delle righe, rollback e preparazione delle modifiche per il salvataggio. Include inoltre ricerca, filtri, ordinamento, paginazione, selezione, lookup ed esportazione.

## Applicazione, contenitore e griglia

L'applicazione crea il contenitore DOM e mantiene il controller restituito da `AMB.table()`. AMB Grid gestisce la griglia nel contenitore; l'applicazione resta responsabile di dati, richieste al backend e ciclo di vita della propria vista.

## Un primo esempio

```html
<div id="people-grid"></div>
```

```js
import { AMB } from 'amb-grid';
import 'amb-grid/style.css';

const grid = AMB.table({
  selector: '#people-grid',
  data: [{ id: 1, name: 'Ada Lovelace' }],
  columns: [{ title: 'Name', field: 'name', editor: AMB.editors.text() }]
});
```

Quando la vista che ospita la griglia viene rimossa, libera il controller:

```js
grid.destroy();
```

## Accessi rapidi

### Installazione e avvio rapido

- [Installazione](./getting-started/installation): requisiti, pacchetto e foglio di stile.
- [Avvio rapido](./getting-started/quick-start): crea e usa la tua prima griglia.

### Concetti fondamentali e configurazione

- [Concetti fondamentali](./getting-started/core-concepts): controller, dati e ciclo di vita.
- [Configurazione della griglia](./getting-started/grid-configuration) e [definizione delle colonne](./guides/column-definitions).

### Guide pratiche

- [CRUD e stati delle righe](./guides/crud-row-states) e [preparazione delle modifiche](./guides/changes-save-payload).
- [Modifica delle celle](./guides/editing-configuration-lifecycle) e [validazione](./guides/validation-lifecycle-errors).
- [Ricerca, filtri, ordinamento e paginazione](./guides/sorting-pagination-filtering) e [lookup multicampo](./guides/lookup-multifield).
- [Sicurezza](./guides/security): responsabilità di applicazione e backend.
- <a href="/#feature-examples" target="_self">Esempi funzionali</a>.

### Riferimento API

- [Namespace AMB](./api/amb-namespace) e [Grid Controller](./api/grid-controller).
- [Configurazione generale](./api/table-general) e [configurazione delle colonne](./api/column-configuration).

### Integrazioni

Guide di integrazione: [JavaScript (ES Modules)](./integrations/javascript), [React](./integrations/react), [Vue](./integrations/vue), [Angular](./integrations/angular) e [applicazioni legacy (UMD)](./integrations/legacy).

Esplora le demo per <a href="/#getting-started-javascript" target="_self">JavaScript</a>, <a href="/#getting-started-react" target="_self">React</a>, <a href="/vue/" target="_self">Vue</a> e <a href="/angular/" target="_self">Angular</a>.

### Risorse e release

[Risorse ufficiali e versione documentata](./resources).
