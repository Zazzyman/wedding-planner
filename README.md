# Wedding planner

A phone-first wedding planner that works offline. It has no account, no server and no tracking. Everything entered stays in the browser on that one device.

It covers a countdown, budget, payments, vendors, guests, checklist, seating and a day-of timeline.

## Things to know

- **It does not sync.** Two phones means two separate plans. A backup file can copy a plan to another phone, but it replaces what is there.
- **Phones can erase saved website data.** Use Settings, then Back up now, and keep the file somewhere else.
- **On iPhone, add it to the Home Screen before entering anything.** The Home Screen app and Safari keep separate data.
- **It ships with no prices, names or vendors.** The checklist is a suggested plan and can be edited.

## How the budget works

- Amounts are whole cents, never floating-point numbers.
- Expected cost is the actual bill, or else the quote, or else the plan.
- Paid + still owed = expected cost, for every item, category and total.
- Contingency is part of the total budget and is never counted as a cost.
- `js/calc.js` holds all of the arithmetic. The Budget page cross-checks its own totals.

## Run it on a computer

    python -m http.server 8000

Then open http://localhost:8000. Open `/tests/` on the same address to run the math tests.

## Changing it

There is no build step. After changing any app file, raise `VERSION` in `sw.js`, or phones will keep showing the old copy.

Never commit a backup or CSV file. They contain guest names and addresses. `.gitignore` blocks the usual file names.
