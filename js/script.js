// js/script.js — Expense & Budget Visualizer
// Architecture: State → Render (single source of truth pattern)
// All UI updates are triggered by explicit re-render calls after state mutations.

// =============================================================================
// SECTION 1: Application State
// =============================================================================
// Single source of truth. All mutations go through the functions in Section 3.
// Render functions (Section 5) always read from this state.

/** @type {Array<{id: string, name: string, amount: number, category: string, createdAt: number}>} */
let transactions = [];

/**
 * Current sort mode for the transaction list display.
 * Does NOT affect the order transactions are stored in localStorage (Requirement 8.4).
 * @type {'none' | 'amount-asc' | 'amount-desc' | 'category'}
 */
let sortMode = 'none';

/**
 * Current UI theme.
 * @type {'light' | 'dark'}
 */
let theme = 'light';

/**
 * Threshold above which a transaction amount is visually highlighted (Requirement 9).
 * @type {number}
 */
const SPENDING_LIMIT = 100000;

/**
 * Holds the Chart.js pie chart instance created in init().
 * null until init() runs; renderChart() guards against null.
 * @type {import('chart.js').Chart | null}
 */
let chartInstance = null;

// =============================================================================
// SECTION 2: Utility — ID Generation
// =============================================================================

/**
 * Generates a unique string ID for a new transaction.
 * Uses crypto.randomUUID() when available (all modern browsers).
 * Falls back to a timestamp + random suffix for environments where
 * crypto.randomUUID is unavailable (e.g., older Safari, non-secure contexts).
 *
 * @returns {string} A unique ID string.
 */
function generateId() {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  // Fallback: timestamp in base-36 + random characters
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

// =============================================================================
// SECTION 3: Persistence Layer
// =============================================================================
// Requirement 5: Data Persistence

/**
 * Writes the current in-memory state to localStorage.
 *
 * Keys written:
 *  - 'ebv_transactions' → JSON-serialised transactions array (Req. 5.1, 5.2)
 *  - 'ebv_theme'        → current theme string (Req. 10.3)
 *
 * On QuotaExceededError, shows a transient error message in the UI rather
 * than crashing, so the user knows the write did not succeed.
 */
function saveToStorage() {
  try {
    localStorage.setItem('ebv_transactions', JSON.stringify(transactions));
  } catch (err) {
    if (
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED')
    ) {
      _showTransientError(
        'Storage quota exceeded — the latest transaction could not be saved. ' +
          'Try deleting some existing transactions to free up space.'
      );
    }
    // Other errors (e.g. SecurityError in private mode) are silently ignored
    // here; loadFromStorage handles the unavailability case on page load.
  }

  try {
    localStorage.setItem('ebv_theme', theme);
  } catch (_err) {
    // Theme persistence failure is non-critical; ignore silently.
  }
}

/**
 * Reads and parses transaction data from localStorage into the in-memory
 * `transactions` array (Req. 5.3, 5.4).
 *
 * On SecurityError (private/restricted browsing) or SyntaxError (corrupt JSON),
 * the application:
 *   1. Shows a #storage-warning banner (created dynamically, since it is not
 *      present in the static HTML).
 *   2. Initialises transactions to an empty array so the app remains usable.
 *
 * Also reads the persisted theme preference (Req. 10.4).
 */
function loadFromStorage() {
  // --- Read transactions ---
  try {
    const raw = localStorage.getItem('ebv_transactions');
    if (raw !== null) {
      const parsed = JSON.parse(raw); // throws SyntaxError on corrupt data
      if (Array.isArray(parsed)) {
        transactions = parsed;
      } else {
        // Data exists but is not an array — treat as corrupted.
        throw new SyntaxError('Stored transactions is not an array.');
      }
    }
    // raw === null means no data stored yet; keep transactions as []
  } catch (err) {
    // Catches: SecurityError (localStorage blocked), SyntaxError (bad JSON),
    // and any other unexpected error.
    transactions = [];
    _showStorageWarning();
  }

  // --- Read theme ---
  try {
    const savedTheme = localStorage.getItem('ebv_theme');
    if (savedTheme === 'dark' || savedTheme === 'light') {
      theme = savedTheme;
    }
  } catch (_err) {
    // Theme read failure is non-critical; keep the default 'light' theme.
  }
}

// =============================================================================
// SECTION 4: Internal UI Helpers (private to this module)
// =============================================================================

/**
 * Dynamically creates and inserts a persistent #storage-warning banner into the
 * page (before <main>) informing the user that localStorage is unavailable or
 * returned corrupt data. The banner will not be added more than once.
 *
 * @private
 */
function _showStorageWarning() {
  if (document.getElementById('storage-warning')) return; // already shown

  const banner = document.createElement('div');
  banner.id = 'storage-warning';
  banner.setAttribute('role', 'alert');
  banner.textContent =
    'Warning: Local storage is unavailable or contains invalid data. ' +
    'Your transactions will not be saved between sessions.';

  // Insert before <main> if it exists, otherwise prepend to body.
  const main = document.querySelector('main');
  if (main) {
    document.body.insertBefore(banner, main);
  } else {
    document.body.prepend(banner);
  }
}

/**
 * Shows a transient (auto-dismissing) error message in the UI.
 * Used for non-fatal errors like quota exceeded.
 *
 * The message is shown via the #form-error element if available; otherwise a
 * temporary floating element is created and removed after 4 seconds.
 *
 * @private
 * @param {string} message - The error message to display.
 */
function _showTransientError(message) {
  const formError = document.getElementById('form-error');
  if (formError) {
    formError.textContent = message;
    // Auto-clear after 4 s so it does not permanently overwrite form errors.
    setTimeout(() => {
      if (formError.textContent === message) {
        formError.textContent = '';
      }
    }, 4000);
    return;
  }

  // Fallback: floating notification (e.g. called before DOM is ready).
  const notice = document.createElement('div');
  notice.setAttribute('role', 'alert');
  notice.style.cssText =
    'position:fixed;top:1rem;right:1rem;background:#c0392b;color:#fff;' +
    'padding:0.75rem 1rem;border-radius:4px;z-index:9999;max-width:320px;';
  notice.textContent = message;
  document.body.appendChild(notice);
  setTimeout(() => notice.remove(), 4000);
}

// =============================================================================
// SECTION 5: Pure Logic Functions (stateless — Task 2.2)
// Requirements: 1.4, 1.5, 3.4, 8.4
// These functions are intentionally stateless so they can be tested in
// isolation without a DOM environment (see tasks 2.3 / 2.4).
// =============================================================================

/**
 * Returns a sorted **copy** of the global `transactions` array based on the
 * current `sortMode`. The source array and localStorage are never mutated
 * (Requirement 8.4).
 *
 * Sort modes:
 *  - 'amount-asc'  : ascending by amount
 *  - 'amount-desc' : descending by amount
 *  - 'category'    : alphabetical by category string
 *  - 'none'        : original insertion order (by createdAt, ascending)
 *
 * @returns {Array<{id: string, name: string, amount: number, category: string, createdAt: number}>}
 *   A new sorted array; the original `transactions` array is untouched.
 */
function getSortedTransactions() {
  // Shallow copy so sort() does not mutate the source array.
  const copy = transactions.slice();

  switch (sortMode) {
    case 'amount-asc':
      return copy.sort((a, b) => a.amount - b.amount);

    case 'amount-desc':
      return copy.sort((a, b) => b.amount - a.amount);

    case 'category':
      return copy.sort((a, b) => a.category.localeCompare(b.category));

    case 'none':
    default:
      // Restore original insertion order using the createdAt timestamp.
      return copy.sort((a, b) => a.createdAt - b.createdAt);
  }
}

/**
 * Computes the total amount spent per category from the current `transactions`
 * array (Requirement 4.1).
 *
 * @returns {{ Food: number, Transport: number, Fun: number }}
 *   An object whose keys are the three valid categories and whose values are
 *   the sum of all transaction amounts in that category. Missing categories
 *   default to 0.
 */
function computeCategoryTotals() {
  const totals = { Food: 0, Transport: 0, Fun: 0 };

  for (const tx of transactions) {
    if (Object.prototype.hasOwnProperty.call(totals, tx.category)) {
      totals[tx.category] += tx.amount;
    }
  }

  return totals;
}

/**
 * Returns the arithmetic sum of the `amount` field for every transaction in
 * `txArray` (Requirement 3.4).
 *
 * @param {Array<{amount: number}>} [txArray=transactions]
 *   The array to sum. Defaults to the global `transactions` array when
 *   omitted.
 * @returns {number} The total balance, or 0 for an empty array.
 */
function computeBalance(txArray) {
  const arr = txArray !== undefined ? txArray : transactions;
  if (!arr || arr.length === 0) return 0;
  return arr.reduce((sum, tx) => sum + tx.amount, 0);
}

/**
 * Validates the three input fields of the transaction form (Requirements 1.4,
 * 1.5).
 *
 * Validation rules:
 *  - `name`     : trimmed value must be a non-empty string
 *  - `amount`   : must satisfy `isFinite(v) && Number(v) > 0`
 *                 (rejects NaN, 0, negative, non-numeric strings)
 *  - `category` : must be exactly one of 'Food', 'Transport', 'Fun'
 *
 * @param {string} name     - Raw value from the item-name input.
 * @param {string|number} amount - Raw value from the amount input.
 * @param {string} category - Value from the category select.
 * @returns {{ valid: true } | { valid: false, message: string }}
 */
function validateForm(name, amount, category) {
  const VALID_CATEGORIES = ['Food', 'Transport', 'Fun'];

  // Validate name — must be a non-empty string after trimming whitespace.
  if (typeof name !== 'string' || name.trim() === '') {
    return { valid: false, message: 'Item name is required.' };
  }

  // Validate amount — must be finite and strictly positive.
  const numericAmount = Number(amount);
  if (!isFinite(numericAmount) || numericAmount <= 0) {
    return {
      valid: false,
      message: 'Amount must be a positive number greater than zero.',
    };
  }

  // Validate category — must be one of the three accepted values.
  if (!VALID_CATEGORIES.includes(category)) {
    return {
      valid: false,
      message: 'Category must be one of: Food, Transport, Fun.',
    };
  }

  return { valid: true };
}

// =============================================================================
// SECTION 6: State Mutation Functions (Task 3.1)
// Requirements: 1.3, 2.5, 8.1, 8.2, 8.3
// =============================================================================

/**
 * Validates inputs, creates a new transaction, persists state, and re-renders
 * the full UI (Requirements 1.3, 5.1).
 *
 * On validation failure the error message is written to #form-error and the
 * function returns early without modifying state.
 * On success #form-error is cleared (the caller is responsible for resetting
 * the form fields — see init() in Section 8).
 *
 * @param {string}        name     - Raw item name from the form input.
 * @param {string|number} amount   - Raw amount value from the form input.
 * @param {string}        category - Selected category from the form dropdown.
 */
function addTransaction(name, amount, category) {
  const result = validateForm(name, amount, category);

  const formError = document.getElementById('form-error');

  if (!result.valid) {
    if (formError) {
      formError.textContent = result.message;
    }
    return false; // Validation failed — caller can check to skip form reset.
  }

  // Build the transaction object (Requirement 1.3).
  const tx = {
    id: generateId(),
    name: name.trim(),
    amount: Number(amount),
    category,
    createdAt: Date.now(),
  };

  transactions.push(tx);
  saveToStorage();

  // Clear any previous validation error on success.
  if (formError) {
    formError.textContent = '';
  }

  renderAll();
  return true; // Success — caller should reset the form.
}

/**
 * Removes the transaction with the given id from state, persists the update,
 * and re-renders the full UI (Requirement 2.5).
 *
 * @param {string} id - The unique id of the transaction to remove.
 */
function deleteTransaction(id) {
  transactions = transactions.filter((tx) => tx.id !== id);
  saveToStorage();
  renderAll();
}

/**
 * Updates the active sort mode and re-renders the transaction list only.
 * The underlying data order in localStorage is never changed (Requirement 8.4).
 *
 * @param {'none' | 'amount-asc' | 'amount-desc' | 'category'} mode
 *   The sort mode to apply.
 */
function setSortMode(mode) {
  sortMode = mode;
  renderTransactionList();
}

/**
 * Toggles the UI theme between 'light' and 'dark', applies the new theme to
 * <body> via the data-theme attribute, and persists the preference to
 * localStorage (Requirements 10.1, 10.2, 10.3).
 */
function toggleTheme() {
  // Toggle the theme state variable (Req. 10.2).
  theme = theme === 'light' ? 'dark' : 'light';

  // Apply the new theme to <body> immediately (Req. 10.1).
  document.body.setAttribute('data-theme', theme);

  // Persist to localStorage so the preference survives page reloads (Req. 10.3).
  try {
    localStorage.setItem('ebv_theme', theme);
  } catch (_err) {
    // Theme persistence failure is non-critical; ignore silently.
  }
}

// =============================================================================
// SECTION 7: Render Functions (Task 3.2)
// Requirements: 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 4.2, 4.3, 4.4, 9.2, 9.3
// =============================================================================

/**
 * Formats a numeric amount as an Indonesian Rupiah string.
 * e.g. 125000 → "Rp 125.000"
 *
 * @param {number} amount
 * @returns {string}
 */
function formatCurrency(amount) {
  return (
    'Rp ' +
    amount.toLocaleString('id-ID', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
  );
}

/**
 * Updates the #balance-display element with the current total balance.
 * This is the most prominent UI element (Requirements 3.1, 13.3).
 */
function renderBalance() {
  const el = document.getElementById('balance-display');
  if (!el) return;

  const total = computeBalance();
  el.textContent = 'Total: ' + formatCurrency(total);
}

/**
 * Rebuilds the #transaction-list <ul> from the current sorted transactions.
 * Each <li> contains name, amount, category spans and a delete button.
 * Transactions with amount > SPENDING_LIMIT receive the .tx-high-spend class
 * (Requirements 2.1, 2.2, 2.3, 2.4, 9.2, 9.3).
 *
 * Shows an empty-state message when there are no transactions.
 * The <ul> is left as a plain list so CSS can make it scrollable.
 */
function renderTransactionList() {
  const list = document.getElementById('transaction-list');
  if (!list) return;

  // Clear current content.
  list.innerHTML = '';

  const sorted = getSortedTransactions();

  if (sorted.length === 0) {
    // Empty state (Requirement 2.1 — list must reflect current state).
    const empty = document.createElement('li');
    empty.className = 'tx-empty';
    empty.textContent = 'No transactions yet.';
    list.appendChild(empty);
    return;
  }

  for (const tx of sorted) {
    const li = document.createElement('li');
    li.className = 'transaction-item';

    // Highlight high-spend transactions (Requirement 9.2).
    if (tx.amount > SPENDING_LIMIT) {
      li.classList.add('tx-high-spend');
    }

    // Name span
    const nameSpan = document.createElement('span');
    nameSpan.className = 'tx-name';
    nameSpan.textContent = tx.name;

    // Amount span
    const amountSpan = document.createElement('span');
    amountSpan.className = 'tx-amount';
    amountSpan.textContent = formatCurrency(tx.amount);

    // Category span
    const categorySpan = document.createElement('span');
    categorySpan.className = 'tx-category';
    categorySpan.textContent = tx.category;

    // Delete button — data-id links the click back to the transaction (Req 2.4).
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete-btn';
    deleteBtn.type = 'button';
    deleteBtn.dataset.id = tx.id;
    deleteBtn.textContent = 'Delete';
    deleteBtn.setAttribute('aria-label', 'Delete transaction: ' + tx.name);

    li.appendChild(nameSpan);
    li.appendChild(amountSpan);
    li.appendChild(categorySpan);
    li.appendChild(deleteBtn);

    list.appendChild(li);
  }
}

/**
 * Updates the Chart.js pie chart with the latest per-category totals.
 * Guards against chartInstance being null (not yet initialised in init()).
 * Requirements: 4.2, 4.3, 4.4
 */
function renderChart() {
  if (!chartInstance) return;

  const totals = computeCategoryTotals();

  // Dataset order must match the chart labels defined in init():
  // ['Food', 'Transport', 'Fun']
  chartInstance.data.datasets[0].data = [
    totals.Food,
    totals.Transport,
    totals.Fun,
  ];

  chartInstance.update();
}

/**
 * Convenience function that re-renders every UI component in the correct order.
 * Called after any state mutation (add, delete) and on initial load.
 * Requirements: 3.2, 3.3, 4.2, 4.3
 */
function renderAll() {
  renderBalance();
  renderTransactionList();
  renderChart();
}

// =============================================================================
// SECTION 8: Initialisation and Event Wiring (Task 3.3)
// Requirements: 1.3, 1.4, 1.5, 1.6, 2.5, 5.3, 8.3
// =============================================================================

/**
 * Application entry point.
 *
 * Responsibilities (in order):
 *  1. Load persisted transactions and theme from localStorage (Req. 5.3).
 *  2. Apply the persisted theme to <body> immediately — before the first
 *     render — to prevent a flash of the wrong theme (Req. 10.4).
 *  3. Create the Chart.js pie chart instance (guarded against missing Chart.js).
 *  4. Render the full initial UI.
 *  5. Attach all DOM event listeners.
 */
function init() {
  // ------------------------------------------------------------------
  // 1. Load state from localStorage (transactions + theme).
  // ------------------------------------------------------------------
  loadFromStorage();

  // ------------------------------------------------------------------
  // 2. Apply persisted theme to <body> before first render (Req. 10.4).
  //    This prevents a flash of the wrong theme on page load.
  // ------------------------------------------------------------------
  document.body.setAttribute('data-theme', theme);

  // ------------------------------------------------------------------
  // 3. Create the Chart.js pie chart instance.
  //    Guard against Chart.js CDN failing to load (design: error handling).
  // ------------------------------------------------------------------
  if (typeof Chart !== 'undefined') {
    const totals = computeCategoryTotals();
    chartInstance = new Chart(document.getElementById('pie-chart'), {
      type: 'pie',
      data: {
        labels: ['Food', 'Transport', 'Fun'],
        datasets: [
          {
            data: [totals.Food, totals.Transport, totals.Fun],
            backgroundColor: ['#e74c3c', '#3498db', '#2ecc71'],
            borderWidth: 1,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: {
            position: 'bottom',
          },
        },
      },
    });
  } else {
    // Chart.js unavailable (CDN failed) — rest of UI still works (Req. 4.5).
    chartInstance = null;
  }

  // ------------------------------------------------------------------
  // 4. Render the full initial UI (balance, list, chart).
  // ------------------------------------------------------------------
  renderAll();

  // ------------------------------------------------------------------
  // 5. Attach event listeners.
  // ------------------------------------------------------------------

  // --- Form submit: validate, add, reset on success (Req. 1.3, 1.4, 1.5, 1.6) ---
  const form = document.getElementById('transaction-form');
  if (form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();

      const name = document.getElementById('item-name').value;
      const amount = document.getElementById('amount').value;
      const category = document.getElementById('category').value;

      const success = addTransaction(name, amount, category);

      // Reset form fields only when the transaction was successfully added
      // (Requirement 1.6). On validation failure, preserve the user's input
      // so they can correct it without re-typing everything.
      if (success) {
        form.reset();
      }
    });
  }

  // --- Delete clicks: event delegation on #transaction-list (Req. 2.5) ---
  // Using delegation so that dynamically rendered <li> elements do not each
  // need their own listener — a single listener on the parent suffices.
  const list = document.getElementById('transaction-list');
  if (list) {
    list.addEventListener('click', function (event) {
      const btn = event.target.closest('.delete-btn');
      if (btn) {
        deleteTransaction(btn.dataset.id);
      }
    });
  }

  // --- Sort controls: event delegation on #sort-controls (Req. 8.1, 8.2, 8.3) ---
  const sortControls = document.getElementById('sort-controls');
  if (sortControls) {
    sortControls.addEventListener('click', function (event) {
      const btn = event.target.closest('[data-sort]');
      if (btn) {
        setSortMode(btn.dataset.sort);
      }
    });
  }

  // --- Theme toggle: switch between light and dark (Req. 10.1) ---
  const themeToggle = document.getElementById('theme-toggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', toggleTheme);
  }
}

// =============================================================================
// Bootstrap
// =============================================================================
// js/script.js is loaded with `defer`, so the DOM is fully parsed by the time
// this script executes. Using DOMContentLoaded as an extra safety net ensures
// correctness in edge cases (e.g., dynamically injected scripts, testing
// environments that don't use defer).
document.addEventListener('DOMContentLoaded', init);
