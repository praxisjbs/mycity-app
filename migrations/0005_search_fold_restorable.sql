-- M0 search_fold() calls unaccent by its schema and its dictionary, so a dump restores whole.
-- pg_restore runs with an empty search_path (MIGRATIONS.md §10). 0001 wrote unaccent() bare,
-- which finds neither the function nor its dictionary there, so every index on search_fold()
-- failed to build and no dump of the database restored (the restore drill, 30/11/2026). The
-- result is the same text for every input, so the indexes built on it stay valid.
-- UP
CREATE OR REPLACE FUNCTION search_fold(value text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT lower(public.unaccent('public.unaccent'::regdictionary, coalesce(value, '')));
$$;

-- DOWN
CREATE OR REPLACE FUNCTION search_fold(value text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT lower(unaccent(coalesce(value, '')));
$$;
