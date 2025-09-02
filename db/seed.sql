USE appdb;

-- Minimal seed: one demo user.
-- Login credentials (documented on purpose for the reviewer):
--   email: demo@example.com
--   password: demo123
-- Hashing scheme for seed:
--   password_hash = UPPER(SHA2(CONCAT(plain_password, 'changeme'), 256));
INSERT IGNORE INTO users (email, password_hash)
VALUES ('demo@example.com', UPPER(SHA2(CONCAT('demo123','changeme'), 256)));

-- Optional: a few extra users (no known passwords for them).
INSERT IGNORE INTO users (email, password_hash) VALUES
  ('alice@example.com', REPEAT('A',64)),
  ('bob@example.com',   REPEAT('B',64)),
  ('carol@example.com', REPEAT('C',64));
