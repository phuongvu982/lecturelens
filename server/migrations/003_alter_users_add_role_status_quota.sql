ALTER TABLE users
  ADD COLUMN role ENUM('user', 'admin') NOT NULL DEFAULT 'user' AFTER name,
  ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1 AFTER role,
  ADD COLUMN ai_daily_limit INT UNSIGNED NOT NULL DEFAULT 5 AFTER is_active,
  ADD KEY idx_users_role_active (role, is_active);
