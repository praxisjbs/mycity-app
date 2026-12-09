-- M8: the numbering of expenses workbook downloads, "W0001" (docs/guides/expenses.md §4, §6.9 rule 2): each
-- download's number is the prefix of the references its new rows take (W0012-001). A setting, not data: the
-- prefix is MyCity's to change on Settings · Documents & Numbering.
-- UP
INSERT INTO numbering_scheme (doc_type, prefix, padding, separator, reset, include_period)
VALUES ('expense_workbook', 'W', 4, '', 'never', false)
ON CONFLICT (doc_type) DO NOTHING;

-- DOWN
DELETE FROM numbering_scheme s
 WHERE s.doc_type = 'expense_workbook'
   AND NOT EXISTS (SELECT 1 FROM numbering_counter nc WHERE nc.doc_type = s.doc_type);
