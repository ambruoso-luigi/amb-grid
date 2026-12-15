# Definizioni e colonne dinamiche

Le definizioni collegano i campi applicativi a presentazione e interazione. Gli esempi usano persone con campi `id`, `name` e `active`.

## Definire le colonne {#definitions}

```js
const columns = [
  { title: 'ID', field: 'id', width: 80, hozAlign: 'right' },
  { title: 'Person', columns: [
    { title: 'Name', field: 'name', editor: AMB.editors.text() },
    { title: 'Active', field: 'active', visible: false,
      editor: AMB.editors.checkbox(), formatter: AMB.formatters.checkbox() }
  ] }
];
```

`title`, `field`, larghezza, allineamento e visibilità descrivono le colonne; `columns` annidate formano un gruppo. Gli editor gestiscono l'interazione e i formatter la presentazione. AMB può aggiungere anche colonne gestite di selezione e azioni tramite le opzioni della griglia; non sono colonne applicative ordinarie.

## Leggere definizioni e componenti {#reading}

```js
const definitions = grid.getColumnDefinitions();
const hierarchy = grid.getColumns(true);
const component = grid.getColumn('name');
const definition = grid.getColumnDefinition('name');
```

Le definizioni descrivono la configurazione runtime e vanno trattate come sola lettura. `getColumns(true)` restituisce la gerarchia di componenti inclusi i gruppi; `getColumn()` restituisce un componente oppure `false`. I componenti sono oggetti runtime avanzati: una modifica diretta può bypassare il coordinamento AMB. Preferisci le operazioni del controller.

## Aggiornare e aggiungere {#update-add}

```js
await grid.updateColumnDefinition('name', { title: 'Full name' });
await grid.addColumn({ title: 'Department', field: 'department' }, false);
```

`updateColumnDefinition()` applica una patch superficiale e conserva le proprietà non specificate. Rifiuta cambi di field e colonne gestite di selezione o azioni; la sostituzione del componente rende obsoleti i riferimenti precedenti. `addColumn()` aggiunge tramite la pipeline AMB una colonna dati applicativa di primo livello con field univoco e non tecnico. Gruppi, aggiunte annidate e definizioni senza field sono fuori dal contratto dell'operazione. Le colonne gestite restano all'inizio; gli argomenti opzionali di posizione controllano la collocazione tra le colonne applicative. Entrambe sincronizzano gli aspetti pertinenti di validazione, lookup e ricerca senza cambiare dati o stato CRUD.

## Rimuovere o sostituire l'albero {#remove-replace}

```js
await grid.deleteColumn('department');
await grid.setColumns(columns);
```

`deleteColumn()` rimuove una colonna dati applicativa supportata di primo livello, non i valori del field dalle righe. Modifiche e payload rimangono; validator, errori di cella e metadati lookup del field rimosso vengono ritirati e la ricerca viene aggiornata. L'operazione protegge colonne gestite, gruppi e colonne annidate.

`setColumns()` sostituisce l'intero albero applicativo, supporta gruppi annidati e ricompone le colonne gestite. Sincronizza validazione, errori di campo, metadati lookup e ricerca preservando dati e modifiche CRUD. I vecchi componenti colonna diventano obsoleti. Rinominare un field equivale a rimuoverlo e aggiungerne un altro: le proprietà delle righe non vengono copiate o rinominate. Larghezza, visibilità e ordine esclusivamente runtime possono andare persi se non inclusi nelle nuove definizioni.

Queste operazioni possono restituire `false` se non disponibili; gli errori runtime si propagano senza rollback automatico. Per le sole modifiche di presentazione consulta [Layout e visibilità delle colonne](./column-layout).
