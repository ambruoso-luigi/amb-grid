# Installation

Choose npm for an application with a module bundler, or the standalone bundle for a browser page without one. The existing <a href="/install/" target="_self">installation page</a> is the operational reference for distribution details and complete instructions.

## npm and ES modules {#npm}

```bash
npm install amb-grid
```

Import the public API and the complete stylesheet in your application:

```js
import { AMB } from 'amb-grid';
import 'amb-grid/style.css';
```

The package includes TypeScript declarations; a separate `@types` package is not required.

## Standalone browser bundle {#standalone}

For a page without a bundler, use the standalone JavaScript bundle and stylesheet. For example, after placing the distribution in `vendor/amb-grid`:

```html
<link rel="stylesheet" href="./vendor/amb-grid/amb-grid.css">
<script src="./vendor/amb-grid/amb-grid.umd.js"></script>
```

The bundle exposes the global `AMB`. See the <a href="/install/" target="_self">installation page</a> for the available distribution, download and placement instructions; releases are also listed on [GitHub](https://github.com/ambruoso-luigi/amb-grid/releases).

Loading UMD through jsDelivr is planned for the public 1.0.0 release; paths will be confirmed during publication. Use an explicit version: CDN resources are remote and depend on the connection and service, while a local download keeps the files in the project. See the [legacy applications guide](../integrations/legacy) for the preliminary example.

## Next step {#next-step}

Build a first grid in [Quick Start](./quick-start).
