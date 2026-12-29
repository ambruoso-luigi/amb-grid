# Parser e conversione dei valori

Un parser trasforma esplicitamente un valore; un formatter ne modifica solo la visualizzazione e un validatore controlla una regola. Le factory `AMB.parsers` restituiscono oggetti con metodo `parse(value)`. La conversione non sostituisce validazione, regole applicative o controlli backend.

## Numeri e payload {#numbers}

```js
const priceParser = AMB.parsers.decimalToPayload();
const displayedInput = '12,50';
const backendValue = priceParser.parse(displayedInput); // '12.50'
const invalid = priceParser.parse('not-a-number'); // null
```

I parser numerici per payload producono normalmente stringhe, non numeri JavaScript, per evitare conversioni implicite di precisione. `integerToPayload()` è adatto a interi, non a codici con zeri iniziali. Separatore decimale, separatore delle migliaia, valori vuoti e segno sono configurabili; un input non riconosciuto può restituire `null`. Il risultato dipende dalle opzioni: non dedurre automaticamente che `null` significhi sempre errore quando è stato configurato anche come valore vuoto.

## Date e altre conversioni {#dates}

```js
const dateParser = AMB.parsers.dateToPayload({ inputFormats: ['dd/mm/yyyy'] });
const backendDate = dateParser.parse('20/07/2026'); // '2026-07-20'
const priority = AMB.parsers.custom(value => ({ High: 'H', Low: 'L' }[value] ?? null));
const backendPriority = priority.parse('High'); // 'H'
```

`date()` converte tra formati espliciti; `dateToPayload()` produce una data canonica e usa l'ordine `inputFormats` per interpretare input ambigui. Sono disponibili anche `dateTimeToPayload`, `timeToPayload`, `booleanToPayload` ed `emptyToNull`. I formati non implicano conversioni di fuso orario; controlla i requisiti del backend. Il parser `custom` esegue la funzione applicativa fornita.

## Quando avviene la conversione {#lifecycle}

Gli editor e i formatter possono usare proprie regole o parser interni, ma una factory creata dall'applicazione non viene applicata automaticamente a ogni modifica, caricamento, importazione o `getSavePayload()`. L'applicazione deve chiamare `parse()` nel punto scelto, ad esempio dopo aver letto il candidato CRUD e prima di inviarne una copia trasformata al backend. Non modificare direttamente gli snapshot restituiti dalla griglia. Un parser non cambia da solo il valore memorizzato né lo stato CRUD; per aggiornare una riga usa le [operazioni gestite](./batch-data-operations). Consulta [Modifiche e payload](./changes-save-payload) per il salvataggio.

Apri gli <a href="/#feature-examples" target="_self">esempi funzionali</a> e seleziona **Parsers**.
