-- Migration 002: Comprehensive Production Indexes & Session Tracking

CREATE TABLE IF NOT EXISTS auth_sessions (
  jti VARCHAR(64) PRIMARY KEY,
  user_id INT NOT NULL,
  user_email VARCHAR(255) NOT NULL,
  role VARCHAR(32) NOT NULL,
  ip_address VARCHAR(64),
  revoked_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stores_zone_open ON stores(zone, open);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_devices_store_status ON devices(store_id, status);
CREATE INDEX IF NOT EXISTS idx_devices_type ON devices(device_type);
CREATE INDEX IF NOT EXISTS idx_temp_readings_device_time ON temperature_readings(device_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_alarms_store_resolved ON alarms(store_id, resolved_at);
CREATE INDEX IF NOT EXISTS idx_alarms_device_created ON alarms(device_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alarms_severity ON alarms(severity) WHERE resolved_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_work_orders_status_priority ON work_orders(status, priority);
CREATE INDEX IF NOT EXISTS idx_work_orders_store_created ON work_orders(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_user_action ON audit_log(user_email, action);
CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires ON auth_sessions(expires_at);
