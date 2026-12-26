CREATE TABLE notes (
    id          UUID PRIMARY KEY,
    user_id     VARCHAR(255) NOT NULL,
    title       VARCHAR(255) NOT NULL,
    content     JSON NOT NULL,
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at  TIMESTAMP WITH TIME ZONE NOT NULL,
    deleted_at  TIMESTAMP WITH TIME ZONE,
    revision    BIGINT NOT NULL
);
CREATE SEQUENCE note_revision;
CREATE INDEX notes_sync_idx ON notes (user_id, revision);