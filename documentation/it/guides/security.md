# Note sulla sicurezza

AMB Grid visualizza dati tabellari modificabili nel browser e genera payload CRUD strutturati che il codice applicativo può inviare a un backend.

AMB Grid non genera query SQL, non sostituisce la validazione backend e non sostituisce l'autorizzazione backend.

## Sicurezza dell'output nel frontend

I formatter testuali integrati `text`, `uppercase` e `lowercase` codificano HTML. Valori come `<b>test</b>` o `<img src=x onerror=alert(1)>` vengono mostrati come testo e non interpretati come HTML.

Questa garanzia riguarda i formatter testuali di AMB Grid. Un formatter applicativo personalizzato che restituisce intenzionalmente HTML resta responsabilità dell'applicazione: non inserire dati non attendibili come HTML grezzo senza un'adeguata sanitizzazione.

L'applicazione è responsabile anche degli elementi DOM e degli altri contenuti personalizzati che inserisce nella pagina, inclusi attributi e URL. Per testo non attendibile usa `textContent`; se è necessario generare HTML, applica una sanitizzazione adeguata al contesto. Consulta la guida ai [formatter personalizzati](./formatters-custom#custom).

## SQL injection

AMB Grid non crea query SQL. Il backend deve trattare i payload CRUD prodotti da AMB Grid come input non attendibile. Il codice backend deve usare query parametrizzate, prepared statement, metodi ORM sicuri o stored procedure costruite correttamente. La validazione lato client migliora usabilità e qualità dei dati, ma non protegge dalle SQL injection.

## Validazione lato server

Il server deve validare nuovamente tutti i dati. Campi obbligatori, lunghezze massime, intervalli numerici, formati data e permessi devono essere applicati dal backend. I validator lato client non costituiscono un confine di fiducia.

## Autorizzazione e payload CRUD

Nascondere controlli, impedire la modifica nell'interfaccia o scartare localmente una riga non autorizza un'operazione sul server. Il backend deve autenticare la richiesta e verificare le autorizzazioni per ogni operazione, record e campo, comprese le eliminazioni, prima di applicare le regole applicative e salvare.

Il payload è un candidato preparato nel browser: può essere alterato e non costituisce prova di validazione, autorizzazione o salvataggio. L'applicazione decide cosa inviare e gestisce risposte ed errori; conferma localmente soltanto le operazioni effettivamente accettate dal backend. Vedi [preparazione del payload](./changes-save-payload), [integrazione backend](./backend-partial-save) e [riferimento getSavePayload](../api/grid-controller#getsavepayload).

La [validazione client](./validation-lifecycle-errors) fornisce riscontri all'utente; il server verifica nuovamente i dati e l'integrità secondo le proprie regole. I [validator integrati](../api/validators-basic-format) non sostituiscono tali controlli.

## Responsabilità consigliate

AMB Grid gestisce la resa testuale sicura, la generazione di payload CRUD strutturati, la validazione client per l'usabilità, gli stati delle righe, il rollback e il tracciamento dello stato. Il backend gestisce autenticazione, autorizzazione, persistenza, validazione server, prevenzione delle SQL injection, vincoli del database e audit quando necessario.
