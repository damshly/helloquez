# Scripts

Operational helpers belong here. They must not contain application business
logic; business rules live in `apps/api/internal`.

The MVP uses the `Makefile` for the common commands. Add scripts here only
when a shell workflow is genuinely reusable (for example data export or a
deployment smoke test).
