---
paths:
  - "web/src/**/*.jsx"
  - "web/src/**/*.tsx"
  - "web/src/**/*.js"
---

# Frontend Conventions — React 19

## Component Rules
- Functional components only — no class components
- Named exports only — no `export default`
- Pass `ref` directly as a prop — `forwardRef` is deprecated in React 19:
  ```jsx
  // React 19
  function MyInput({ ref, ...props }) { return <input ref={ref} {...props} /> }
  // NOT: forwardRef((props, ref) => ...)
  ```
- Return a cleanup function from ref callbacks instead of useEffect for ref side effects:
  ```jsx
  ref={el => { setup(el); return () => cleanup(el); }}
  ```

## Shared State — Jotai Only
- Use **Jotai atoms** for all shared/global state — do NOT use React Context for state
- Define atoms in a dedicated file (e.g. `web/src/store/atoms.js`), not inside components
- Prefer derived atoms (`atom(get => ...)`) over syncing state between multiple `useState` calls
- Use `atomWithStorage` for state that should persist across page reloads
- Context is only acceptable for static values that never change (e.g. a theme token, a ref) — never for mutable state

## State — Minimize Hook Usage
- Default to **no state** — derive values from props or atoms before reaching for `useState`
- One `useState` per concern; avoid multiple independent state vars that always change together — use a single object or a Jotai atom instead
- Never duplicate server data in local state; keep it in the fetch layer
- Avoid `useEffect` for derived values — compute them inline or with a derived atom
- Avoid `useEffect` for syncing state to state — restructure data flow instead

## Forms & Async
- Use `useActionState` for form submissions and async mutations — replaces manual `useState + isPending + setError`:
  ```jsx
  const [state, dispatch, isPending] = useActionState(async (prev, formData) => { ... }, null)
  ```
- Use `useOptimistic` for instant UI feedback during async operations (wrap updates in `startTransition`)
- Use `useFormStatus` in child components to read parent form's pending state — no prop drilling
- Use `use(promise)` to read async data or context conditionally (works inside `if`/loops)
- Wrap `<form action={handler}>` for native form integration — React extracts `FormData` automatically

## Memoization — Use Sparingly
- Only add `useMemo` for genuinely expensive calculations or to stabilize object references
- Only add `useCallback` when passing functions to `memo`-wrapped components or as hook dependencies
- Profile with React DevTools Profiler before adding any memoization
- Prefer composition (accept JSX as children) over wrapping with `memo`

## Removed — Do Not Use
- `ReactDOM.render()` → use `createRoot()`
- `ReactDOM.hydrate()` → use `hydrateRoot()`
- `forwardRef` wrapper → pass `ref` as a plain prop
- `propTypes` → use TypeScript types
- `defaultProps` → use ES6 default parameters
- Legacy Context API (`contextTypes`, `getChildContext`)

## Project Specifics
- Material UI (`@emotion`) is the component library — use it before writing custom CSS
- FullCalendar imported from `@fullcalendar/*` — check existing usage in `web/src/Pages/` first
- API calls — check `web/src/` for the existing fetch pattern before adding new ones
- If a UI change isn't reflected, the user may need to run `npm run dev` or `npm run build`
