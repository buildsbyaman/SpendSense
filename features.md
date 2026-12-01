# SpendSense Feature and Routing Reference

This document describes the functional capabilities of SpendSense and how they are routed, stored, and connected. It intentionally excludes visual design, styling, layout, animations, and other UI/UX details.

## 1. Application Foundation

### Local-first operation

- SpendSense is a local-first personal finance tracker.
- Core financial data is stored in an on-device database.
- Normal finance tracking does not require an account, cloud service, or network connection.
- The persistence layer uses schema migrations to preserve and upgrade existing local data.
- Application state is hydrated from local storage when the app starts. Feature actions update the active state and persist the corresponding changes to the on-device database.
- The persisted domain includes:
  - User profile and onboarding state.
  - Wallets and their order.
  - Transactions and transfers.
  - Custom categories, hidden default categories, and category order.
  - Budgets and their active dates.
  - Subscriptions and their billing state.

### Startup flow

1. Application startup initializes the database, runs migrations, loads saved preferences, and hydrates all application data.
2. During hydration, due subscription charges are processed before the resulting state is exposed to the rest of the app.
3. If the saved onboarding flag is false, startup routes to Onboarding.
4. If onboarding is complete, startup routes to the main application with Home as the initial destination.
5. If App Lock is enabled, authentication gates access after startup and whenever the app returns from the background.

## 2. Navigation and Feature Connections

SpendSense uses two connected navigation levels:

- Primary destinations for Home, History, Wallets, and Profile.
- Secondary destinations for related feature areas and create/edit workflows.

### Primary destinations

| Destination | Purpose | Connected destinations/features |
| --- | --- | --- |
| Onboarding | Creates the initial profile or restores an existing backup. | Completes into Home; backup restore feeds the import pipeline. |
| Home | Financial summary and recent activity. | Routes to History, Wallet creation, Transaction creation, Categories, Analytics, Budgets, and Subscriptions. |
| History | Full transaction history. | Opens Transaction Editor; accepts filters from Analytics and other referrers. |
| Wallets | Wallet management. | Opens Wallet Editor; wallets feed transactions, transfers, subscriptions, balances, analytics, import, and export. |
| Profile | Profile, privacy controls, preferences, and data-management entry points. | Routes to Currency, Import, and Export. |
| Analytics | Transaction analysis by period, type, trend, and category. | Drills into filtered History; can route to Wallet Editor or Transaction Editor when data is missing. |
| Budgets | Category spending limits and progress. | Opens Budget Editor; consumes expense transactions and category definitions. |
| Subscriptions | Recurring expense definitions and billing status. | Opens Subscription Editor; generated charges become transactions and update wallets. |
| Categories | Expense and income category management. | Opens Category Editor; changes propagate to transactions, budgets, and subscriptions. |
| Currency | Currency symbol/code configuration and optional amount conversion. | Entered from Profile and returns to Profile. |
| Import | Selective data import and restore. | Entered from Profile; refreshes application state after applying the import. |
| Export | Selective backup and report export. | Entered from Profile; reads all selected domain data. |

### Add/edit flows

| Destination | Create mode | Edit mode | Return behavior |
| --- | --- | --- | --- |
| Transaction Editor | Opens without an ID. | Receives a transaction ID. | Returns to the previous destination, or Home when no navigation history is available. |
| Wallet Editor | Opens without an ID. | Receives a wallet ID. | Returns to the previous destination, or Wallets when no navigation history is available. |
| Category Editor | Receives the selected expense or income type. | Also receives a category ID or built-in category name. | Returns to the previous destination, or Categories when no navigation history is available. |
| Budget Editor | Opens without an ID. | Receives a budget ID. | Returns to the previous destination, or Budgets when no navigation history is available. |
| Subscription Editor | Opens without an ID. | Receives a subscription ID. | Returns to the previous destination, or Subscriptions when no navigation history is available. |

### Cross-feature navigation context

- Home opens Categories, Analytics, Budgets, and Subscriptions with Home recorded as the return destination.
- Analytics opens History with a category, transaction type, start date, end date, and Analytics recorded as the return destination.
- History consumes those parameters as active filters and returns to the originating section when a referrer is present.
- System back navigation follows the referrer first, then the logical parent section, then Home.

## 3. Onboarding and Backup Restoration

### New-user onboarding

- Requires a non-empty profile name.
- Accepts an optional profile image from the device image library.
- Sanitizes the selected avatar before storing it.
- Persists the name, avatar, and `hasOnboarded=true` in the profile record.
- Routes into the main application after completion.

### Restore during onboarding

- Allows an existing user to restore a SpendSense backup without first creating a new empty profile.
- Accepts JSON, Excel/XLSX, and SpendSense PDF exports.
- Rejects files larger than 20 MB.
- Parses the selected backup using the same import engine as the main Import feature.
- Builds an all-data merge plan using the `skip existing` conflict policy.
- Preserves repeated file rows during this direct restore flow instead of deduplicating them.
- Restores supported records, profile data, category order, hidden categories, and wallet order.
- Uses export metadata as a fallback profile source for older or partial backups.
- Marks the restored profile as onboarded and refreshes the complete application state after import.

## 4. Home and Financial Summary

Home derives its information from wallets and transactions rather than maintaining separate summary records.

### Summary calculations

- Total balance is the sum of all current wallet balances.
- Current-month income is the sum of transactions whose type is `income` in the current calendar month.
- Current-month expenses are the sum of transactions whose type is `expense` in the current calendar month.
- Transfers do not count as income or expense in these totals.
- Recent activity contains up to the 20 newest transactions from the globally date-sorted transaction collection.

### Connected actions

- Recent transactions can be opened in Transaction Editor with the selected transaction ID.
- Deleting a transaction reverses its wallet balance effect before removing the record.
- “View all” routes to History.
- With no wallets, the first financial action routes to Wallet Editor in create mode.
- With a wallet but no activity, the first activity action routes to Transaction Editor in create mode.
- Feature shortcuts route to Categories, Analytics, Budgets, and Subscriptions while retaining Home as the referrer.

## 5. Wallet Management

Wallets are the account layer used by transactions, transfers, balances, and subscription billing.

### Wallet records

Each wallet stores:

- Unique ID.
- Name.
- Optional account/card number.
- Current balance, including its currency symbol.
- Wallet type: Bank, Card, Digital, or Cash.
- Default-wallet status.
- Optional payment due day from 1 to 31.
- Optional statement/bill day from 1 to 31.

### Wallet operations

- Create a wallet with an initial balance.
- Edit wallet details and the current balance.
- Choose one wallet as the default.
- Reorder wallets and persist that order.
- Delete a wallet, subject to dependency rules.

### Default and ordering rules

- The first wallet created becomes the default automatically.
- Transaction and subscription forms prefer the default wallet.
- A manually saved wallet order takes priority.
- Without a saved order, wallets are sorted by balance from highest to lowest.

### Wallet deletion dependency handling

- The final remaining wallet cannot be deleted.
- When another wallet is deleted, its outgoing and incoming transaction references are reassigned to the current default wallet, or the first remaining wallet when necessary.
- Subscriptions linked to the deleted wallet are reassigned to the replacement wallet.
- The deleted wallet's current balance is added to the replacement wallet.
- If the deleted wallet was the default, the replacement becomes the new default.
- The deleted ID is removed from the persisted wallet order.

### Connections

- Transactions debit or credit a selected wallet.
- Transfers connect a source wallet to a destination wallet.
- Subscriptions charge a selected wallet.
- History can filter by wallet.
- Analytics and Home derive totals from wallet-linked transactions.
- Import resolves wallet names to IDs before importing dependent records.
- Export includes wallet details, order, balances, and wallet-linked financial records.

## 6. Transactions and Transfers

### Supported transaction types

- `expense`: subtracts the amount from one wallet.
- `income`: adds the amount to one wallet.
- `transfer`: subtracts the amount from a source wallet and adds it to a different destination wallet.

### Transaction records

Each transaction stores:

- Unique ID.
- Title or note; when omitted, the selected category becomes the title.
- Amount.
- Type.
- Category.
- ISO date/time.
- Source wallet ID.
- Optional destination wallet ID for transfers.

### Creation and editing

- A transaction requires a non-zero finite amount and a source wallet.
- Transfers additionally require a destination wallet different from the source.
- Expense and income transactions use the currently active category collection.
- Transfers use the dedicated Transfer category and no expense/income category selection.
- Creating a transaction applies its balance delta immediately and persists both the transaction and affected wallet records.
- Editing reverses the old transaction's wallet effects, applies the new effects, and writes only the resulting net changes.
- Changing the transaction date reinserts it in newest-first chronological order.

### Deletion

- Deleting an income subtracts the former income from its wallet.
- Deleting an expense returns the former expense amount to its wallet.
- Deleting a transfer returns the amount to its source and removes it from its destination.
- The transaction is then removed from storage.

### Budget connection

- After an expense is created or edited, the app checks the applicable category budget for the transaction date.
- Spending is calculated for the transaction's calendar month and limited to the budget's active date range.
- An edit excludes the previous version of that same transaction from the calculation.
- The transaction remains saved when the limit is exceeded; the app reports an over-budget warning.

## 7. Transaction History

History is the full transaction query layer over the shared transaction collection.

### History capabilities

- Defaults to the current calendar month.
- Moves backward or forward by full calendar month.
- Accepts a custom inclusive date range.
- Filters by transaction type: all, expense, income, or transfer.
- Filters by category.
- Filters by source wallet.
- Searches transaction title, category, source wallet name, and amount.
- Combines all active filters in this order: type, category, wallet, date, and search.
- Groups results by the user's local calendar day.
- Supports edit and delete actions for each transaction.
- Clears all filters back to the current month and the `all` type.

### Analytics drill-down

When opened from a category in Analytics, History receives and applies:

- The selected category.
- The current analytics type (`expense` or `income`).
- The selected month or full-year date boundary.
- `referrer=analytics` for return navigation.

## 8. Categories

Categories are shared definitions used by transactions, budgets, subscriptions, History filters, Analytics groupings, import, and export.

### Category sources

- Built-in expense categories.
- Built-in income categories.
- User-created expense categories.
- User-created income categories.

### Category operations

- Create a category with a name, type, icon identifier, and color.
- Prevent duplicate names within the same category type.
- Edit custom categories.
- Edit a built-in category by converting the edited definition into a custom category and retiring the original built-in name.
- Delete custom categories.
- Hide/delete built-in categories without deleting the original application definition.
- Maintain independent saved orders for expense and income categories.

### Rename propagation

When a category name changes:

- Transactions using the old name are updated.
- Subscriptions using the old name are updated.
- Budgets using the old name are updated.
- Its saved order entry is updated so the category retains its position.
- If the source was a built-in category, the old built-in name is added to the hidden-category list.

### Delete propagation

When a custom or built-in category is removed:

- Existing transactions in that category are reassigned to `Others`.
- Existing budgets in that category are reassigned to `Others`.
- Built-in removal is persisted in the hidden-category collection.
- Custom category records are deleted from the custom-category collection.

## 9. Budgets

Budgets apply category limits to expense transactions.

### Budget records

Each budget stores:

- Unique ID.
- Expense category.
- Limit amount.
- Start date.
- Optional end date; no end date represents an ongoing budget.

### Budget operations and rules

- Create, edit, and delete budgets through Budget Editor.
- Only expense categories are eligible.
- Only one budget can exist for a category at a time.
- The end date cannot precede the start date.
- A budget can be ongoing or limited to a date range.

### Progress calculation

- The Budgets section selects a calendar month.
- Only budgets whose active range overlaps that month are included.
- Spent amount is the sum of matching expense transactions in the selected month and within the budget's own active dates.
- Progress is computed as `spent / budget amount`, capped at 100% for the stored progress percentage.
- Editing a budget uses the same calculation automatically because progress is derived from current transactions and budget data.

### Connections

- Category renames and deletions update budget category references.
- Transaction creation/edit invokes the budget warning calculation.
- Export can include budget limits, spent amount, remaining amount, usage percentage, and active dates.
- Import restores budget definitions while resolving conflicts by category.

## 10. Subscriptions and Recurring Billing

Subscriptions define recurring expenses that are converted into normal expense transactions when due.

### Subscription records

Each subscription stores:

- Unique ID.
- Name.
- Amount.
- Cycle: weekly, monthly, quarterly, or yearly.
- Expense category.
- Wallet ID.
- Next billing date.
- Active/paused state.
- Optional end date.

### Subscription operations

- Create, edit, pause/resume, and delete subscriptions through Subscription Editor.
- A subscription requires a name, non-zero finite amount, and wallet.
- An optional end date must not be before the next billing date.
- Current and expired collections are derived from the end date.
- Subscription lists are ordered by amount from highest to lowest.

### Automatic billing

- Billing runs during application data initialization and when a subscription is created or updated with a due billing date.
- Only active subscriptions with a wallet are processed.
- For each due cycle, SpendSense creates a normal expense transaction using the subscription's name, amount, category, due date, and wallet.
- Each generated charge reduces the linked wallet balance.
- The next billing date advances according to the subscription cycle.
- Month-based cycles preserve the intended day-of-month where possible and clamp to the final day of shorter months.
- Billing stops past the subscription's end date.
- Backdated charge creation is capped at 24 iterations per processing run; overdue dates can then be advanced further without creating unlimited records.
- Generated transactions immediately become available to Home, History, Budgets, Analytics, Import, and Export.

### Dependency handling

- Deleting a subscription does not delete historical transactions that were already generated.
- Deleting a wallet reassigns linked subscriptions to a replacement wallet.
- Renaming a category updates linked subscriptions.

## 11. Analytics

Analytics derives all metrics from the central transaction collection.

### Scope and filters

- Select a calendar month or an entire year.
- Filter analysis by expense, income, or all supported analytic types.
- Compare the selected period's income and expenses with the previous month or previous year.
- Count transactions after applying the active type filter.

### Calculations

- Income and expense totals exclude transfers.
- Category analysis groups transactions by category and returns amount, transaction count, and category identity.
- Monthly views can aggregate by day or by five week buckets.
- Yearly views can aggregate by week or by month.
- Yearly monthly series stops at the current month when the selected year is the current year.
- Percentage deltas are based on the corresponding previous period, with explicit handling for a zero previous value.

### Connections

- Analytics requires transactions; when no wallets exist it routes to Wallet Editor, and when wallets exist without transactions it routes to Transaction Editor.
- Selecting an analytics category routes to History with matching type, category, and period filters.
- Category colors and identities come from the same category system used by transaction entry.

## 12. Profile and Preferences

### Profile management

- Store and edit the user's name.
- Select and sanitize a profile image from the device image library.
- Persist profile changes in the on-device database.
- Include the profile in JSON backup/export when selected.

### Theme preference

- Supports saved light and dark preferences.
- Theme preference is stored in persistent device preferences and restored during startup.

### App Lock

- Can be enabled only when the device has an enrolled secure authentication method.
- Uses Face ID, fingerprint, or device PIN/pattern/password through the operating system authentication prompt.
- Requires authentication to enable or disable the lock.
- Locks when the app leaves the foreground.
- Automatically requests authentication on cold start and when returning to the foreground.
- Persists the lock preference in device preferences with secure device storage as an additional copy or fallback.

### Delete all data

- Available from Profile settings after confirmation.
- Clears wallets, transactions, profile, categories, category order, wallet order, budgets, and subscriptions from the on-device database.
- Resets the in-memory application data to initial values.
- Because the profile and onboarding flag are removed, the normal route guard sends the user back through onboarding.

### Development-only data tools

- Development builds can expose a generated demo dataset.
- Standard demo data replaces finance data while preserving the profile and current currency.
- A separate stress-data generator can create five wallets and 10,000 transactions for performance testing.
- These tools are development-only and are not part of the normal production feature path.

## 13. Currency Management

### Currency selection

- Choose a preset currency or define a custom currency name, code, and symbol.
- Save only the symbol/code change without altering numeric amounts.
- Optionally convert all stored financial amounts using a user-supplied positive exchange rate.
- Prevent conversion into the same currency code; changing only the symbol remains available for that case.

### Conversion scope

When conversion is requested, the rate is applied to:

- Wallet balances.
- Transaction amounts.
- Budget amounts.
- Subscription amounts.

### Conversion safeguards

- Invalid, non-positive, non-finite, underflowing, or excessively large results are not written.
- Converted monetary amounts are rounded to two decimal places.
- Unparseable wallet balances are left unchanged.
- After conversion, accounts, transactions, budgets, and subscriptions are reloaded from local persistence so every dependent feature uses the converted values.

## 14. Export and Backup

### Exportable data types

- Transactions.
- Subscriptions.
- Wallets and wallet order.
- Balances.
- Budgets.
- Categories, category order, and hidden built-in categories.
- Profile.
- All data.

### Export formats

- JSON: complete structured backup with SpendSense metadata; can include the profile avatar.
- XLSX: workbook with a metadata sheet and a separate sheet for each exported table.
- PDF: readable tables plus an embedded SpendSense payload that permits round-trip import.

### Date range behavior

- Exports can include all dates or a custom inclusive range.
- Date filtering applies to transactions and relevant subscription/budget reporting.
- Wallet balances remain current full balances even when a transaction range is selected.
- Balance exports with a date filter also report income, expense, net movement, transfers in, and transfers out for each wallet in that period.

### Export safety and fidelity

- JSON includes app, user, currency, and export-time metadata.
- XLSX text that could be interpreted as a spreadsheet formula is escaped.
- PDF embeds a capped, verified payload for later SpendSense import.
- Profile avatars are included only in JSON because JSON can preserve the full data URI safely.
- Exports above the 500,000-row import limit are blocked with a warning to avoid producing a backup that cannot be fully restored.
- The resulting file is passed to the device's save or share mechanism.

## 15. Import and Data Restore

### Supported sources

- SpendSense JSON exports.
- SpendSense Excel/XLSX exports.
- SpendSense PDF exports containing an embedded data payload.

### Selectable import domains

- Transactions.
- Subscriptions.
- Wallets.
- Budgets.
- Categories.
- Profile.
- All data.

Balances are used to help reconstruct wallet data but are not exposed as an independent import selection.

### Import strategies

- `Merge`: retain existing data and add or update file records.
- `Replace`: clear only the selected domain tables before inserting file records.
- `Skip Existing`: keep the existing matching record.
- `Overwrite`: update the matching existing record with imported values.

### Dependency-aware processing

- Wallets and wallet order are processed before wallet-dependent records.
- Transactions and subscriptions resolve wallet names to current/imported wallet IDs.
- Category order and hidden built-in categories are restored with category data.
- Replacing wallets also clears transactions and subscriptions because those records depend on wallet IDs.
- Wallet order is restored by mapping exported names back to stored wallet IDs and appending unlisted wallets.
- Replace and merge operations run as one atomic database transaction so a failure rolls back the complete import operation.
- The central application store is fully refreshed after a successful import.

### Conflict and currency behavior

- Matching logic is domain-aware rather than based only on imported IDs.
- The import plan counts inserted, updated, skipped, and dropped records before applying changes.
- A currency mismatch produces a warning.
- Imported values are not automatically exchange-rate converted.
- Importing the profile may switch the active currency metadata, while existing numeric values remain unchanged.

### Import safety limits

- Maximum source file size: 20 MB.
- Maximum sheets/tables: 100.
- Maximum rows per table: 100,000.
- Maximum total rows: 500,000.
- Maximum columns per table: 200.
- XLSX archives declaring more than 500 MB of decompressed data are rejected.
- Dangerous object keys and malformed primitive rows are ignored.
- Files that are not recognized as SpendSense exports are rejected.

## 16. Data Relationships

The principal feature connections are:

```text
Profile
  -> onboarding status
  -> currency symbol/code
  -> optional avatar in JSON backup

Wallets
  -> transactions (source wallet)
  -> transfers (source and destination wallets)
  -> subscriptions (billing wallet)
  -> Home total balance
  -> balance exports

Categories
  -> expense/income transaction classification
  -> budgets
  -> subscriptions
  -> History filters
  -> Analytics grouping

Transactions
  -> wallet balance changes
  -> Home monthly totals and recent activity
  -> History
  -> budget progress and warnings
  -> Analytics
  -> export reports

Subscriptions
  -> generated expense transactions
  -> wallet debits
  -> budget spending through generated transactions
  -> Home, History, and Analytics through generated transactions

Import
  -> on-device domain records
  -> full store refresh
  -> every feature that reads restored data

Export
  <- profile, wallets, transactions, categories, budgets, subscriptions, and ordering metadata
```

## 17. Persistence and Integrity Rules

- Transactions are stored newest-first by date and remain ordered after date edits.
- Wallet balances are stored as formatted currency strings but parsed numerically for calculations.
- Transaction amounts, budget limits, and subscription amounts are stored as numeric values.
- Transfers keep both source and destination wallet references.
- Wallet/category ordering is stored independently from the records it orders.
- Hidden built-in categories are stored separately so a built-in definition can be suppressed without modifying application constants.
- Database migrations add missing fields and indexes without deleting existing user data.
- Indexed lookup fields include transaction date, source/destination wallet, transaction category, budget category, and subscription wallet/category.
- Import application and startup subscription billing use atomic database transactions for multi-record consistency.
- All generated IDs are local and require no server coordination.
