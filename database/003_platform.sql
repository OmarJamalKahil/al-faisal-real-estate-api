BEGIN;
SELECT pg_advisory_xact_lock(827341);
ALTER TABLE admins ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'office';
ALTER TABLE admins ALTER COLUMN office_id DROP NOT NULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='admins'::regclass AND conname='admins_role_scope') THEN
    ALTER TABLE admins ADD CONSTRAINT admins_role_scope CHECK (
      (role='office' AND office_id IS NOT NULL) OR (role='platform' AND office_id IS NULL)
    ), ADD CONSTRAINT admins_office_identity UNIQUE(id,office_id);
  END IF;
END $$;
ALTER TABLE properties ADD COLUMN IF NOT EXISTS office_id bigint;
UPDATE properties p SET office_id=a.office_id FROM admins a WHERE p.created_by=a.id AND p.office_id IS NULL;
ALTER TABLE properties ALTER COLUMN office_id SET NOT NULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='properties'::regclass AND conname='properties_office_creator') THEN
    ALTER TABLE properties ADD CONSTRAINT properties_office_creator FOREIGN KEY(created_by,office_id) REFERENCES admins(id,office_id);
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS properties_office_published ON properties(office_id,published_at DESC,id DESC);
COMMIT;
