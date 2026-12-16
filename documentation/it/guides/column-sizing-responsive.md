# Dimensionamento, stile e responsive

Le definizioni applicative impostano la presentazione iniziale; le opzioni `layout` e `responsiveLayout` sono inoltrate al motore sottostante. Per interventi successivi usa il controller pubblico e consulta [Layout e visibilità](./column-layout).

## Dimensioni iniziali {#sizing}

```js
const grid = AMB.table({
  selector: '#people-grid',
  data: people,
  layout: 'fitColumns',
  columns: [
    { title: 'ID', field: 'id', width: 80 },
    { title: 'Name', field: 'name', minWidth: 150, widthGrow: 2,
      editor: AMB.editors.text(), cssClass: 'person-name' },
    { title: 'Department', field: 'department', minWidth: 120, widthGrow: 1 }
  ]
});
```

`fitColumns` distribuisce lo spazio disponibile tra le colonne secondo le regole del motore; `width`, `minWidth` e `widthGrow` sono opzioni di colonna del runtime. Se le larghezze minime non entrano nel contenitore, non presumere che ogni colonna resti visibile senza scorrimento. Il contenitore e le sue dimensioni sono responsabilità dell'applicazione. Le opzioni di allineamento e gli editor sono illustrate in [Definizioni e colonne dinamiche](./column-definitions#definitions).

Per leggere o cambiare una larghezza a runtime usa `getColumnWidth('name')` e `setColumnWidth('name', 200)`. Questa variazione è presentazionale, non modifica dati o stato CRUD; la persistenza esplicita è descritta in [Salvataggio e ripristino del layout](./column-layout#persistence).

## Stile delle celle {#styling}

`cssClass` assegna una classe alle celle della colonna; definiscila nel foglio di stile dell'applicazione dopo aver importato gli stili della libreria:

```css
#people-grid .tabulator-cell.person-name {
  font-weight: 600;
}
```

La classe è una configurazione di presentazione del motore, non un formatter né un validatore AMB. Scegli colori e contrasto adeguati e verifica che focus, selezione ed errori rimangano riconoscibili. Evita di usare modifiche dirette al DOM come fonte dello stato applicativo: le celle possono essere ricreate durante il rendering.

## Spazio ridotto {#responsive}

Per delegare l'adattamento delle colonne al motore, la configurazione iniziale può includere:

```js
const responsiveOptions = { responsiveLayout: 'hide' };
```

Con `'hide'` il motore può nascondere colonne quando lo spazio non basta e mostrarle di nuovo quando aumenta. La proprietà di colonna `responsive` controlla la priorità: valori maggiori vengono nascosti prima, `0` esclude la colonna da questo nascondimento automatico. `'collapse'` è un'altra modalità del motore che presenta i dati delle colonne nascoste nel contenuto espanso della riga; la sua configurazione e gli eventuali controlli di espansione dipendono dal runtime.

La visibilità responsive è distinta dalla rimozione strutturale e dal salvataggio dei dati. Non affidare a una colonna che può scomparire l'unico accesso a un'azione essenziale; verifica anche tastiera, contenitore e dimensioni effettive nell'applicazione. Dopo una ricostruzione delle colonne riacquisisci eventuali componenti runtime, come descritto in [Definizioni e colonne dinamiche](./column-definitions#remove-replace).
