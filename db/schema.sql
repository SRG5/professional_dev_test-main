-- Schema for Stage 1 with auth + token management.
CREATE DATABASE IF NOT EXISTS appdb;
USE appdb;

-- Users table stores email + password hash (SHA-256 over password + salt).
-- NOTE: For the assignment we keep hashing simple (SHA-256) to avoid native deps.
-- In production you'd use bcrypt/argon2 with per-user salt and proper cost.
CREATE TABLE IF NOT EXISTS users (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash CHAR(64) NOT NULL,           -- 64 hex chars (SHA-256)
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tokens table stores opaque tokens (UUIDv4) used for authenticated requests.
-- Tokens are sent via HTTP header "Authorization: Bearer <token>".
CREATE TABLE IF NOT EXISTS tokens (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  token CHAR(36) NOT NULL UNIQUE,            -- UUIDv4
  ip VARCHAR(64),
  expires_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_tokens_user_id (user_id),
  CONSTRAINT fk_tokens_user FOREIGN KEY (user_id) REFERENCES users(id)
);
