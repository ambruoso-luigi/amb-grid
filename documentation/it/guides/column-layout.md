# Layout e visibilità delle colonne

Le modifiche di presentazione runtime controllano l'aspetto delle colonne esistenti. Non salvano i dati business né modificano direttamente lo stato CRUD.

## Visibilità {#visibility}

```js
grid.hideColumn('active');
const visible = grid.isColumnVisible('active');
grid.showColumn('active');
grid.toggleColumn('active');
```

Nascondere conserva definizione e valori delle righe; `isColumnVisible()` restituisce `false` per una colonna nascosta o non disponibile. Al contrario, [eliminare una colonna](./column-definitions#remove-replace) modifica l'albero applicativo ma non elimina i valori del field dalle righe.

## Larghezza, titolo e ordine {#presentation}

```js
const width = grid.getColumnWidth('name');
grid.setColumnWidth('name', 200);
await grid.setColumnTitle('name', 'Full name');
grid.moveColumn('active', 'name', true);
```

Larghezza e visibilità appartengono al layout runtime. `setColumnTitle()` cambia il titolo runtime e può ricostruire il componente colonna; acquisisci un nuovo riferimento dopo l'operazione. `moveColumn(column, target, after)` colloca una colonna rispetto a un'altra; `true` significa dopo. I gruppi fanno parte della struttura e possono contenere colonne figlie. Usa `getColumns(true)` per esaminare la gerarchia.

Aggiornare una definizione applica una patch superficiale alla configurazione strutturale, mentre queste operazioni agiscono sulla presentazione runtime. Sostituire l'intero albero può perdere la presentazione solo runtime se non è rappresentata nelle nuove definizioni.

## Salvataggio e ripristino del layout {#persistence}

L'applicazione può conservare il layout effettivo restituito dalla griglia e riapplicarlo successivamente. Ad esempio:

```js
const layout = grid.getColumnLayout();
localStorage.setItem('people-grid-layout', JSON.stringify(layout));

// Dopo aver ricreato la griglia con definizioni di colonna compatibili:
const stored = localStorage.getItem('people-grid-layout');
if (stored) {
  try {
    const restored = grid.setColumnLayout(JSON.parse(stored));
    if (!restored) console.warn('Column layout could not be applied');
  } catch (error) {
    console.warn('Invalid stored layout', error);
  }
}
```

Persistenza e gestione degli errori sono responsabilità dell'applicazione. Il layout descrive ordine, dimensioni, visibilità, gruppi e proprietà configurate per la persistenza; non è un insieme completo di definizioni delle colonne. L'applicazione del layout lo unisce alle definizioni correnti e può ricostruire i componenti: acquisisci nuovamente i riferimenti. È distinto dal tracking CRUD e dal salvataggio dei dati sul backend.

Per larghezze iniziali, classi CSS e adattamento agli schermi ridotti consulta [Dimensionamento, stile e responsive](./column-sizing-responsive).
