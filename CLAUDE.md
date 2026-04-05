# Niro — Project Instructions

## Stack
- **Backend**: Laravel 13, PHP 8.5, Passport (OAuth2), Reverb (WebSockets), Pest 4, Pint
- **Frontend**: React + Vite, Material UI (@emotion), FullCalendar, FontAwesome
- **Auth**: Laravel Passport (Bearer tokens)

## Key Commands
```bash
# Backend
cd backend
php artisan serve               # dev server
php artisan test --compact      # run tests
vendor/bin/pint --dirty --format agent  # format PHP (run after any PHP edit)
php artisan route:list --except-vendor  # inspect routes

# Frontend
cd web
npm run dev    # dev server
npm run build  # production build
```

## Rules
- Follow conventions in `backend/AGENTS.md` for all Laravel/PHP work — it contains Boost guidelines
- Always run `vendor/bin/pint --dirty --format agent` after editing any PHP file
- Use `php artisan make:` commands to create models, migrations, controllers — never create manually
- API routes live under `backend/routes/api.php`, return `{ data, error }` shape via Eloquent Resources
- Frontend components live under `web/src/` — React functional components, no class components
- Named exports only, no default exports in frontend

## Structure
```
niro/
├── backend/          # Laravel 13 app
│   ├── app/Http/Controllers/Api/   # API controllers (versioned)
│   ├── app/Models/                 # Eloquent models
│   ├── database/migrations/        # DB migrations
│   └── tests/                      # Pest feature + unit tests
└── web/              # React + Vite frontend
    └── src/
        ├── Components/             # Reusable UI components
        ├── Management/             # Admin/management views
        └── Pages/                  # Route-level page components
```
