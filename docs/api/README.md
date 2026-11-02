# API contract

The canonical contract is
[`contracts/openapi/helloquez.v1.yaml`](../../contracts/openapi/helloquez.v1.yaml).

Generate the TypeScript schema with:

```bash
cd apps/web
pnpm openapi
```

The generated file is `apps/web/src/lib/api-schema.ts`. The web app currently
uses a small hand-written type layer for readability; both must stay aligned
with the OpenAPI document. The CI review should treat the contract as the
source of truth for new clients.
