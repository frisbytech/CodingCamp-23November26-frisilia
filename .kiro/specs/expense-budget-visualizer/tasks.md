# Implementation Plan: Expense & Budget Visualizer

## Overview

Build a client-side expense tracking web application using plain HTML5, CSS3, and Vanilla JavaScript, with Local Storage persistence and a Chart.js (CDN) pie chart. Implementation follows the State → Render architecture from the design document: an in-memory `transactions[]` array is the single source of truth, every mutation is mirrored to `localStorage`, and all UI updates go through explicit render functions. The project must remain deployable as a static site on GitHub Pages with no build tools.

## Tasks

- [x] 1. Set up project structure and HTML skeleton
  - Create `index.html` in the project root with semantic HTML structure (`<header>`, `<main>`, `<section>`, `<form>`, `<ul>`) matching the HTML structure in the design document
  - Include the balance display, theme toggle button, transaction form (item name input, amount input, category select with exactly `Food`, `Transport`, `Fun`), form error paragraph, sort controls, transaction list container, and pie chart `<canvas>`
  - Link Chart.js v4 UMD build via CDN, `css/style.css`, and `js/script.js` (loaded with `defer`)
  - Create empty `css/style.css`, `js/script.js`, and `assets/` directory
  - _Requirements: 1.1, 1.2, 6.4, 7.1, 7.2, 7.3, 7.4, 7.5_

- [x] 2. Implement state and persistence layer
  - [x] 2.1 Implement application state and transaction model
    - Define the `transactions` state array, `sortMode`, `theme`, `SPENDING_LIMIT` (100000), and `chartInstance` variables per the design document
    - Implement `generateId()` using `crypto.randomUUID()` with timestamp-based fallback
    - Implement `saveToStorage()` writing `ebv_transactions` (and `ebv_theme`) wrapped in try/catch for `QuotaExceededError`
    - Implement `loadFromStorage()` wrapped in try/catch; on `SecurityError`/`SyntaxError` show a `#storage-warning` banner and initialise with an empty array
    - _Requirements: 5.1, 5.2, 5.4_

  - [x] 2.2 Implement pure logic functions
    - Implement `getSortedTransactions()` returning a sorted copy (by `amount-asc`, `amount-desc`, or `category`) without mutating the source array
    - Implement `computeCategoryTotals()` returning `{ Food, Transport, Fun }` totals
    - Implement `computeBalance()` summing all transaction amounts
    - Implement form field validation: non-empty trimmed name, finite positive amount, valid category
    - _Requirements: 1.4, 1.5, 3.4, 8.4_

  - [ ]* 2.3 Set up test infrastructure and write property tests for pure logic
    - Set up a test directory (`tests/unit.test.js`, `tests/setup.js`) with a Node.js test runner (e.g. Vitest in `--run` mode) and jsdom for the DOM-dependent functions
    - **Property 6: Sort does not mutate storage**
    - **Validates: Requirements 8.4**
    - **Property 7: LocalStorage round-trip preserves data**
    - **Validates: Requirements 5.1, 5.2, 5.3**
    - Run property tests with fast-check, minimum 100 iterations each

  - [ ]* 2.4 Write property tests for state mutation and balance logic
    - **Property 1: Transaction addition round-trip**
    - **Validates: Requirements 1.3, 5.1**
    - **Property 2: Whitespace and invalid amounts are rejected**
    - **Validates: Requirements 1.4, 1.5**
    - **Property 3: Total balance equals sum of all amounts**
    - **Validates: Requirements 3.4**
    - **Property 4: Delete removes exactly one transaction**
    - **Validates: Requirements 2.5**
    - **Property 5: Category totals partition the total balance**
    - **Validates: Requirements 4.1, 3.4**
    - Run all property tests with fast-check, minimum 100 iterations each

- [x] 3. Implement state mutation and render layer
  - [x] 3.1 Implement mutation functions
    - Implement `addTransaction(name, amount, category)`: validate, create transaction object with UUID and `createdAt`, push to state, persist, re-render
    - Implement `deleteTransaction(id)`: filter state by id, persist, re-render
    - Implement `setSortMode(mode)`: update sort mode, re-render list only (no storage write)
    - _Requirements: 1.3, 2.5, 8.1, 8.2, 8.3_

  - [x] 3.2 Implement render functions
    - Implement `renderBalance()` updating `#balance-display` as the most prominent element
    - Implement `renderTransactionList()` building `<li>` elements from `getSortedTransactions()` showing name, amount, and category, with a delete button per transaction, scrollable container, and `.tx-high-spend` class for amounts above `SPENDING_LIMIT`
    - Implement `renderChart()` computing per-category totals and updating the Chart.js instance (guard when `chartInstance` is null)
    - Implement `renderAll()` calling all three
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 4.2, 4.3, 4.4, 9.2, 9.3_

  - [x] 3.3 Implement `init()` and event wiring
    - Implement `init()`: load from storage, apply persisted theme, create the Chart.js pie chart instance, render all, attach event listeners
    - Wire form submit (validate, add, show error, reset fields on success), delete clicks (event delegation on the list), and sort control buttons
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 2.5, 5.3, 8.3_

  - [ ]* 3.4 Write unit tests for form validation and mutations
    - Valid submit adds transaction and resets form; empty name, zero amount, and negative amount each show an error and leave the list unchanged
    - Delete removes the transaction and updates balance; corrupted localStorage shows warning and starts empty
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 2.5, 5.4_

- [x] 4. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implement theme toggle and persistence
  - [x] 5.1 Implement `toggleTheme()`
    - Toggle `theme` state, persist to `localStorage` key `ebv_theme`, apply `data-theme` attribute on `<body>`
    - On init, read the stored theme and apply it before first render to prevent a flash of the wrong theme
    - _Requirements: 10.1, 10.2, 10.3, 10.4_

  - [ ]* 5.2 Write property and unit tests for theme toggle
    - **Property 8: Theme toggle is idempotent over two applications**
    - **Validates: Requirements 10.2**
    - Unit test: toggling flips `data-theme`; preference saved to localStorage; reload applies saved theme
    - _Requirements: 10.2, 10.3, 10.4_

- [x] 6. Implement responsive layout and visual design
  - [x] 6.1 Write the CSS layout and theming
    - Style `css/style.css` using Flexbox for primary layout composition with a `.main-grid` layout for the sections
    - Define light theme and `body[data-theme="dark"]` overrides using CSS custom properties
    - Add a `@media (max-width: 600px)` breakpoint stacking sections vertically; ensure no horizontal overflow from 320px to 1920px
    - Style `.tx-high-spend` highlight, scrollable transaction list, prominent balance display, and `:focus-visible` indicators on all interactive elements
    - Ensure WCAG AA contrast in both themes
    - _Requirements: 2.2, 6.1, 6.2, 6.3, 9.2, 13.1, 13.2, 13.3, 13.4_

- [x] 7. Final checkpoint and integration verification
  - [x] 7.1 Verify full integration
    - Verify all components are wired: form → state → storage → render (balance, list, chart); delete → state → storage → render; sort → list only; theme → attribute + storage
    - Verify the app functions correctly when opened directly as static files (GitHub Pages compatible, no server-side processing)
    - _Requirements: 7.5, 5.3, 3.2, 3.3, 4.2, 4.3_

  - [ ]* 7.2 Write integration tests
    - Load with pre-seeded localStorage → list, balance, and chart data populated
    - Add and delete flows update balance and chart data
    - _Requirements: 5.3, 3.2, 3.3, 4.2, 4.3_

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests (fast-check, 100+ runs each) validate the eight correctness properties from the design document
- Unit tests validate specific examples and edge cases
- Manual browser verification (responsive widths, keyboard navigation, WCAG contrast, chart rendering) is documented in the design's testing strategy but is not a coding task

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2"] },
    { "id": 3, "tasks": ["2.3", "2.4"] },
    { "id": 4, "tasks": ["3.1"] },
    { "id": 5, "tasks": ["3.2"] },
    { "id": 6, "tasks": ["3.3"] },
    { "id": 7, "tasks": ["3.4"] },
    { "id": 8, "tasks": ["4"] },
    { "id": 9, "tasks": ["5.1"] },
    { "id": 10, "tasks": ["5.2"] },
    { "id": 11, "tasks": ["6.1"] },
    { "id": 12, "tasks": ["7.1"] },
    { "id": 13, "tasks": ["7.2"] }
  ]
}
```
