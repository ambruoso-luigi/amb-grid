# Security notes

AMB Grid renders editable tabular data in the browser and generates structured CRUD payloads for application code to submit to a backend.

AMB Grid does not generate SQL queries, does not replace backend validation, and does not replace backend authorization.

## Frontend output safety

Textual formatters escape HTML by default. Values such as `<b>test</b>` or `<img src=x onerror=alert(1)>` are displayed as text, not interpreted as HTML.

This guarantee applies to AMB Grid's textual formatters. A custom application formatter that intentionally returns HTML remains the application's responsibility: never insert untrusted data as raw HTML without suitable sanitization.

## SQL injection

AMB Grid does not build SQL queries. CRUD payloads produced by AMB Grid must be treated as untrusted input by the backend. Backend code must use parameterized queries, prepared statements, safe ORM methods, or properly constructed stored procedures. Client-side validation is useful for usability and data quality, but it is not a SQL injection defense.

## Server-side validation

All data must be validated again on the server. Required fields, maximum lengths, numeric ranges, date formats, and permissions must be enforced by the backend. Client-side validators are not a trust boundary.

## Recommended responsibility split

AMB Grid handles safe textual formatter output, structured CRUD payload generation, client-side validation for usability, clear row states, rollback, and state tracking. The backend handles authentication, authorization, persistence, server-side validation, SQL injection prevention, database constraints, and audit logging where required.
