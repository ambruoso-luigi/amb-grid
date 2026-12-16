# Eventi e interazione applicativa

L'applicazione può osservare eventi del runtime tramite il controller e ricevere separatamente eventi CRUD AMB. Le callback non implicano salvataggio, validazione completa o un ordine generale garantito tra canali.

## Sottoscrizioni {#events}

```js
const onEdited = cell => console.log(cell.getField(), cell.getValue());
const onSelection = (data, rows) => console.log(data.length, rows.length);
grid.on('cellEdited', onEdited);
grid.on('rowSelectionChanged', onSelection);
const unsubscribeCrud = grid.onCrud('row-state-changed', ({ key, nextState }) => {
  console.log(key, nextState);
});

// When the application view is disposed:
grid.off('cellEdited', onEdited);
grid.off('rowSelectionChanged', onSelection);
unsubscribeCrud();
```

`grid.on(name, callback)` e `grid.off(name, callback)` gestiscono registrazioni applicative per eventi del runtime come `cellClick`, `rowClick`, `cellEditing`, `cellEdited`, `cellEditCancelled`, `rowSelectionChanged` e `tableBuilt`. Le firme dipendono dall'evento: ad esempio `cellEdited` riceve un componente cella, mentre `rowSelectionChanged` riceve dati e componenti selezionati. `off(name)` senza callback rimuove le registrazioni applicative di quel nome, non i listener interni AMB. Usa il riferimento `grid` acquisito dall'applicazione anziché affidarti a `this` nella callback.

`onCrud()` è un canale separato e restituisce una funzione di annullamento; `offCrud(name, callback)` rimuove una callback specifica. Comprende `row-state-changed`, `row-saved`, `cell-error`, `cell-error-cleared`, `row-error` e `row-error-cleared`. Questi eventi descrivono stato e errori applicativi tracciati; non confonderli con i marcatori di validazione nativi. Una definizione di colonna può anche fornire callback runtime come `cellEdited`. Eventi DOM e callback delle demo appartengono invece al componente che li registra; l'accesso diretto `grid.table.on(...)` è avanzato e richiede pulizia separata.

## Controlli applicativi {#controls}

```js
function attachControls(grid, addButton, checkButton) {
  const add = () => { grid.addRow({ name: '' }); };
  const check = () => {
    const report = grid.validateChanges();
    const changes = grid.getChanges();
    console.log(report, changes);
  };
  addButton.addEventListener('click', add);
  checkButton.addEventListener('click', check);
  return () => {
    addButton.removeEventListener('click', add);
    checkButton.removeEventListener('click', check);
  };
}
```

I pulsanti sono dell'applicazione. AMB dispone anche di una toolbar configurabile; le toolbar grafiche delle demo possono aggiungere logica propria. L'applicazione decide quando validare, inviare dati al backend e confermare la risposta. Vedi [Modifiche e payload](./changes-save-payload) e [Validazione](./validation-lifecycle-errors).

## Lifecycle {#cleanup}

Registra i listener una sola volta per istanza e rimuovili quando la vista non li usa più. `grid.destroy()` rilascia le sottoscrizioni gestite dal controller e le risorse AMB, ma l'applicazione resta responsabile dei propri listener DOM, richieste e risorse esterne. Durante la distruzione le normali callback `grid.on` cessano di ricevere eventi; `tableDestroyed` è l'eccezione conclusiva. Non riutilizzare il controller distrutto.
