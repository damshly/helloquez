// Package db carries the embedded SQL migrations used by the API.
package db

import "embed"

// Migrations is the canonical migration set. Files are applied in lexical
// order and recorded in schema_migrations.
//
//go:embed migrations/*.sql
var Migrations embed.FS
