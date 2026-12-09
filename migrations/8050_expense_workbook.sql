-- M8: expenses recorded from the expenses workbook and from Payroll (docs/guides/expenses.md §6.9, §6.10;
-- handoff decisions 18 to 23, JBS Praxis 09/12/2026). A request now says where it came from (`source`): raised in
-- the hub, imported from the workbook, or recorded when Payroll marked a month paid. A workbook row keeps the
-- reference its download gave it (`workbook_ref`, W0012-001) and its fingerprint (`source_key`), so the same row
-- imported again is matched, never entered twice; a Payroll month keeps `payroll:<run>` there. `original_text` is
-- the workbook's description as typed, before it was cleaned. `expense_category.reserved` marks the one category
-- the code makes itself (Salaries), never offered on New Request.
-- UP
ALTER TABLE expense_request ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'hub';
ALTER TABLE expense_request ADD COLUMN IF NOT EXISTS workbook_ref text;
ALTER TABLE expense_request ADD COLUMN IF NOT EXISTS source_key text;
ALTER TABLE expense_request ADD COLUMN IF NOT EXISTS original_text text;
ALTER TABLE expense_request ADD COLUMN IF NOT EXISTS payment_method text;
ALTER TABLE expense_request ADD COLUMN IF NOT EXISTS note text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'expense_request_source_valid') THEN
    ALTER TABLE expense_request ADD CONSTRAINT expense_request_source_valid
      CHECK (source IN ('hub', 'workbook', 'payroll'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'expense_request_payment_method_valid') THEN
    ALTER TABLE expense_request ADD CONSTRAINT expense_request_payment_method_valid
      CHECK (payment_method IS NULL OR payment_method IN ('bank_transfer', 'cash', 'card', 'other'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS expense_request_workbook_ref_key ON expense_request (workbook_ref) WHERE workbook_ref IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS expense_request_source_key_key ON expense_request (source_key) WHERE source_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS expense_request_source_idx ON expense_request (source);

ALTER TABLE expense_category ADD COLUMN IF NOT EXISTS reserved text;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'expense_category_reserved_valid') THEN
    ALTER TABLE expense_category ADD CONSTRAINT expense_category_reserved_valid
      CHECK (reserved IS NULL OR reserved IN ('salaries'));
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS expense_category_reserved_key ON expense_category (reserved) WHERE reserved IS NOT NULL;

-- DOWN
DROP INDEX IF EXISTS expense_category_reserved_key;
ALTER TABLE expense_category DROP CONSTRAINT IF EXISTS expense_category_reserved_valid;
ALTER TABLE expense_category DROP COLUMN IF EXISTS reserved; -- DESTRUCTIVE: rollback only; drops what UP added
DROP INDEX IF EXISTS expense_request_source_idx;
DROP INDEX IF EXISTS expense_request_source_key_key;
DROP INDEX IF EXISTS expense_request_workbook_ref_key;
ALTER TABLE expense_request DROP CONSTRAINT IF EXISTS expense_request_payment_method_valid;
ALTER TABLE expense_request DROP CONSTRAINT IF EXISTS expense_request_source_valid;
ALTER TABLE expense_request DROP COLUMN IF EXISTS note; -- DESTRUCTIVE: rollback only; drops what UP added
ALTER TABLE expense_request DROP COLUMN IF EXISTS payment_method; -- DESTRUCTIVE: rollback only; drops what UP added
ALTER TABLE expense_request DROP COLUMN IF EXISTS original_text; -- DESTRUCTIVE: rollback only; drops what UP added
ALTER TABLE expense_request DROP COLUMN IF EXISTS source_key; -- DESTRUCTIVE: rollback only; drops what UP added
ALTER TABLE expense_request DROP COLUMN IF EXISTS workbook_ref; -- DESTRUCTIVE: rollback only; drops what UP added
ALTER TABLE expense_request DROP COLUMN IF EXISTS source; -- DESTRUCTIVE: rollback only; drops what UP added
