# Security notes

AMB Grid renders editable tabular data in the browser and generates structured CRUD payloads for application code to submit to a backend.

AMB Grid does not generate SQL queries, does not replace backend validation, and does not replace backend authorization.

## Frontend output safety

The built-in `text`, `uppercase` and `lowercase` formatters escape HTML. Values such as `<b>test</b>` or `<img src=x onerror=alert(1)>` are displayed as text, not interpreted as HTML.

This guarantee applies to AMB Grid's textual formatters. A custom application formatter that intentionally returns HTML remains the application's responsibility: never insert untrusted data as raw HTML without suitable sanitization.

The application is also responsible for custom DOM elements and other content it inserts into the page, including attributes and URLs. Use `textContent` for untrusted text; when generating HTML is necessary, apply sanitization appropriate to the context. See [custom formatters](./formatters-custom#custom).

## SQL injection

AMB Grid does not build SQL queries. CRUD payloads produced by AMB Grid must be treated as untrusted input by the backend. Backend code must use parameterized queries, prepared statements, safe ORM methods, or properly constructed stored procedures. Client-side validation is useful for usability and data quality, but it is not a SQL injection defense.

## Server-side validation

All data must be validated again on the server. Required fields, maximum lengths, numeric ranges, date formats, and permissions must be enforced by the backend. Client-side validators are not a trust boundary.

## Authorization and CRUD payloads

Hiding controls, preventing editing in the interface or excluding a row locally does not authorize an operation on the server. The backend must authenticate the request and check authorization for each operation, record and field, including deletions, before applying business rules and saving.

A payload is a candidate prepared in the browser: it can be altered and is not proof of validation, authorization or persistence. The application decides what to send and handles responses and errors; it confirms locally only operations actually accepted by the backend. See [payload preparation](./changes-save-payload), [backend integration](./backend-partial-save) and the [getSavePayload reference](../api/grid-controller#getsavepayload).

[Client validation](./validation-lifecycle-errors) provides feedback to users; the server must check data and integrity again according to its own rules. [Built-in validators](../api/validators-basic-format) do not replace those checks.

## Recommended responsibility split

AMB Grid handles safe textual formatter output, structured CRUD payload generation, client-side validation for usability, clear row states, rollback, and state tracking. The backend handles authentication, authorization, persistence, server-side validation, SQL injection prevention, database constraints, and audit logging where required.
