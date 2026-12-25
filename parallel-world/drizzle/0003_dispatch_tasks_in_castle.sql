CREATE TABLE dispatch_tasks (
  id integer PRIMARY KEY AUTOINCREMENT,
  member text NOT NULL,
  instruction text NOT NULL,
  status text NOT NULL DEFAULT 'running',
  result text,
  executor_note text,
  token text NOT NULL,
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
