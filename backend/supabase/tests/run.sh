#!/usr/bin/env bash
# Runs the SQL tests against a THROWAWAY local Postgres (never your Supabase project).
# Usage: PGHOST=/tmp PGPORT=5544 PGUSER=you PGDATABASE=scratch backend/supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")"
P="psql -X -q -v ON_ERROR_STOP=1"
$P -c "drop schema if exists hns cascade"
$P -c "truncate table if exists auth.users" 2>/dev/null || true
$P -f stub.sql
$P -f ../schema.sql 2>&1 | grep -v NOTICE || true
$P -f test.sql
$P -f test_mfa.sql
