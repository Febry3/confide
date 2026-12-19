-- Provision an isolated database for Playwright E2E and automated tests.
SELECT 'CREATE DATABASE confide_payroll_test'
WHERE NOT EXISTS (
  SELECT FROM pg_database WHERE datname = 'confide_payroll_test'
)\gexec
