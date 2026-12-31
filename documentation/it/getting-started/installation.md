# Installazione

Usa npm per un'applicazione con bundler di moduli oppure il bundle standalone per una pagina browser senza bundler. La <a href="/install/" target="_self">pagina Installazione</a> esistente rimane il riferimento operativo per distribuzioni e istruzioni complete.

## npm e moduli ES {#npm}

```bash
npm install amb-grid
```

Importa nell'applicazione l'API pubblica e il foglio di stile completo:

```js
import { AMB } from 'amb-grid';
import 'amb-grid/style.css';
```

Il pacchetto include le dichiarazioni TypeScript; non occorre un pacchetto `@types` separato.

## Bundle standalone per browser {#standalone}

Per una pagina senza bundler usa il bundle JavaScript standalone e il foglio di stile. Ad esempio, dopo aver collocato la distribuzione in `vendor/amb-grid`:

```html
<link rel="stylesheet" href="./vendor/amb-grid/amb-grid.css">
<script src="./vendor/amb-grid/amb-grid.umd.js"></script>
```

Il bundle espone il globale `AMB`. Consulta la <a href="/install/" target="_self">pagina Installazione</a> per distribuzione disponibile, download e collocazione dei file; le release sono elencate anche su [GitHub](https://github.com/ambruoso-luigi/amb-grid/releases).

Il caricamento UMD tramite jsDelivr è previsto per la release pubblica 1.0.0; i percorsi saranno confermati durante la pubblicazione. Usa una versione esplicita: le risorse CDN sono remote e dipendono dalla connessione e dal servizio, mentre il download locale mantiene i file nel progetto. Consulta la [guida alle applicazioni legacy](../integrations/legacy) per l'esempio preliminare.

## Passo successivo {#next-step}

Crea una prima griglia con l'[Avvio rapido](./quick-start).
