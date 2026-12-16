# Selezione e intervalli

Il focus indica dove arriva l'interazione da tastiera; la selezione delle righe identifica righe scelte; un intervallo identifica celle. Nessuno di questi stati, da solo, modifica il payload CRUD.

## Selezione delle righe {#rows}

```js
const grid = AMB.table({
  selector: '#people-grid', data: people, columns,
  selectionColumn: { enabled: true, mode: 'multiple' }
});

grid.selectRow(1);
const selected = grid.getSelectedData();
grid.deselectRow(1);
grid.clearSelection();
```

`mode: 'single'` mantiene una sola riga selezionata; `'multiple'` consente più righe. Nella colonna gestita il click sulla checkbox oppure `Enter` o `Space` cambia selezione; navigare o modificare altre celle non la cambia. Sono disponibili `isRowSelected(id)` e `toggleSelectRow(id)`. `selectRow()` e `deselectRow()` agiscono su un identificativo backend o temporaneo alla volta. `getSelectedRows()` e `getSelectedData()` restituiscono dati, mentre `getSelectedRowComponents()` restituisce componenti runtime: tratta i risultati come sola lettura e usa le API gestite per le modifiche.

## Intervalli di celle {#ranges}

In una configurazione separata, `selectableRange: true` abilita gli intervalli del motore. Il motore avverte che la selezione di intervalli non può essere usata insieme alla selezione di righe: non combinarla con `selectionColumn` abilitata. Il trascinamento e `Shift` con il click possono estendere l'intervallo; altre interazioni da tastiera e i limiti dipendono dalla configurazione runtime e dalla navigazione AMB. Non attribuire automaticamente copia, incolla o riempimento alla sola selezione.

```js
const rangeGrid = AMB.table({
  selector: '#range-grid', data: people, columns,
  selectableRange: true, selectableRangeClearCellsValue: null
});
// After the table has initialized:
const first = rangeGrid.getRowCell(1, 'name');
const last = rangeGrid.getRowCell(2, 'department');
if (first && last) {
  const range = rangeGrid.addRange(first, last);
  const data = rangeGrid.getRangeData(range);
  rangeGrid.removeRange(range);
}
```

`getRanges()` e `getRangesData()` leggono gli intervalli correnti; `getRangeCells()`, `getRangeRows()`, `getRangeColumns()` e `getRangeBounds()` espongono riferimenti runtime. `setRangeBounds()` modifica i confini. Per cancellare valori attraverso il CRUD usa `clearRangeValues(range)`: raggruppa una patch per riga, esclude campi tecnici e usa `selectableRangeClearCellsValue` (`undefined` se omesso). Le operazioni dirette sui componenti, compresa la cancellazione nativa, possono aggirare il tracking.

## Vista e dati {#lifecycle}

Ordinamento, filtro e paginazione cambiano le righe visualizzate; aggiornamento o sostituzione del dataset possono cambiare i componenti runtime. Non assumere che un intervallo visuale o un riferimento rimanga valido dopo tali operazioni: rileggi lo stato corrente. Una riga eliminata può restare nel dataset CRUD fino alla conferma; selezione e visibilità non equivalgono a salvataggio o eliminazione. Per azioni applicative su righe selezionate risolvi gli identificativi e usa le [operazioni CRUD](./crud-operations); l'editing resta distinto dalla selezione.
