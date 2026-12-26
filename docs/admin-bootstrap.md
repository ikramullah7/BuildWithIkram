# Hosted administrator bootstrap

This operator-only script is separate from schema migrations and is never included in the website. It has not been run against hosted Supabase.

1. Copy `scripts/config/admin-bootstrap.env.example` to `.env.admin-bootstrap` in the repository root. This private filename is ignored by Git.
2. Fill in the blank email/password fields privately, plus the hosted project URL/reference, privileged Supabase service-role or secret API key and PostgreSQL connection URI. Obtain the database URI from Supabase Connect; percent-encode its database password. Use the hosted project's direct connection or its session pooler (not a transaction pooler). TLS certificate verification stays enabled.
3. Validate configuration without connecting:

```sh
node --env-file=.env.admin-bootstrap scripts/bootstrap-admin.mjs
```

4. Only when the owner is ready to change the displayed target project:

```sh
node --env-file=.env.admin-bootstrap scripts/bootstrap-admin.mjs --apply
```

An absent account is created with its email confirmed by the privileged owner bootstrap and the supplied password. Existing accounts must already have verified their email; their passwords are never changed. Administrator membership is idempotent. Auth account creation cannot be rolled back by PostgreSQL: if granting membership fails after account creation, the account remains and rerunning can finish. The script never deletes identities or imports local test data. A private configuration file is not a database migration and must never be committed or uploaded to Cloudflare. Clear it securely once no longer needed.
