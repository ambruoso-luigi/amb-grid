# Avvio rapido

Crea una griglia modificabile di persone in un'applicazione con bundler JavaScript. L'esempio completo riunisce i passaggi in un unico modulo.

## 1. Installa e importa {#install-import}

Installa `amb-grid` come descritto in [Installazione](./installation), quindi importa l'API pubblica e il foglio di stile:

```js
import { AMB } from 'amb-grid';
import 'amb-grid/style.css';
```

## 2. Crea il contenitore {#container}

Inserisci questo elemento nella pagina prima di inizializzare la griglia:

```html
<div id="people-grid"></div>
```

## 3. Definisci i dati {#data}

Ogni persona ha un `id` che identifica la riga e i campi mostrati dalle colonne:

```js
const people = [
  { id: 1, name: 'Ada Lovelace', active: true },
  { id: 2, name: 'Grace Hopper', active: false }
];
```

## 4. Definisci le colonne {#columns}

`field` collega ogni colonna a una proprietà dei dati. Il nome usa un editor testuale. La checkbox usa editor e formatter standard, che contrassegna il simbolo interattivo per il cambio di valore con il mouse.

```js
const columns = [
  { title: 'ID', field: 'id' },
  { title: 'Name', field: 'name', editor: AMB.editors.text() },
  { title: 'Active', field: 'active', editor: AMB.editors.checkbox(), formatter: AMB.formatters.checkbox() }
];
```

## 5. Inizializza la griglia {#initialize}

Passa a `AMB.table()` il selettore del contenitore, i dati e le colonne. Conserva il controller restituito per le operazioni successive:

```js
const grid = AMB.table({ selector: '#people-grid', data: people, columns });
```

## 6. Usa il controller {#controller}

Dopo le modifiche, leggi le variazioni locali correnti. L'operazione non invia dati al backend:

```js
const changes = grid.getChanges();
console.log(changes);
```

Il [riferimento del controller della griglia](../api/grid-controller#getchanges) descrive i gruppi restituiti.

## 7. Rilascia le risorse {#cleanup}

Quando la sezione della pagina o il componente proprietario viene rimosso, libera la griglia con `grid.destroy()`. Non chiamarlo subito dopo l'inizializzazione se la griglia deve rimanere visibile.

## Modulo completo {#complete}

Con il contenitore precedente nella pagina, questo modulo crea la griglia ed esporta le operazioni per l'applicazione proprietaria:

```js
import { AMB } from 'amb-grid';
import 'amb-grid/style.css';

const people = [
  { id: 1, name: 'Ada Lovelace', active: true },
  { id: 2, name: 'Grace Hopper', active: false }
];
const columns = [
  { title: 'ID', field: 'id' },
  { title: 'Name', field: 'name', editor: AMB.editors.text() },
  { title: 'Active', field: 'active', editor: AMB.editors.checkbox(), formatter: AMB.formatters.checkbox() }
];
const grid = AMB.table({ selector: '#people-grid', data: people, columns });

export const readPeopleChanges = () => grid.getChanges();
export const disposePeopleGrid = () => grid.destroy();
```

Chiama `readPeopleChanges()` quando necessario e `disposePeopleGrid()` quando rimuovi la vista. Continua con i [Concetti fondamentali](./core-concepts).

## Esempio interattivo {#interactive-example}

Carica la griglia e prova a modificare i valori. Le modifiche rimangono nella pagina.

<InteractiveExample example="quick-start" locale="it" />
