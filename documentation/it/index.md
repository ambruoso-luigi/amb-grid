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
```

Quando la vista che ospita la griglia viene rimossa, libera il controller:

```js
grid.destroy();
```

## Prossimi passi

Consulta la [guida CRUD e stati delle righe](./guides/crud-row-states), la guida all'[installazione](./getting-started/installation) e gli <a href="/#feature-examples" target="_self">esempi funzionali</a>. Sono disponibili demo <a href="/#getting-started-javascript" target="_self">JavaScript</a>, <a href="/#getting-started-react" target="_self">React</a>, <a href="/vue/" target="_self">Vue</a> e <a href="/angular/" target="_self">Angular</a>.
