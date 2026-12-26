ALTER TABLE notes ADD COLUMN parent_id UUID;
ALTER TABLE notes ADD COLUMN kind VARCHAR(20) DEFAULT 'page' NOT NULL;
ALTER TABLE notes ADD COLUMN sort_order DOUBLE PRECISION DEFAULT 0 NOT NULL;
ALTER TABLE notes ADD COLUMN properties JSON;

CREATE INDEX notes_parent_idx ON notes (user_id, parent_id);