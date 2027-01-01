-- PostgreSQL initialization script for NSBM Exam ERP
-- Enables btree_gist for exclusion constraints on exam hall / schedule time ranges.

CREATE EXTENSION IF NOT EXISTS btree_gist;
