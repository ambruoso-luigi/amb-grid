# Calcoli delle colonne e aggregazioni personalizzate

`topCalc` e `bottomCalc` configurano risultati rispettivamente sopra e sotto i dati. Le funzioni integrate supportate sono `sum`, `avg`, `min`, `max`, `count`, `unique` e `concat`; il motore esegue il calcolo e AMB applica le regole del ciclo CRUD.

## Configurazione e presentazione {#configuration}

```js
const columns = [
  { title: 'Quantity', field: 'quantity', topCalc: 'sum',
    topCalcFormatter: AMB.formatters.calculation({ label: 'TOTAL:' }) },
  { title: 'Price', field: 'price', bottomCalc: 'avg',
    bottomCalcParams: { precision: false },
    bottomCalcFormatter: AMB.formatters.calculation({
      label: 'AVG:', formatValue: value => Number(value).toFixed(2)
    }) }
];
```

`AMB.formatters.calculation()` presenta il risultato senza cambiarlo; accetta anche `className`. `topCalcParams` e `bottomCalcParams` possono essere oggetti o funzioni dei valori e dati correnti. In una griglia raggruppata la configurazione runtime `columnCalcs` determina la presentazione a livello di tabella, gruppi o entrambi.

`sum` somma, `avg` calcola la media, `min` e `max` gli estremi, `count` conta, `unique` conta valori distinti e `concat` concatena i valori. I sette calcoli integrati ignorano `null`, `undefined` e `''`, ma non una stringa di soli spazi. `count` conta i valori truthy residui, non tutte le righe: `0` e `false` non incrementano il conteggio. Le operazioni numeriche usano le conversioni del motore: `sum` tratta i valori non numerici come zero, mentre `avg`, `min` e `max` non garantiscono l'esclusione di valori non numerici. Valida e normalizza i dati quando necessario.

## Aggregazione personalizzata {#custom}

```js
function totalValue(values, rows, params) {
  return rows.reduce((total, row, index) => {
    const price = values[index];
    if (price == null || price === '' || row.quantity == null || row.quantity === '') return total;
    const amount = Number(price), quantity = Number(row.quantity);
    return Number.isFinite(amount) && Number.isFinite(quantity)
      ? total + amount * quantity * params.multiplier : total;
  }, 0);
}
const column = { title: 'Price', field: 'price', topCalc: totalValue,
  topCalcParams: { multiplier: 1 },
  topCalcFormatter: AMB.formatters.calculation({ label: 'VALUE:' }) };
```

La funzione riceve `(values, rows, params)` e restituisce il risultato. `values` e `rows` sono corrispondenti per indice; le righe eliminate sono già escluse, ma i valori vuoti restano disponibili alla funzione personalizzata. L'applicazione decide come interpretarli. Le funzioni di parametri dinamici ricevono gli stessi input filtrati secondo il tipo di calcolo.

## Ambito e aggiornamento {#lifecycle}

I calcoli operano sulle righe runtime attive dopo i filtri, non sul payload CRUD né necessariamente sulle sole righe visibili nella pagina. In paginazione locale l'ambito è quello delle righe attive prima della suddivisione in pagine; con dati remoti dipende da ciò che il motore ha caricato. Gruppi e configurazione del motore influenzano la forma dei risultati.

Righe `clean`, `saved`, `new` e `modified` partecipano con i dati correnti. Una riga `deleted` non partecipa anche se è ancora visibile e presente nel report o nel payload; dopo il rollback torna a partecipare. Caricamenti, modifiche confermate, inserimenti, eliminazioni, rollback e filtri aggiornano i calcoli attraverso il ciclo runtime; per aggiornamenti programmatici esterni o un ricalcolo richiesto dall'applicazione usa `grid.recalc()`, poi leggi `grid.getCalcResults()` come risultato in sola lettura. Il calcolo frontend non sostituisce verifiche contabili o finanziarie del backend. Vedi [Modifiche e payload](./changes-save-payload).

Apri gli <a href="/#feature-examples" target="_self">esempi funzionali</a> e seleziona **Column calculations**.

## Esempio interattivo {#interactive-example}

Modifica una quantità e conferma la modifica: il totale della colonna si aggiorna automaticamente.

<InteractiveExample example="calculations" locale="it" />
