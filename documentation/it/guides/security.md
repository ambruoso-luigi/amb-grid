# Note sulla sicurezza

AMB Grid visualizza dati tabellari modificabili nel browser e genera payload CRUD strutturati che il codice applicativo può inviare a un backend.

AMB Grid non genera query SQL, non sostituisce la validazione backend e non sostituisce l'autorizzazione backend.

## Sicurezza dell'output nel frontend

I formatter testuali codificano HTML per impostazione predefinita. Valori come `<b>test</b>` o `<img src=x onerror=alert(1)>` vengono mostrati come testo e non interpretati come HTML.

Questa garanzia riguarda i formatter testuali di AMB Grid. Un formatter applicativo personalizzato che restituisce intenzionalmente HTML resta responsabilità dell'applicazione: non inserire dati non attendibili come HTML grezzo senza un'adeguata sanitizzazione.

## SQL injection

AMB Grid non crea query SQL. Il backend deve trattare i payload CRUD prodotti da AMB Grid come input non attendibile. Il codice backend deve usare query parametrizzate, prepared statement, metodi ORM sicuri o stored procedure costruite correttamente. La validazione lato client migliora usabilità e qualità dei dati, ma non protegge dalle SQL injection.

## Validazione lato server

Il server deve validare nuovamente tutti i dati. Campi obbligatori, lunghezze massime, intervalli numerici, formati data e permessi devono essere applicati dal backend. I validator lato client non costituiscono un confine di fiducia.

## Responsabilità consigliate

AMB Grid gestisce la resa testuale sicura, la generazione di payload CRUD strutturati, la validazione client per l'usabilità, gli stati delle righe, il rollback e il tracciamento dello stato. Il backend gestisce autenticazione, autorizzazione, persistenza, validazione server, prevenzione delle SQL injection, vincoli del database e audit quando necessario.
