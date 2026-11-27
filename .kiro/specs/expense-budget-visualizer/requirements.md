# Requirements Document

## Introduction

The Expense & Budget Visualizer is a client-side web application that allows users to track personal spending by adding, viewing, and deleting transactions. Each transaction is associated with a name, amount, and category. The application displays a running total balance and a pie chart showing spending distribution by category. All data is persisted in the browser using the Local Storage API, requiring no backend server. The application is built with plain HTML, CSS, and Vanilla JavaScript, making it suitable for static hosting on GitHub Pages.

---

## Glossary

- **Application**: The Expense & Budget Visualizer web application.
- **Transaction**: A single expense entry composed of an Item Name, Amount, and Category.
- **Item_Name**: The text label describing what was purchased or spent on.
- **Amount**: A positive numeric value representing the cost of a transaction in the user's default currency unit.
- **Category**: The classification of a transaction. Valid values are: `Food`, `Transport`, `Fun`.
- **Transaction_List**: The scrollable UI section that displays all recorded transactions.
- **Total_Balance**: The cumulative sum of all transaction amounts currently stored.
- **Pie_Chart**: A visual chart rendered using Chart.js (or equivalent) showing spending proportion per category.
- **Local_Storage**: The browser's built-in Web Storage API used to persist transaction data between sessions.
- **Input_Form**: The UI form through which the user submits new transactions.
- **Delete_Action**: A per-transaction control that removes the transaction from the application state and storage.
- **Sort_Control**: A UI control that reorders the Transaction_List by Amount or Category.
- **Spending_Limit**: A user-defined or application-defined threshold above which a transaction Amount is visually highlighted.
- **Theme_Toggle**: A UI control that switches the application between dark mode and light mode.

---

## Requirements

### Requirement 1: Input Form

**User Story:** As a user, I want to fill in a form with an item name, amount, and category so that I can record a new expense transaction.

#### Acceptance Criteria

1. THE Input_Form SHALL contain an Item_Name text field, an Amount numeric field, and a Category dropdown field.
2. THE Input_Form SHALL provide exactly three options in the Category dropdown: `Food`, `Transport`, and `Fun`.
3. WHEN the user submits the Input_Form with all fields filled, THE Application SHALL add the transaction to the Transaction_List and persist it to Local_Storage.
4. WHEN the user attempts to submit the Input_Form with one or more empty fields, THE Input_Form SHALL display a validation error message indicating which fields are required and SHALL NOT add the transaction.
5. WHEN the user enters a non-positive or non-numeric value in the Amount field, THE Input_Form SHALL display a validation error and SHALL NOT add the transaction.
6. WHEN a transaction is successfully submitted, THE Input_Form SHALL reset all fields to their default empty state.

---

### Requirement 2: Transaction List

**User Story:** As a user, I want to see all my recorded transactions in a list so that I can review my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL display every transaction currently stored in Local_Storage.
2. THE Transaction_List SHALL be scrollable when the number of transactions exceeds the visible viewport area.
3. WHEN a transaction is displayed, THE Transaction_List SHALL show the Item_Name, Amount, and Category for that transaction.
4. THE Transaction_List SHALL render a Delete_Action control for each transaction.
5. WHEN the user activates a Delete_Action, THE Application SHALL remove the corresponding transaction from Local_Storage and immediately re-render the Transaction_List.

---

### Requirement 3: Total Balance

**User Story:** As a user, I want to see my total spending balance at the top of the page so that I know how much I have spent in total.

#### Acceptance Criteria

1. THE Application SHALL display the Total_Balance at the top of the page at all times.
2. WHEN a transaction is added, THE Application SHALL recalculate and update the Total_Balance immediately without requiring a page reload.
3. WHEN a transaction is deleted, THE Application SHALL recalculate and update the Total_Balance immediately without requiring a page reload.
4. THE Total_Balance SHALL equal the arithmetic sum of all Amount values of all transactions currently in Local_Storage.

---

### Requirement 4: Visual Pie Chart

**User Story:** As a user, I want to see a pie chart of my spending by category so that I can understand how my money is distributed.

#### Acceptance Criteria

1. THE Application SHALL render a Pie_Chart that visually represents the spending distribution across the three categories: `Food`, `Transport`, and `Fun`.
2. WHEN a transaction is added, THE Application SHALL update the Pie_Chart immediately to reflect the new category totals.
3. WHEN a transaction is deleted, THE Application SHALL update the Pie_Chart immediately to reflect the revised category totals.
4. WHERE no transactions exist for a category, THE Pie_Chart SHALL omit or show a zero-value segment for that category.
5. THE Application SHALL use Chart.js or an equivalent lightweight chart library to render the Pie_Chart.

---

### Requirement 5: Data Persistence

**User Story:** As a user, I want my transactions to be saved between browser sessions so that I do not lose my data when I close and reopen the tab.

#### Acceptance Criteria

1. WHEN a transaction is added, THE Application SHALL write the updated transaction dataset to Local_Storage.
2. WHEN a transaction is deleted, THE Application SHALL write the updated transaction dataset to Local_Storage.
3. WHEN the Application loads, THE Application SHALL read all transactions from Local_Storage and render them in the Transaction_List, Total_Balance, and Pie_Chart.
4. IF Local_Storage is unavailable or returns a parse error, THEN THE Application SHALL display a warning message to the user and initialize with an empty transaction dataset.

---

### Requirement 6: Responsive Layout

**User Story:** As a user, I want the application to be usable on mobile devices and desktops so that I can track expenses from any device.

#### Acceptance Criteria

1. THE Application SHALL render a usable layout on viewport widths from 320px to 1920px without horizontal overflow.
2. THE Application SHALL use Flexbox for primary layout composition.
3. WHEN the viewport width is below 600px, THE Application SHALL stack layout sections vertically so that content remains readable without zooming.
4. THE Application SHALL use semantic HTML elements (`<header>`, `<main>`, `<section>`, `<form>`, `<ul>`, `<li>`, etc.) to structure the page.

---

### Requirement 7: Folder and File Structure

**User Story:** As a developer, I want the project to follow a defined folder structure so that the codebase is easy to navigate and deploy.

#### Acceptance Criteria

1. THE Application SHALL contain exactly one HTML file named `index.html` located in the project root.
2. THE Application SHALL contain exactly one CSS file at `css/style.css`.
3. THE Application SHALL contain exactly one JavaScript file at `js/script.js`.
4. THE Application SHALL place any static assets (images, icons) under the `assets/` directory.
5. THE Application SHALL function correctly when served as a static site (e.g., GitHub Pages) with no server-side processing.

---

### Requirement 8: Sort Transactions (Optional Challenge 1)

**User Story:** As a user, I want to sort the transaction list by amount or category so that I can view my transactions in a meaningful order.

#### Acceptance Criteria

1. THE Application SHALL provide a Sort_Control that allows the user to sort the Transaction_List by Amount in ascending or descending order.
2. THE Application SHALL provide a Sort_Control that allows the user to sort the Transaction_List by Category in alphabetical order.
3. WHEN the user selects a sort option, THE Application SHALL re-render the Transaction_List in the chosen order immediately.
4. WHEN transactions are sorted, THE Application SHALL NOT modify the underlying data order stored in Local_Storage.

---

### Requirement 9: Spending Limit Highlight (Optional Challenge 2)

**User Story:** As a user, I want transactions that exceed a spending limit to be visually highlighted so that I can quickly identify overspending.

#### Acceptance Criteria

1. THE Application SHALL define a Spending_Limit value above which individual transaction Amounts are considered high.
2. WHEN a transaction's Amount exceeds the Spending_Limit, THE Transaction_List SHALL apply a distinct visual highlight (e.g., different background color or border) to that transaction entry.
3. WHEN a transaction's Amount is at or below the Spending_Limit, THE Transaction_List SHALL render that transaction without the highlight style.

---

### Requirement 10: Dark/Light Mode Toggle (Optional Challenge 3)

**User Story:** As a user, I want to toggle between dark and light display modes so that I can use the application comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE Application SHALL display a Theme_Toggle control accessible from the main page.
2. WHEN the user activates the Theme_Toggle, THE Application SHALL switch the color scheme between dark mode and light mode.
3. WHEN the user activates the Theme_Toggle, THE Application SHALL persist the chosen theme preference to Local_Storage.
4. WHEN the Application loads, THE Application SHALL read the stored theme preference from Local_Storage and apply it before first render to prevent a flash of the wrong theme.

---

## Non-Functional Requirements

### Requirement 11: Performance

**User Story:** As a user, I want the application to respond immediately to my interactions so that there is no noticeable lag.

#### Acceptance Criteria

1. WHEN the user submits a transaction, THE Application SHALL update the Transaction_List, Total_Balance, and Pie_Chart within 100ms on a modern browser.
2. WHEN the user deletes a transaction, THE Application SHALL update all affected UI components within 100ms on a modern browser.
3. THE Application SHALL load and display the initial state from Local_Storage within 500ms on a modern browser with no network throttling.

---

### Requirement 12: Browser Compatibility

**User Story:** As a user, I want the application to work in modern browsers so that I can use it without special configuration.

#### Acceptance Criteria

1. THE Application SHALL function correctly in the latest stable versions of Google Chrome, Mozilla Firefox, Microsoft Edge, and Safari.
2. THE Application SHALL use only standard Web APIs available in modern browsers without requiring polyfills for the target browsers above.

---

### Requirement 13: Usability and Visual Design

**User Story:** As a user, I want a clean, readable interface with clear visual hierarchy so that the application is easy to understand at a glance.

#### Acceptance Criteria

1. THE Application SHALL use a minimal interface with clear separation between the Input_Form, Transaction_List, Total_Balance, and Pie_Chart sections.
2. THE Application SHALL use readable typography with sufficient font size and contrast ratio to meet WCAG AA contrast requirements.
3. THE Application SHALL present a clear visual hierarchy where the Total_Balance is the most prominent element.
4. THE Application SHALL provide visible focus indicators on all interactive elements for keyboard navigation.
