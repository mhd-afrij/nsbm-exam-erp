# Architecture (text version)
Web client -> API (auth, permission, scope, validation, service, audit) -> PostgreSQL.
Worker runs the same domain services for email, PDFs and scheduled jobs.
Files live in a private S3-compatible bucket. Only the API writes to the database.
