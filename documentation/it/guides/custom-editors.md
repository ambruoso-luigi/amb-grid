# Editor personalizzati

La proprietà `editor` della definizione può ricevere una funzione compatibile con il contratto dell'editor del motore sottostante. AMB gestisce la colonna e il ciclo CRUD; l'editor costruisce la propria interfaccia e comunica conferma o annullamento tramite le callback ricevute.

## Un editor inline {#example}

```js
function referenceEditor(cell, onRendered, success, cancel) {
  const input = document.createElement('input');
  input.type = 'text';
  input.value = String(cell.getValue() ?? '');
  let closed = false;

  function finish(commit) {
    if (closed) return;
    closed = true;
    if (commit) {
      success(input.value.trim());
      if (input.isConnected) { closed = false; return; }
    } else cancel();
    input.removeEventListener('keydown', onKeyDown);
    input.removeEventListener('blur', onBlur);
  }
  function onKeyDown(event) {
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      finish(event.key === 'Enter');
    }
  }
  function onBlur() { finish(true); }
  input.addEventListener('keydown', onKeyDown);
  input.addEventListener('blur', onBlur);
  onRendered(() => { input.focus(); input.select(); });
  return input;
}

const column = { title: 'Reference', field: 'reference', editor: referenceEditor };
```

`cell` fornisce il valore iniziale; `onRendered` registra il focus dopo l'inserimento dell'elemento. `success(value)` consegna il valore alla griglia, `cancel()` abbandona la modifica. L'esempio conferma anche alla perdita del focus, impedisce chiamate duplicate e mantiene i listener se la validazione blocca la chiusura. Le risorse legate solo all'elemento vengono rilasciate con esso; se si aggiungono listener globali, timer o popup, l'applicazione deve prevederne la pulizia anche in caso di annullamento, rimozione della vista e distruzione della griglia.

## Integrazione {#integration}

Non aggiornare direttamente i dati di riga per simulare una conferma: ciò può aggirare il tracking. Il normale controllo di editabilità e le protezioni sulle righe eliminate restano applicabili. La conferma è locale, non salva sul backend; definisci le [regole AMB](./validation-rules-custom-validators) separatamente. La gestione di `Tab`, blur e tasti personalizzati deve essere coerente con l'interazione scelta dall'applicazione e con il contratto del motore: l'esempio gestisce esplicitamente solo `Enter` ed `Escape`.
