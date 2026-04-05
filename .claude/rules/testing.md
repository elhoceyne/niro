---
paths:
  - "backend/tests/**/*.php"
---

# Pest Testing Rules

- Create tests with `php artisan make:test --pest {Name}`
- Run: `php artisan test --compact` or filtered: `php artisan test --compact --filter=testName`
- Use `it()` + `expect()` syntax — not `test()` + `assert*()`
- Use model factories for test data — check factory states before setting attributes manually
- Use `RefreshDatabase` trait for tests that hit the DB
- Most tests should be feature tests (`tests/Feature/`), not unit tests
- Never delete tests without explicit user approval
- Mock external dependencies (HTTP, mail, queues) — not internal Laravel services
