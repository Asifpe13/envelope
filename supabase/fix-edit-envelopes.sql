-- ============================================================
-- מספיק לקובץ הזה בלבד לתיקון עריכה / This short file alone is
-- enough for the edit fix — do not re-run full schema.sql.
-- Fix: editing envelopes fails with:
--   record "new" has no field "updated_at"
-- Cause: an UPDATE trigger expects updated_at, but the column
-- was missing / dropped. Paste into Supabase → SQL Editor → Run.
-- ============================================================

ALTER TABLE public.envelopes
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

UPDATE public.envelopes
SET updated_at = COALESCE(created_at, now())
WHERE updated_at IS NULL;

ALTER TABLE public.envelopes
  ALTER COLUMN updated_at SET DEFAULT now(),
  ALTER COLUMN updated_at SET NOT NULL;

CREATE OR REPLACE FUNCTION public.envelope_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS envelopes_set_updated_at ON public.envelopes;
DROP TRIGGER IF EXISTS handle_updated_at ON public.envelopes;
DROP TRIGGER IF EXISTS set_updated_at ON public.envelopes;
DROP TRIGGER IF EXISTS set_envelopes_updated_at ON public.envelopes;
DROP TRIGGER IF EXISTS update_envelopes_updated_at ON public.envelopes;
DROP TRIGGER IF EXISTS on_envelopes_updated ON public.envelopes;

CREATE TRIGGER envelopes_set_updated_at
  BEFORE UPDATE ON public.envelopes
  FOR EACH ROW
  EXECUTE PROCEDURE public.envelope_set_updated_at();
