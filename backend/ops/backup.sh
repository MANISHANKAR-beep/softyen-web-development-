#!/usr/bin/env bash
# Run from the private backup host, outside the web application.
set -euo pipefail
umask 077
: "${BACKUP_DIR:?}" "${AGE_RECIPIENT:?}" "${PGHOST:?}" "${PGDATABASE:?}" "${PGUSER:?}" "${PGSSLROOTCERT:?}"
[[ "$BACKUP_DIR" = /* && -d "$BACKUP_DIR" && "$AGE_RECIPIENT" = age1* ]] || exit 2
export PGSSLMODE=verify-full PGCONNECT_TIMEOUT=30
stamp=$(date -u +%Y%m%dT%H%M%SZ)
tmp=$(mktemp "$BACKUP_DIR/.softyen-XXXXXXXX")
trap 'rm -f -- "$tmp"' EXIT
pg_dump --no-password --format=custom --data-only --no-owner --no-privileges --strict-names \
  --table=softyen.orders --table=softyen.order_activity \
  --table=softyen.menu_versions --table=softyen.order_policy --table=softyen.daily_numbers --table=public.softyen_gallery \
  | age --encrypt --recipient "$AGE_RECIPIENT" > "$tmp"
test -s "$tmp"
mv -- "$tmp" "$BACKUP_DIR/softyen-$stamp.dump.age"
