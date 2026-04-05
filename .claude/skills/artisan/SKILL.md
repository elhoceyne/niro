---
description: Run and explain Laravel Artisan commands for this project
argument-hint: <artisan command or description of what you need>
---

## Context

!`cd /Users/macbook/Desktop/Home/Development/niro/backend && php artisan list --format=json 2>/dev/null | python3 -c "import sys,json; cmds=json.load(sys.stdin)['commands']; print('\n'.join(c['name'] for c in cmds if not c['name'].startswith('_')))" 2>/dev/null | head -60`

## Instructions

The user wants to run or understand an Artisan command: **$ARGUMENTS**

1. Find the most appropriate `php artisan` command from the list above
2. Check its options with `php artisan [command] --help` if needed
3. Always pass `--no-interaction` to prevent prompts
4. Run from `backend/` directory
5. If generating a file (model, migration, controller), confirm the output path before proceeding
