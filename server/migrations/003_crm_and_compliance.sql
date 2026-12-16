-- Migration 003: Customer CRM, Inconvenience Resolution & Lifetime Orders

CREATE TABLE IF NOT EXISTS crm_customers (
  id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  company VARCHAR(160) NOT NULL,
  store_code VARCHAR(32) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(64),
  tier VARCHAR(32) NOT NULL CHECK (tier IN ('Premier Lifetime', 'Enterprise', 'Free Live')),
  lifetime_value_usd NUMERIC(10,2) NOT NULL DEFAULT 0,
  health_score INT NOT NULL DEFAULT 100,
  csat_score INT NOT NULL DEFAULT 100,
  region VARCHAR(120) NOT NULL,
  last_contact_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS crm_tickets (
  id VARCHAR(32) PRIMARY KEY,
  customer_id VARCHAR(32) NOT NULL REFERENCES crm_customers(id) ON DELETE CASCADE,
  category VARCHAR(80) NOT NULL,
  priority VARCHAR(16) NOT NULL CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status VARCHAR(24) NOT NULL CHECK (status IN ('open', 'in_review', 'resolved')),
  subject VARCHAR(240) NOT NULL,
  inconvenience_details TEXT NOT NULL,
  assigned_agent VARCHAR(120) NOT NULL,
  agent_resolution TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS lifetime_orders (
  order_id VARCHAR(64) PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  platform VARCHAR(64) NOT NULL,
  payment_method VARCHAR(32) NOT NULL,
  amount_usd NUMERIC(10,2) NOT NULL DEFAULT 20.00,
  status VARCHAR(32) NOT NULL,
  transaction_ref VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_crm_customers_store_code ON crm_customers(store_code);
CREATE INDEX IF NOT EXISTS idx_crm_customers_email ON crm_customers(email);
CREATE INDEX IF NOT EXISTS idx_crm_tickets_customer_status ON crm_tickets(customer_id, status);
CREATE INDEX IF NOT EXISTS idx_crm_tickets_priority_created ON crm_tickets(priority, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lifetime_orders_email_status ON lifetime_orders(email, status);
