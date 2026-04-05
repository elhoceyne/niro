---
paths:
  - "backend/app/Http/**/*.php"
  - "backend/routes/*.php"
  - "backend/app/Models/**/*.php"
  - "backend/database/**/*.php"
---

# Laravel API Conventions

## Always activate the relevant Boost skills first
Before writing, reviewing, or refactoring any backend code, activate the appropriate skill from `backend/AGENTS.md`:

- **`laravel-best-practices`** — any controller, model, migration, form request, policy, job, service class, Eloquent query, route definition, caching, authorization, or architectural decision
- **`passport-development`** — OAuth2 routes, token authentication, `auth:api` middleware, scopes, SPA cookie auth, token lifetimes
- **`pest-testing`** — writing, editing, or fixing any test file (see also `testing.md` rule)
- **`tailwindcss-development`** — Blade templates or any file with Tailwind utility classes

## Conventions
- All controllers extend the base `Controller` — check for shared methods before duplicating
- Use Eloquent API Resources for all responses — never return raw models or arrays
- Response shape: `{ data: T }` for success; validation errors use Laravel's default `{ message, errors }`
- Use Form Request classes for validation — never validate in the controller body
- Group routes with `Route::apiResource()` where possible; prefer named routes
- Protect API routes with `auth:api` (Passport) middleware
- Always run `vendor/bin/pint --dirty --format agent` after editing any PHP file
