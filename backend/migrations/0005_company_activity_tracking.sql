ALTER TABLE companies ADD COLUMN direct_updated_at DATETIME;
UPDATE companies SET direct_updated_at = updated_at;

ALTER TABLE contacts ADD COLUMN updated_at DATETIME;
UPDATE contacts SET updated_at = created_at;
