CREATE TABLE IF NOT EXISTS gradeup_documents (
  path text PRIMARY KEY CHECK (length(path) BETWEEN 1 AND 512),
  value jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS gradeup_audit_time ON gradeup_documents
  ((value->>'at'), path) WHERE path LIKE 'adminAudit/%';
CREATE TABLE IF NOT EXISTS gradeup_identities (
  issuer text NOT NULL,
  subject text NOT NULL,
  uid text NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student','manager','admin','owner')),
  evidence_id text NOT NULL,
  PRIMARY KEY (issuer, subject)
);
CREATE TABLE IF NOT EXISTS gradeup_schema_versions (
  version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO gradeup_schema_versions(version) VALUES (1) ON CONFLICT DO NOTHING;
