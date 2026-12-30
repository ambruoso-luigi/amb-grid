# Formatter e formattazione personalizzata

Un formatter determina la presentazione della cella, non modifica automaticamente il valore della riga. L'editor lavora sul valore corrente; tracking e payload CRUD riflettono i dati gestiti, non il testo visualizzato. Per modificare o normalizzare un valore usa operazioni applicative appropriate e [parser](./parsers-value-conversion).

## Factory principali {#built-in}

```js
const columns = [
  { title: 'Name', field: 'name', formatter: AMB.formatters.text() },
  { title: 'Quantity', field: 'quantity', formatter: AMB.formatters.integer() },
  { title: 'Price', field: 'price', formatter: AMB.formatters.currency({ locale: 'it-IT', currency: 'EUR' }) },
  { title: 'Rate', field: 'rate', formatter: AMB.formatters.percent(1) },
  { title: 'Date', field: 'date', formatter: AMB.formatters.date('dd/mm/yyyy', { inputFormat: 'yyyy-mm-dd' }) },
  { title: 'Approved', field: 'approved', formatter: AMB.formatters.checkbox() }
];
```

`text`, `uppercase` e `lowercase` presentano testo; `integer` e `decimal` formattano numeri, `currency` usa locale e valuta configurati. `percent(1)` interpreta `0.125` come rapporto e mostra circa `12,5%` nel locale predefinito; `percentFromRatio()` deriva la precisione dalle cifre del rapporto. `date` converte il formato di visualizzazione, non quello memorizzato. `checkbox` rappresenta i valori configurati e marca il simbolo per l'editor checkbox. I formatter numerici usano `Intl` e per input non numerici mostrano il valore testuale; verifica locale e precisione richiesti dall'applicazione.

## Formatter personalizzato {#custom}

```js
function customerFormatter(cell) {
  const element = document.createElement('span');
  element.className = 'customer-name';
  element.textContent = String(cell.getValue() ?? '');
  return element;
}
const column = { title: 'Customer', field: 'name', formatter: customerFormatter };
```

Il formatter riceve un componente cella runtime e può restituire un elemento DOM. `textContent` tratta il dato come testo, senza interpretarlo come HTML. Se l'applicazione restituisce markup come stringa è responsabile di gestire in sicurezza i dati non attendibili: non interpolarli in HTML senza adeguata sanitizzazione. Le anteprime di [immagini e testi estesi](./image-large-text-preview) hanno configurazioni proprie.

Per i limiti della codifica e le responsabilità sui contenuti personalizzati, consulta la guida alla [sicurezza](./security#sicurezza-dell-output-nel-frontend).
