-- =============================================================================
-- ThirdEye AI Database Migration: Version 2
-- Migration: Add Finding Suppression / Ignore Columns
-- Compatibility: PostgreSQL 9.6+, H2 2.x+
-- Description: Adds suppression tracking columns ('ignored', 'ignored_reason',
--              'ignored_at') to the 'findings' table without dropping data.
-- =============================================================================

ALTER TABLE findings 
    ADD COLUMN IF NOT EXISTS ignored BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE findings 
    ADD COLUMN IF NOT EXISTS ignored_reason VARCHAR(1000);

ALTER TABLE findings 
    ADD COLUMN IF NOT EXISTS ignored_at TIMESTAMP;

-- Backfill existing rows if any were created without default
UPDATE findings 
SET ignored = FALSE 
WHERE ignored IS NULL;
