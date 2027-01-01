# Local Object Storage Layout

This directory holds local development / fallback storage buckets for the NSBM Exam ERP.
In staging and production, files are stored in MinIO / S3 (`S3_BUCKET=nsbm-erp-private`) using the same logical prefixes.

## Directories

- `papers/` — Encrypted or restricted examination question papers and moderation attachments.
- `appeals/` — Student re-correction / appeal supporting documents.
- `transcripts/` — Generated official and provisional academic transcript PDFs.
- `admission-cards/` — Generated exam admission card PDFs.

> **Note:** Never commit real student records, exam papers, or generated PDFs to Git. Only `.gitkeep` and this `README.md` are tracked.
