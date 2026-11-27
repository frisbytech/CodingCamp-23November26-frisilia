# Design Document

## Overview

The Expense & Budget Visualizer is a fully client-side, single-page web application built with plain HTML5, CSS3, and Vanilla JavaScript — no frameworks, no build tools, no backend. Users add expense transactions with an item name, amount, and category; the app tracks a running total balance and renders a live pie chart of spending by category. All data persists in the browser's `localStorage` so sessions survive page reloads.

The application targets static hosting (e.g., GitHub Pages) and must work in the latest stable versions of Chrome, Firefox, Edge, and Safari.

**Key design goals:**
- Zero dependencies beyond Chart.js (loaded via CDN)
- Pure DOM manipulation — no virtual DOM or reactive framework
- Single source of truth: in-memory `transactions[]` array, always mirrored to `localStorage`
- All UI updates triggered by explicit re-render calls after state mutations

---

## Architecture

The application follows a simple **State → Render** pattern. All logic lives in `js/script.js`; there is no module bundler or import/export (the file is included as a plain `<script defer>` tag).

```
┌───────────────────────────────────────────────┐
│                   index.html                  │
│  ┌────────┐  ┌──────────────┐  ┌───────────┐ │
│  │ Header │  │     Main     │  │  Sidebar  │ │
│  │Balance │  │Input Form +  │  │Pie Chart  │ │
│  │Display │  │Trans. List   │  │           │ │
│  └────────┘  └──────────────┘  └───────────┘ │
└───────────────────────────────────────────────┘
            │ DOM Events (submit, click)
            ▼
┌───────────────────────────────────────────────┐
│                  js/script.js                 │
│                                               │
│  ┌────────────────────────────────────────┐   │
│  │            Application State          │   │
│  │  transactions: Transaction[]          │   │
│  │  sortMode: 'none' | 'amount-asc' |    │   │
│  │            'amount-desc' | 'category' │   │
│  │  theme: 'light' | 'dark'              │   │
│  │  spendingLimit: number                │   │
│  └───────────────┬────────────────────────┘   │
│                  │                             │
│  ┌───────────────▼────────────────────────┐   │
│  │          State Mutation Layer          │   │
│  │  addTransaction(tx)                   │   │
│  │  deleteTransaction(id)                │   │
│  │  setSortMode(mode)                    │   │
│  │  toggleTheme()                        │   │
│  └───────────────┬────────────────────────┘   │
│                  │ calls                       │
│  ┌───────────────▼────────────────────────┐   │
│  │            Persistence Layer          │   │
│  │  saveToStorage()                      │   │
│  │  loadFromStorage()                    │   │
│  └───────────────┬────────────────────────┘   │
│                  │ then calls                  │
│  ┌───────────────▼────────────────────────┐   │
│  │             Render Layer              │   │
│  │  renderAll()                          │   │
│  │  renderBalance()                      │   │
│  │  renderTransactionList()              │   │
│  │  renderChart()                        │   │
│  └────────────────────────────────────────┘   │
└───────────────────────────────────────────────┘
            │ Chart.js API calls
            ▼
┌───────────────────────────────────────────────┐
│          Chart.js v4 (CDN, UMD build)         │
└───────────────────────────────────────────────┘
```

**Data flow for every user action:**
1. User triggers a DOM event (form submit or delete button click)
2. Event handler validates input (if applicable)
3. State array is mutated (`addTransaction` / `deleteTransaction`)
4. `saveToStorage()` persists the updated array to `localStorage`
5. `renderAll()` re-renders balance, transaction list, and chart from the current state

---

## Components and Interfaces

### HTML Structure (`index.html`)

```
<html>
└── <body data-theme="light">
    ├── <header>
    │   ├── <h1>  — app title
    │   ├── <div #balance-display>  — total balance
    │   └── <button #theme-toggle>  — dark/light switch
    └── <main>
        ├── <section #form-section>
        │   └── <form #transaction-form>
        │       ├── <input #item-name>
        │       ├── <input #amount>
        │       ├── <select #category>  (Food | Transport | Fun)
        │       ├── <p #form-error>  — validation message
        │       └── <button type="submit">
        ├── <section #list-section>
        │   ├── <div #sort-controls>
        │   │   ├── <button data-sort="amount-asc">
        │   │   ├── <button data-sort="amount-desc">
        │   │   └── <button data-sort="category">
        │   └── <ul #transaction-list>
        │       └── <li>  (one per transaction, rendered dynamically)
        │           ├── <span class="tx-name">
        │           ├── <span class="tx-amount">
        │           ├── <span class="tx-category">
        │           └── <button class="delete-btn" data-id="...">
        └── <section #chart-section>
            └── <canvas #pie-chart>
```

### JavaScript Module Responsibilities (`js/script.js`)

| Function | Responsibility |
|---|---|
| `init()` | Entry point: load storage, apply theme, render all, attach event listeners |
| `addTransaction(name, amount, category)` | Validate, create a new `Transaction` object with a UUID, push to state array, persist, re-render |
| `deleteTransaction(id)` | Filter state array by id, persist, re-render |
| `setSortMode(mode)` | Update `sortMode`, re-render list only (no storage write — Requirement 8.4) |
| `toggleTheme()` | Toggle `theme` state, persist to storage, apply `data-theme` attribute on `<body>` |
| `saveToStorage()` | `localStorage.setItem('ebv_transactions', JSON.stringify(transactions))` |
| `loadFromStorage()` | Wrapped in try/catch; on failure shows warning banner, initialises to `[]` |
| `renderBalance()` | Sum all amounts, update `#balance-display` text |
| `renderTransactionList()` | Clone sorted transactions array, build `<li>` elements, attach delete listeners |
| `renderChart()` | Compute per-category totals, call `chart.data.datasets[0].data = [...]`, call `chart.update()` |
| `renderAll()` | Calls `renderBalance()`, `renderTransactionList()`, `renderChart()` |
| `getSortedTransactions()` | Returns a sorted copy of `transactions[]` based on `sortMode`; never mutates original |
| `computeCategoryTotals()` | Returns `{ Food: n, Transport: n, Fun: n }` from the current `transactions[]` |
| `generateId()` | Returns `crypto.randomUUID()` (or a timestamp-based fallback for older Safari) |

### CSS Responsibilities (`css/style.css`)

| Selector / Rule | Purpose |
|---|---|
| `body[data-theme="dark"]` | Dark mode overrides via CSS custom properties |
| `.tx-high-spend` | Red border / background highlight for transactions exceeding `SPENDING_LIMIT` |
| `@media (max-width: 600px)` | Stack `.main-grid` columns to single column |
| `:focus-visible` | Visible keyboard focus indicator on all interactive elements |

---

## Data Models

### Transaction Object

Each transaction is a plain JavaScript object stored in the in-memory array and serialised to `localStorage`:

```js
{
  id: string,        // crypto.randomUUID() — unique, stable across sessions
  name: string,      // Item_Name — trimmed, non-empty
  amount: number,    // positive float — Amount in currency units
  category: string,  // 'Food' | 'Transport' | 'Fun'
  createdAt: number  // Date.now() — epoch ms, for stable default ordering
}
```

### localStorage Schema

| Key | Type | Description |
|---|---|---|
| `ebv_transactions` | `JSON string → Transaction[]` | Full transaction array |
| `ebv_theme` | `'light' \| 'dark'` | Persisted theme preference |

Stored as:
```json
[
  { "id": "uuid-...", "name": "Coffee", "amount": 25000, "category": "Food", "createdAt": 1700000000000 },
  { "id": "uuid-...", "name": "Grab", "amount": 15000, "category": "Transport", "createdAt": 1700000001000 }
]
```

### Application State (in-memory)

```js
let transactions = [];          // Transaction[] — single source of truth
let sortMode = 'none';          // 'none' | 'amount-asc' | 'amount-desc' | 'category'
let theme = 'light';            // 'light' | 'dark'
const SPENDING_LIMIT = 100000;  // threshold for high-spend highlight (Requirement 9)
let chartInstance = null;       // Chart.js instance, created once on init
```

### Validation Rules

| Field | Rule |
|---|---|
| `name` | Trimmed value must be non-empty string |
| `amount` | Must be a finite number greater than 0 (rejects `NaN`, `0`, negative, non-numeric) |
| `category` | Must be exactly one of `'Food'`, `'Transport'`, `'Fun'` |

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Transaction addition round-trip

*For any* valid transaction (non-empty name, positive amount, valid category), after adding it to the application, reading back all transactions from `localStorage` and deserialising them SHALL yield an array that contains a transaction with the same `name`, `amount`, and `category`.

**Validates: Requirements 1.3, 5.1**

---

### Property 2: Whitespace and invalid amounts are rejected

*For any* string composed entirely of whitespace characters submitted as the item name, OR any non-positive / non-numeric value submitted as the amount, the application SHALL not add a transaction and the transaction list length SHALL remain unchanged.

**Validates: Requirements 1.4, 1.5**

---

### Property 3: Total balance equals sum of all amounts

*For any* sequence of add and delete operations, the displayed Total_Balance SHALL always equal the arithmetic sum of the `amount` field of every transaction currently in `localStorage`.

**Validates: Requirements 3.4**

---

### Property 4: Delete removes exactly one transaction

*For any* transaction list and any transaction id in that list, deleting that transaction SHALL result in a list that contains exactly every other transaction, with no duplicates introduced or removed beyond the target.

**Validates: Requirements 2.5**

---

### Property 5: Category totals partition the total balance

*For any* non-empty transaction list, the sum of `computeCategoryTotals()` values (`Food + Transport + Fun`) SHALL equal `Total_Balance`.

**Validates: Requirements 4.1, 3.4**

---

### Property 6: Sort does not mutate storage

*For any* transaction list and any sort mode, applying `getSortedTransactions()` SHALL not change the array stored in `localStorage` — only the render order changes.

**Validates: Requirements 8.4**

---

### Property 7: LocalStorage round-trip preserves data

*For any* array of valid transactions, serialising with `JSON.stringify` then deserialising with `JSON.parse` SHALL produce an array that is structurally equivalent to the original (same `id`, `name`, `amount`, `category`, `createdAt` for every element).

**Validates: Requirements 5.1, 5.2, 5.3**

---

### Property 8: Theme toggle is idempotent over two applications

*For any* initial theme value, toggling the theme twice SHALL return the application to its original theme value.

**Validates: Requirements 10.2**

---

## Error Handling

| Scenario | Handling Strategy |
|---|---|
| `localStorage` unavailable (private mode, SecurityError) | `loadFromStorage()` wraps access in try/catch; catches `SecurityError` and `SyntaxError`; shows a `#storage-warning` banner; initialises `transactions = []` |
| Corrupt JSON in `localStorage` | `JSON.parse` throws `SyntaxError`; caught by same try/catch; fallback to empty array |
| `localStorage` quota exceeded on write | `saveToStorage()` wraps `setItem` in try/catch; on `QuotaExceededError` shows a transient error message |
| Form submitted with empty fields | Synchronous validation before any state mutation; `#form-error` paragraph updated with a descriptive message; transaction not added |
| Form submitted with invalid amount | Same synchronous validation path; amount checked with `isFinite(v) && Number(v) > 0` |
| `crypto.randomUUID()` unavailable | Fallback: `Date.now().toString(36) + Math.random().toString(36).slice(2)` |
| Chart.js CDN fails to load | `chartInstance` remains `null`; `renderChart()` guards with `if (!chartInstance) return`; rest of UI continues to function |

---

## Testing Strategy

This feature is a UI-centric application built with Vanilla JavaScript and DOM manipulation, with no server-side logic and no pure algorithmic transformation layer exposed as module exports. The primary correct-by-construction guarantee comes from the correctness properties above. Tests are structured in two tiers:

### Unit / Property-Based Tests

**Library**: [fast-check](https://github.com/dubzzz/fast-check) (property-based testing for JavaScript)

Each test must run a minimum of **100 iterations**. Each property test references its design property via the tag comment format: `Feature: expense-budget-visualizer, Property N: <property_text>`.

Property tests target the pure logic functions that can be extracted and tested in isolation without a DOM environment (e.g., using Node.js or jsdom):

| Test | Maps to |
|---|---|
| Transaction addition round-trip via `addTransaction` + `loadFromStorage` | Property 1 |
| Whitespace name and invalid amount rejection | Property 2 |
| Balance always equals sum of amounts after arbitrary add/delete sequence | Property 3 |
| Delete removes exactly the targeted transaction | Property 4 |
| Category totals always sum to total balance | Property 5 |
| `getSortedTransactions()` never mutates the source array | Property 6 |
| `JSON.stringify` + `JSON.parse` round-trip preserves all fields | Property 7 |
| `toggleTheme()` applied twice returns original value | Property 8 |

**Example property test skeleton (fast-check):**
```js
// Feature: expense-budget-visualizer, Property 3: Total balance equals sum of all amounts
fc.assert(
  fc.property(
    fc.array(validTransactionArbitrary(), { minLength: 0, maxLength: 50 }),
    (txList) => {
      const sum = txList.reduce((acc, tx) => acc + tx.amount, 0);
      expect(computeBalance(txList)).toBe(sum);
    }
  ),
  { numRuns: 100 }
);
```

### Example-Based Unit Tests

Concrete scenarios that complement properties:

- Form submits with all valid fields → transaction appears in list and localStorage
- Form submits with empty name → error shown, list unchanged
- Form submits with amount = 0 → error shown, list unchanged
- Form submits with negative amount → error shown, list unchanged
- Delete button on a transaction → that transaction removed, balance updated
- Load from localStorage with pre-seeded data → list, balance, chart all populated
- Load from corrupted localStorage → warning shown, starts empty
- Sort by amount ascending → list in ascending order, localStorage unchanged
- Sort by category → list in alphabetical category order
- Amount above `SPENDING_LIMIT` → transaction gets `.tx-high-spend` class
- Theme toggle → `data-theme` attribute flips; preference saved to localStorage
- Theme persists on reload → `data-theme` matches saved preference before first paint

### Integration / Manual Browser Tests

Since no test runner runs in an actual browser by default, the following should be verified manually or with a tool like Playwright:

- Pie chart renders correctly with 1, 2, and 3 active categories
- Pie chart updates on add and delete
- Responsive layout at 320px, 600px, and 1920px viewport widths
- Keyboard navigation — all interactive elements reachable and operable via Tab/Enter
- Focus indicators visible on all interactive elements
- WCAG AA contrast ratios verified in both light and dark mode (requires manual check with a contrast analyser)
- Chart.js CDN offline → rest of UI still functional

### Test File Location

```
/
├── index.html
├── css/style.css
├── js/script.js
└── tests/
    ├── unit.test.js       (fast-check property tests + example-based unit tests)
    └── setup.js           (jsdom environment bootstrap)
```
