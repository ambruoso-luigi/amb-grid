# Angular

Installa il pacchetto. Importa una sola volta il foglio di stile nel file globale `styles.css` dell’applicazione:

```bash
npm install amb-grid
```

```css
@import 'amb-grid/style.css';
```

```ts
import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild
} from '@angular/core';
import { AMB } from 'amb-grid';

@Component({
  selector: 'app-people-grid',
  standalone: true,
  template: '<div #gridElement></div>'
})
export class PeopleGridComponent implements AfterViewInit, OnDestroy {
  @ViewChild('gridElement', { static: true })
  private gridElement!: ElementRef<HTMLElement>;

  private grid: ReturnType<typeof AMB.table> | null = null;

  ngAfterViewInit(): void {
    const rows = [
      { id: 1, name: 'Mario Rossi', active: true },
      { id: 2, name: 'Laura Bianchi', active: false }
    ];

    const columns = [
      { title: 'ID', field: 'id' },
      { title: 'Name', field: 'name', editor: AMB.editors.text() },
      { title: 'Active', field: 'active', editor: AMB.editors.checkbox(), formatter: AMB.formatters.checkbox() }
    ];

    this.grid = AMB.table({
      selector: this.gridElement.nativeElement,
      data: rows,
      columns
    });
  }

  ngOnDestroy(): void {
    this.grid?.destroy();
    this.grid = null;
  }
}
```

## Ciclo di vita e controller

`AfterViewInit` viene eseguito quando il contenitore della vista è disponibile e conserva il controller nel componente. `OnDestroy` lo distrugge e azzera il riferimento. Ricevere il controller non significa che la costruzione del motore sia completata: usa `tableBuilt` per le operazioni che richiedono la disponibilità completa e rimuovi i listener applicativi.

## Responsabilità

Angular gestisce componente e contenitore; AMB Grid gestisce il DOM della tabella al suo interno. L’applicazione è responsabile di sottoscrizioni, timer e richieste, inclusa la gestione dei risultati non più validi.

Consulta [installazione](../getting-started/installation), [configurazione della griglia](../getting-started/grid-configuration), [Grid Controller](../api/grid-controller) ed [eventi della griglia](../api/events-grid).

Esplora la <a href="/angular/" target="_self">demo Angular</a>.
