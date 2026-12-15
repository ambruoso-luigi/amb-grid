# Introduzione

AMB Grid è una libreria di griglie CRUD indipendente dal framework per applicazioni business. Coordina editing, validazione, stati delle righe, rollback e preparazione delle modifiche per il salvataggio.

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

// Alla distruzione della vista:
grid.destroy();
```

## Prossimi passi

Consulta la [guida CRUD & Row States](./guides/crud-row-states), la guida all'[installazione](./getting-started/installation) e gli <a href="/#feature-examples" data-no-router>esempi funzionali</a>. Sono disponibili demo <a href="/#getting-started-javascript" data-no-router>JavaScript</a>, <a href="/#getting-started-react" data-no-router>React</a>, <a href="/vue/" data-no-router>Vue</a> e <a href="/angular/" data-no-router>Angular</a>.
