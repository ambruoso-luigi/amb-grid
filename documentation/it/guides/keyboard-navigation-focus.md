# Navigazione da tastiera e focus

La griglia distingue navigazione, editing e interazione ausiliaria. Il focus nella griglia può trovarsi su una cella navigabile, su un editor o in un dialogo: aprire un editor non coincide con selezionare una riga. Le celle readonly visibili possono ricevere focus; una cella senza editor o con `editable: false` non diventa modificabile. Le righe eliminate non sono destinazioni dati operative; l'eventuale azione di rollback mantiene il proprio comportamento.

## Comandi predefiniti {#keys}

| Tasto | Contesto | Comportamento |
| --- | --- | --- |
| Frecce | Navigazione | Spostano il focus tra celle visibili; sinistra/destra non vanno a capo, su/giù mantengono la colonna e possono attraversare pagine locali. |
| `Tab` / `Shift+Tab` | Navigazione | Passano alla cella dati navigabile successiva/precedente senza aprire l'editor, anche tra righe e pagine locali. |
| `Enter` | Cella idonea | Apre l'editor; una cella readonly resta non modificabile. |
| `Enter` / `Escape` | Editor inline standard | Confermano / annullano e tornano alla navigazione sulla cella. |
| `Tab` / `Shift+Tab` | Editor | Confermano e aprono il successivo/precedente editor idoneo, saltando celle non modificabili. |
| `F2` | Cella con azione ausiliaria | Apre il controllo supportato, ad esempio un dialog lookup o il calendario previsto. |
| `Space` / `Enter` | Checkbox o azione focalizzata | Attivano il controllo quando disponibile; nella checkbox i tasti configurati possono cambiare valore. |
| `Alt+PageDown` / `Alt+PageUp` | Paginazione | Cambiano pagina e focalizzano la prima cella navigabile. |
| Frecce / `Enter` / `Escape` | Lookup dialog | Navigano la selezione / selezionano / annullano; `Tab` rimane nel dialogo. |
| Frecce / `Enter` / `Escape` / `Tab` | Autocomplete | Navigano suggerimenti / confermano / annullano / confermano e proseguono. |
| `Ctrl+Enter` / `Escape` | Dialog testo esteso modificabile | Salvano / annullano; alla chiusura il focus torna alla cella. |

Negli editor inline le frecce restano normalmente all'editor; la checkbox è un'eccezione e può confermare e proseguire la navigazione geometrica. Nei dialoghi e nei controlli specializzati prevalgono le rispettive interazioni. Ai limiti della sequenza `Tab`, se non esistono altre destinazioni, il focus può uscire dalla griglia. Le colonne gestite di selezione e azioni non sono destinazioni automatiche della sequenza dati; i loro controlli disponibili hanno gestione propria. Per dettagli vedi [Editing](./editing-configuration-lifecycle), [checkbox](./built-in-editors#checkbox), [lookup](./lookup-dialog-mapping) e [autocomplete](./autocomplete).

## Configurazione {#configuration}

```js
const grid = AMB.table({
  selector: '#people-grid', data: people, columns,
  keyboardNavigation: { bindings: { commit: 'Ctrl+Enter', cancel: 'Escape' } }
});
```

Sono configurabili `up`, `down`, `left`, `right`, `edit`, `commit`, `cancel`, `auxiliary`, `next` e `previous`. `shouldHandle(context)` può lasciare un'azione non gestita; `resolveNavigation(context)` può indicare una destinazione direzionale valida nella stessa griglia. Con `enabled: false` questi binding e hook sono disattivati, mentre restano la navigazione predefinita con `Tab`/`Shift+Tab` e le scorciatoie `Alt+PageUp`/`Alt+PageDown`.

## Focus e API {#focus}

`grid.editCell(id, 'name')` richiede l'apertura dell'editor rispettando l'editabilità; `true` indica delega, non apertura garantita. `grid.navigateNext()` e gli altri `navigate*()` richiedono un contesto di editing; `navigateCellNext(id, 'name')` parte invece dalla cella identificata e delega al runtime navigazione, focus ed eventuale editor. `setHeaderFilterFocus('name')` riguarda il filtro di intestazione. Queste API non costituiscono un getter pubblico generale della cella attiva o un'impostazione arbitraria del solo focus.

Quando un dialogo gestito si chiude, le sue regole governano il ripristino; il lookup consente di scegliere il comportamento dopo la selezione. Se un controllo esterno prende il focus, l'applicazione ne gestisce il ciclo. Una validazione che blocca la chiusura mantiene attivo l'editor: vedi [Validazione](./validation-lifecycle-errors).
