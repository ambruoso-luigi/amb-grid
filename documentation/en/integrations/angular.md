# Angular

Install the package. Import the stylesheet once in the application’s global `styles.css`:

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

## Lifecycle and controller

`AfterViewInit` runs after the view container is available and stores the controller on the component. `OnDestroy` destroys it and clears the reference. Receiving the controller does not mean engine construction is complete: use `tableBuilt` for readiness-dependent work and release application listeners.

## Responsibilities

Angular owns the component and container; AMB Grid manages the table DOM inside it. The application is responsible for subscriptions, timers and requests, including ignoring stale results.

See [installation](../getting-started/installation), [grid configuration](../getting-started/grid-configuration), [Grid Controller](../api/grid-controller) and [grid events](../api/events-grid).

Explore the <a href="/angular/" target="_self">Angular demo</a>.
