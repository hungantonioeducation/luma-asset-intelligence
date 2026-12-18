# Luma feature and UI review

**Review date:** 18 December 2026
**Scope:** the web/PWA app in the repository, not the paused native iOS companion project.
**Approach:** source-code inspection of `index.html`, `app.js`, CSS and the local-storage data model, plus a feature-level comparison with established budgeting products. This is a product/UX comparison, not a usability study or visual pixel audit of live competitor apps.

## Product summary

Luma is unusual in combining **ownership intelligence** with a **manual personal spending plan**. The central differentiator is not a general-purpose account ledger: it calculates net ownership cost per day or use, estimates resale recovery, ranks high- and low-value assets, and gives a pre-purchase cost-per-use simulator. The budget area complements that with manual spending capture, category limits, recurring commitments, and savings goals.

That distinction is valuable. Luma should not copy the breadth of a bank-connected finance suite at the cost of its focused premise. Its strongest opportunity is to make the existing data more legible, reduce the cognitive load of navigation, and help a person act on their records.

## Current features found in the repository

### Assets and ownership
- Browser-local data persistence, sample inventory, JSON backup/restore, currency selection, installable PWA support.
- Asset entry supports name, category, price, purchase date, status, daily or per-use tracking, use count, target cost, estimated resale, icon/photo, and notes.
- Inventory supports search, category/status filters, several sort orders, grid/list presentation, item editing/removal, and a mobile add action.
- Overview KPIs surface estimated resale net worth, daily holding cost/monthly burn, best-value workhorse, and high-cost/low-value “dust collector”.
- Insights rank best/worst cost items and show category cost concentration.
- Retired and sold states are modeled; resale records update realized totals and holding cost.

### Purchase planning and taste
- “Should I buy it?” simulator models price, lifespan, use frequency, resale recovery, cost per day/use, a grade/recommendation and a local wishlist.
- Personalization includes display name, accent, light/dark mood, card shape, density, and adjustable Liquid Glass strength.

### Budgeting and capture
- Manual expense entry and a quick purchase/receipt capture flow; receipt images stay on device.
- Monthly selector, current-month spend, total budget remaining, recurring monthly estimate, expense count, category limits/progress, category spend breakdown, recent expenses and CSV export.
- Recurring bill records with frequency/next due and manual “Paid” action.
- Savings goals with target/saved progress and manual contributions.
- Explicit import/export; the PWA has a merge-only importer for the native widget sync payload.

### Platform and navigation
- Responsive, installable static PWA with local storage and service-worker update handling.
- Primary tabs: Assets, Budget, Insights; additional tools are in a “More” sheet: purchase simulator, resale, approach, preferences/data.
- Browser and native iOS widget data are separate. There is no bank connection, account aggregation, multi-device cloud sync, or household sharing.

## Comparison with established products

| Area | Luma today | Established-app pattern | Product implication |
|---|---|---|---|
| Budgeting | Manual entries and category caps, with a total remaining number | YNAB centers a spending plan, category assignments, targets and reports; Monarch supports both category and flexible budgets | Keep Luma’s manual/private approach, but make the plan’s status and category-level action clearer. Avoid implying the app knows total cash or income when it does not. |
| Transactions | Add and delete expenses; inspect a month; export CSV | Mature transaction workflows emphasize search/filter, editing, categorization, review and drill-down | The current expense ledger is read-mostly: add edit and month/category/search filters in a later pass. This is the clearest functional gap in the existing budget module. |
| Reports | Asset rankings/category concentration and a single-month expense breakdown | YNAB highlights spending trends/net worth/income-expense reports; Monarch includes cash flow and configurable reports | A compact historical spend trend is a good low-risk improvement using already stored expenses. Rich reports require more data and should follow. |
| Planning | One-off asset cost simulator, wishlist, savings goals and recurring items | Competitors connect goals/targets to budget behavior and forward planning | Luma has good ingredients but they are separate manual tools; future improvements can connect asset purchase decisions and monthly cash plan without pretending to forecast account balances. |
| Connectivity | Private local browser storage; JSON handoff | Competitors commonly offer bank imports and cross-device synchronization | This is a deliberate privacy/offline tradeoff, not an implementation defect. Explain the limitation plainly and improve portable backup before considering a backend. |
| Dashboard/navigation | Four persistent desktop KPIs; three primary tabs plus a More sheet on smaller screens | Competitors use customizable dashboards, prioritized widgets and dedicated transactions/reports areas | Luma’s high-level asset stats are distinctive but compete for attention with a separate budget module. Keep the existing mobile navigation work; consider user-pinnable summary cards and simpler labels later. |
| Interaction tone | “CEO verdict”, S–D grades, “dust collector”, “assets that earn their place” | Budget apps generally favor neutral, supportive language around money | The voice is memorable but can sound judgemental or overconfident. Use neutral, explainable insight copy, especially where calculations depend on user estimates. |
| Data confidence | Calculated values rely on user-entered cost, lifespan, use count and resale estimates | Leading apps emphasize verified transactions, account provenance and time-series context | Label estimates and sources clearly; avoid treating simulator estimates as financial advice or verified values. |

### Source references for comparison

- YNAB feature overview describes goal tracking, spending/net-worth reporting, photo uploads and a dedicated category-based plan: [YNAB Features](https://www.ynab.com/features).
- Monarch’s help documentation describes a customizable dashboard, accounts, transactions, reports/cash flow, budgets, recurring items and goals, plus both Flex and category budgeting: [Getting Started with Monarch](https://help.monarch.com/hc/en-us/articles/360048393272-Getting-Started-with-Monarch), [Customizing Your Dashboard](https://help.monarch.com/hc/en-us/articles/360058127551-Customizing-Your-Dashboard).
- Copilot’s help center describes transaction review, categories and rollovers, recurring items and savings goals: [Copilot Quick Start](https://help.copilot.money/en/articles/11157550-quick-start-guide).

Feature sets change over time; links are for broad pattern comparison, not endorsements or a claim of feature parity.

## UX issues and opportunities

### Highest priority
1. **No recent-history context in Budget.** A selected month shows a useful snapshot but cannot answer “is this more or less than usual?” Implemented in this pass: a six-month bar history with month selection and a comparison to the preceding month where possible.
2. **Expense workflow is now editable and filterable.** Search, category filtering, and editing have been added in this pass. A follow-up could add date/amount filters and bulk actions if the ledger grows.
3. **Category limit status is clearer.** Budget rows now surface exact remaining/over amounts, uncapped numeric percentages and accessible progress values. A future budget model could distinguish category availability from overall cash available; Luma has no account balance data.
4. **Estimated and actual values should stay distinct.** Existing forms label resale as estimated, while resale records report realized values. Continue to preserve this distinction in future summaries and charts.

### Medium priority
- Add filters/search for the expense list, and edit action; keep month navigation usable on mobile.
- Offer previous/next month controls near the month picker and compare equivalent elapsed days for the current partial month to avoid misleading comparisons.
- Consider quick-entry defaults (last-used category/date) and keyboard/focus management for sheets and modal forms.
- Explain “local-only” persistence and backup risk at the point users first add data; exports currently remain the user’s responsibility.
- Review semantic accessibility: focus visibility, contrast in both themes, meaningful status announcements, modal focus trap/restore, touch target sizing, and reduced motion.
- Add test coverage for backup import/export and budget computations; UI changes alone cannot verify financial correctness.

### Lower priority / deliberately not copied
- Bank aggregation, auto-categorization, AI finance assistant, shared household accounts, live balance/net-worth charts, investment portfolio tracking and debt planning are outside the current static, local-first product boundary. Adding them would require backend/security, privacy, support, and operational decisions—not just UI work.

## Implemented improvements

The Budget screen now has a **Monthly spending trend** directly below the month summary:

- Six-month view computed from existing expense records, with no new data collection or backend.
- Values and accessible chart summary are labeled; each month is a button that changes the selected month and refreshes the rest of the budget view.
- Compares the selected month with the prior month only when that prior month appears in the six-month window. Zero-spend cases are handled separately.
- Visual treatment follows Luma’s existing card/accent theme and supports compact mobile layout and reduced-motion preferences.

Additional Budget workflow improvements:
- Added search over expense name, note, and category plus a category filter, scoped to the selected month.
- Added an **Edit** action to expenses. The edit sheet preserves an existing receipt unless the user removes it, retains notes, and moves the current month selection when the saved purchase date changes.
- Category budget rows now explicitly show remaining or over-limit currency, show uncapped numeric percentages, and expose progress semantics to assistive technology while capping only the visual bar at 100%.

## Validation and limitations

This is a source-level review and a scoped implementation, not a claim that every design issue is fixed. The spending chart uses recorded expenses only; it does not include bank transactions, income, transfers, or unlogged purchases. It compares full totals and does **not** normalize for elapsed days, so comparisons involving the current partial month are directional only. The repository’s iOS Swift project remains separate and is not built/tested as part of this web review.
