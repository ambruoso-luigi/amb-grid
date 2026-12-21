# Configurazione della griglia

`AMB.table(options)` combina opzioni generali, dati e definizioni delle colonne. Questa introduzione presenta scelte comuni; non è un riferimento esaustivo delle opzioni.

## Contenitore e inizializzazione {#container}

Fornisci un selettore o un elemento HTML esistente. Crea il contenitore prima di chiamare la factory:

```js
const grid = AMB.table({
  selector: '#people-grid',
  data: [],
  columns: []
});
```

## Dati e identificatori delle righe {#data}

Passa gli oggetti riga in `data`. Assegna ai record esistenti identificatori stabili, ad esempio `{ id: 1, name: 'Ada' }`, affinché le operazioni del controller possano riferirsi ad essi. AMB tiene traccia anche degli identificatori temporanei delle nuove righe. Le operazioni successive sui dati appartengono al controller, non alle definizioni iniziali delle colonne.

## Colonne ed editor {#columns-editing}

Ogni colonna associa un `field` ai dati della riga. Configura l'editor sulla colonna e passa le opzioni specifiche alla relativa factory:

```js
const columns = [
  { title: 'Name', field: 'name', editor: AMB.editors.text(), required: true },
  {
    title: 'Active', field: 'active',
    editor: AMB.editors.checkbox({ mouseToggleTarget: 'cell' }),
    formatter: AMB.formatters.checkbox()
  }
];
```

`required` è una scorciatoia di validazione della colonna. L'opzione della checkbox appartiene al suo editor e consente di cambiare il valore facendo clic in qualsiasi punto della cella. Il target predefinito è il simbolo della checkbox. I [Concetti fondamentali](./core-concepts#editing-validation) distinguono editor, formatter, parser e validator.

## Navigazione e gesto di modifica {#navigation}

L'opzione generale `keyboardNavigation` configura i comandi di navigazione. `cellEditing.mouseTrigger` controlla il gesto del mouse che avvia la modifica:

```js
const interaction = {
  keyboardNavigation: { enabled: true },
  cellEditing: { mouseTrigger: 'single-click' }
};
```

Includi `interaction` con lo spread nelle opzioni passate a `AMB.table()`. Il trigger predefinito è `double-click`; un singolo click normalmente assegna il focus alla cella.

## Toolbar e selezione {#toolbar-selection}

La toolbar della griglia è basata su callback: non invia richieste né esegue autonomamente le proprie azioni. Può essere disabilitata. La colonna di selezione si abilita separatamente:

```js
const controls = {
  toolbar: false,
  selectionColumn: { enabled: true, mode: 'multiple' }
};
```

Includi `controls` con lo spread nelle opzioni della griglia. La selezione è distinta dalla modifica di un campo dati checkbox.

## Paginazione e gestione dei dati {#pagination}

Per la paginazione locale, configura la dimensione della pagina nella griglia:

```js
const pagination = { enabled: true, mode: 'local', pageSize: 10 };
// Nelle opzioni AMB.table: pagination
```

La paginazione controlla la presentazione dei dati disponibili. Quella remota è delegata al motore sottostante; AMB Grid non aggiunge un servizio backend. L'applicazione resta responsabile della fonte dati e delle richieste.

## Dopo l'inizializzazione {#after-initialization}

Usa il controller restituito per operazioni come [leggere le modifiche](../api/grid-controller#getchanges), [validarle](../api/grid-controller#validatechanges) e [liberare le risorse](../api/grid-controller#destroy). L'[Avvio rapido](./quick-start) combina dati, colonne e inizializzazione in un esempio completo.
