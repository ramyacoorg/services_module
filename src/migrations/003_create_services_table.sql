CREATE TABLE IF NOT EXISTS services (
  id BIGSERIAL PRIMARY KEY,
  vendor_id BIGINT NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_services_vendor ON services(vendor_id);
