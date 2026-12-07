-- M0 the vault: a file from outside the image pipeline refuses (over 50 megapixels, or damaged) is
-- `refused`, never served, instead of staying `pending` and being scanned again for ever
-- (docs/guides/foundation.md §11; System Health fault #2 of 07/12/2026).
-- UP
ALTER TABLE document DROP CONSTRAINT IF EXISTS document_scan_status_check;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'document_scan_status_check') THEN
    ALTER TABLE document ADD CONSTRAINT document_scan_status_check
      CHECK (scan_status IN ('clean', 'pending', 'infected', 'skipped', 'refused'));
  END IF;
END;
$$;

-- DOWN
-- A refused file goes back to pending: the code before this file scans it again, as it did.
UPDATE document SET scan_status = 'pending' WHERE scan_status = 'refused';
ALTER TABLE document DROP CONSTRAINT IF EXISTS document_scan_status_check;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'document_scan_status_check') THEN
    ALTER TABLE document ADD CONSTRAINT document_scan_status_check
      CHECK (scan_status IN ('clean', 'pending', 'infected', 'skipped'));
  END IF;
END;
$$;
