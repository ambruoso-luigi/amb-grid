# Configurazione e ciclo di vita dell'editing

L'applicazione definisce l'editor della colonna e le condizioni di editabilità; AMB coordina l'interazione con il ciclo CRUD e la validazione. Confermare un valore nella griglia **non** lo invia al backend.

## Configurazione {#configuration}

```js
const grid = AMB.table({
  selector: '#people-grid', data: people,
  cellEditing: { mouseTrigger: 'double-click' },
  columns: [
    { title: 'ID', field: 'id' },
    { title: 'Name', field: 'name', editor: AMB.editors.text({ trim: true }),
      editable: cell => !cell.getRow().getData().locked }
  ]
});
```

Il trigger predefinito è `'double-click'`: un click porta il focus e il doppio click apre l'editor. Con `'single-click'` il click può avviare subito l'editing. Una cella senza editor, con `editable: false` o con callback `editable(cell)` che restituisce `false` può essere navigabile ma non modificabile. L'editabilità è valutata al momento dell'azione. Le righe eliminate non sono destinazioni operative per l'editing; le colonne gestite di selezione e azioni non sono normali colonne dati.

## Apertura e chiusura {#lifecycle}

Su una cella idonea, `Enter` apre l'editor; negli editor inline standard `Enter` conferma e `Escape` annulla. Durante la navigazione `Tab` e `Shift+Tab` spostano il focus sulla cella dati successiva o precedente senza aprire un editor; durante l'editing confermano e aprono rispettivamente l'editor idoneo successivo o precedente. Una validazione che impedisce la chiusura mantiene attivo l'editor. Gli editor specializzati possono avere comandi propri: vedi [Editor integrati](./built-in-editors).

`grid.editCell(id, 'name')` richiede l'apertura senza forzare l'editabilità: `true` indica che la richiesta è stata delegata, non garantisce che l'editor sia aperto. `grid.cancelCellEdit(id, 'name')` richiede l'annullamento. I componenti e gli elementi runtime non sostituiscono le API gestite dal controller.

## Valore, CRUD e backend {#commit}

L'apertura non modifica il dato. Il valore nell'editor è temporaneo fino alla conferma; annullare non lo conferma. Una modifica confermata può aggiornare tracking e validazione AMB; lo stato della riga è distinto dalla sua validità. Anche un valore confermato rimane locale fino alla richiesta dell'applicazione e alla risposta positiva del backend. Usa [`getChanges()`](../api/grid-controller#getchanges) o [`getSavePayload()`](../api/grid-controller#getsavepayload) per preparare il flusso descritto in [Modifiche e payload](./changes-save-payload), e [Ciclo di validazione](./validation-lifecycle-errors) per controlli ed errori.
