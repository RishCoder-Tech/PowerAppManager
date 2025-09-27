This project can connect to multiple backends for storage:

- SQL Server (preferred when `SQLSERVER_CONNECTION_STRING` is set)
- PostgreSQL (when `DATABASE_URL` is set)
- In-memory fallback (no env set)

To connect to an existing Blazor SQL Server database (recommended flow):

1. Set environment variable:

```bash
export SQLSERVER_CONNECTION_STRING="Server=your_server;Database=your_db;User Id=sa;Password=your_password;TrustServerCertificate=true"
```

2. Install dependencies:

```bash
npm install
```

3. Start the dev server:

```bash
npm run dev
```

Notes:
- The server will prefer `SQLSERVER_CONNECTION_STRING`. If the connection fails, it will fall back to PostgreSQL (if `DATABASE_URL` is set) or an in-memory store.
- The project uses `drizzle-orm` for Postgres migrations; `drizzle-kit` currently targets Postgres. If you need to run migrations against SQL Server, consider using EF Core migrations in the Blazor project or manually create the tables matching `shared/schema.ts`.
- Make sure the `users` and `power_apps` tables exist with the columns expected by `shared/schema.ts` (e.g., `id`, `title`, `owner`, `dev_environment`, `qa_environment`, `prod_environment`, `pii`, `data_source`, `status`, `premium_license`).

Security:
- Never commit connection strings.
- Use managed identities or secrets stores in production.
