BEGIN;
CREATE SCHEMA IF NOT EXISTS softyen;
REVOKE ALL ON SCHEMA softyen FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS softyen.orders (
 id uuid PRIMARY KEY,
 request_key text UNIQUE NOT NULL,
 fingerprint text NOT NULL,
 receipt jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE softyen.orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON softyen.orders FROM PUBLIC, anon, authenticated;
CREATE INDEX IF NOT EXISTS orders_created_at_idx ON softyen.orders (created_at DESC);
COMMIT;
