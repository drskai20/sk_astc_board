-- SK ASTC Board (Enterprise Store Monitoring Platform)
-- Open-Source PostgreSQL Schema (compatible with standard PostgreSQL 16+ & TimescaleDB)

CREATE TABLE IF NOT EXISTS stores (
  id SERIAL PRIMARY KEY,
  code VARCHAR(32) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  zone VARCHAR(120) NOT NULL,
  address TEXT NOT NULL,
  city VARCHAR(120) NOT NULL,
  open BOOLEAN NOT NULL DEFAULT true,
  compliance_score NUMERIC(5,2) NOT NULL DEFAULT 100.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(32) NOT NULL CHECK (role IN ('admin', 'manager', 'technician', 'auditor')),
  department VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS devices (
  id SERIAL PRIMARY KEY,
  store_id INT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  storage_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  device_type VARCHAR(32) NOT NULL CHECK (device_type IN ('refrigerator', 'display_case', 'freezer')),
  unit_type VARCHAR(20) NOT NULL CHECK (unit_type IN ('full', 'half', 'chiller')),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'maintenance')),
  temperature NUMERIC(6,2) NOT NULL DEFAULT 2.00,
  baseline_temperature NUMERIC(6,2) NOT NULL DEFAULT 2.00,
  humidity NUMERIC(5,2) NOT NULL DEFAULT 60.00,
  door_open BOOLEAN NOT NULL DEFAULT false,
  is_monitored BOOLEAN NOT NULL DEFAULT true,
  is_alarmed BOOLEAN NOT NULL DEFAULT false,
  capacity NUMERIC(10,2) NOT NULL DEFAULT 1000.00,
  manufacturer VARCHAR(120) NOT NULL,
  serial_number VARCHAR(64) UNIQUE NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stores_zone_open ON stores(zone, open);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_devices_store_id ON devices(store_id);
CREATE INDEX IF NOT EXISTS idx_devices_store_status ON devices(store_id, status);
CREATE INDEX IF NOT EXISTS idx_devices_type ON devices(device_type);

CREATE TABLE IF NOT EXISTS temperature_readings (
  id BIGSERIAL PRIMARY KEY,
  device_id INT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  temperature NUMERIC(6,2) NOT NULL,
  humidity NUMERIC(5,2) NOT NULL,
  anomaly_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_temp_readings_device_time ON temperature_readings(device_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS alarms (
  id SERIAL PRIMARY KEY,
  store_id INT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  device_id INT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  alarm_type VARCHAR(32) NOT NULL CHECK (alarm_type IN ('temp_low', 'temp_high', 'door_open', 'unit_stopped', 'power_loss')),
  severity VARCHAR(20) NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  value NUMERIC(6,2) NOT NULL,
  threshold NUMERIC(6,2) NOT NULL,
  message TEXT NOT NULL,
  confirmed BOOLEAN NOT NULL DEFAULT false,
  acknowledged_by VARCHAR(255),
  acknowledged_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  resolution_note TEXT,
  triggered_work_order BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alarms_store_resolved ON alarms(store_id, resolved_at);
CREATE INDEX IF NOT EXISTS idx_alarms_device_created ON alarms(device_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alarms_severity_open ON alarms(severity) WHERE resolved_at IS NULL;

CREATE TABLE IF NOT EXISTS work_orders (
  id SERIAL PRIMARY KEY,
  work_order_number VARCHAR(64) UNIQUE NOT NULL,
  store_id INT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  device_id INT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  alarm_id INT REFERENCES alarms(id) ON DELETE SET NULL,
  alarm_type VARCHAR(32) NOT NULL,
  priority VARCHAR(20) NOT NULL CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status VARCHAR(32) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'assigned', 'in_progress', 'completed', 'closed')),
  assigned_to VARCHAR(255),
  auto_generated BOOLEAN NOT NULL DEFAULT false,
  crm_synced BOOLEAN NOT NULL DEFAULT true,
  resolution_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_work_orders_status_priority ON work_orders(status, priority);
CREATE INDEX IF NOT EXISTS idx_work_orders_store_created ON work_orders(store_id, created_at DESC);

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGSERIAL PRIMARY KEY,
  user_id INT,
  user_email VARCHAR(255) NOT NULL,
  role VARCHAR(32) NOT NULL,
  action VARCHAR(64) NOT NULL,
  resource VARCHAR(120) NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_user_action ON audit_log(user_email, action);
