# PostgreSQL operations

- Development: `infrastructure/compose/compose.dev.yml` exposes PostgreSQL on
  `127.0.0.1:5432` only.
- Production: PostgreSQL is on the internal `backend` network and has no
  published port.
- Migrations are applied by the one-shot `migrate` service, or explicitly with
  `make migrate`. The API does not auto-migrate in production.
- Backups: `backup.sh` writes a custom-format `pg_dump`. For production, add
  WAL archiving/PITR where the host supports it, encrypt backups, and rehearse
  a restore.
- Roles for a hardened deployment: a migrator role for DDL, an application
  role with DML only, and a read-only role for diagnostics. The MVP compose
  uses one role for simplicity and must be separated before public launch.
