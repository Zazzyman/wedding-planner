# Wedding planner

A phone-first wedding planner that works offline. It has no account, no server of its own and no tracking. Everything entered stays in the browser on that one device.

It covers a countdown, budget, payments, vendors, guests, checklist, seating and a day-of timeline. It also has a honeymoon planner with its own budget, a gift registry, vendor tips, a mood board, music lists, the bridal party, vows, weather for the wedding week, and a tracker for costs split with friends.

For the money, there is a spending limit, a month-by-month view of what is paid and due, a record of every change, side-by-side vendor quotes, photos of receipts and contracts, and a budget report to print. For everything else, there is a calendar with appointments, lists with starting points, a whole guest list pasted at once, sheets for the caterer and for seating, and one search across the planner.

## Things to know

- **It does not sync.** Two phones means two separate plans. A backup file can copy a plan to another phone, but it replaces what is there.
- **Phones can erase saved website data.** Use Settings, then Back up now, and keep the file somewhere else.
- **On iPhone, add it to the Home Screen before entering anything.** The Home Screen app and Safari keep separate data.
- **It ships with no prices, names or vendors.** The checklist is a suggested plan and can be edited. The tips page lists typical US amounts as estimates, with their source, and never fills them in.
- **The license, name-change and sales tax notes are for New Jersey only.** They are on one page, `js/views-nj.js`, with a link and a date for every source, last read on 2026-12-23. The fees there are the state's own and never enter the budget. The starting checklist follows the same rules. Laws change, so read the sources again before relying on them.
- **Weather is the only page that goes online**, and only when a button there is tapped. It sends a town and dates to [Open-Meteo](https://open-meteo.com/), which is free for non-commercial use, so do not add ads or charge for this app. All of that code is in `js/weather.js`.
- **Covers are not locks.** The dress and vows pages can be hidden behind a button, but anyone using the phone can open them.
- **Backups contain everything**, including vows, the money history and every photo.
- **It cannot send reminders.** The calendar page saves a calendar file for the phone's own calendar instead. That file is a copy and does not update by itself.
- **There is a page for a gift note** at `#/gift`, not listed in the menus. It puts a short message inside a link, after the `#`, which browsers do not send to the website. Anyone who has the link can read it.

## The look

- Each page leads with what matters most. The rest is folded under Details, More details or a section title, and opens with a tap.
- There are six color themes in Settings. Two are dark.
- A short opening plays when the planner is opened, and the countdown fills the screen when the date is set and as the day gets close. Tap anywhere to skip. Settings, then Opening, turns them off, and they never play on a phone set to Reduce Motion.
- The drawings and scenes are in `js/scenes.js` and `css/scenes.css`. They never read or change anything in the plan, and the planner is already drawn underneath them.
- Whether the opening is on is remembered on the device and is not part of a backup.

## How the budget works

- Amounts are whole cents, never floating-point numbers.
- Expected cost is the actual bill, or else the quote, or else the plan.
- Paid + still owed = expected cost, for every item, category and total.
- The spending limit is compared with the total budget. It never changes any other figure.
- Every month, plus payments with no date, plus costs not scheduled yet = expected cost.
- A quote on a vendor stays out of the budget until that vendor is chosen.
- Contingency is part of the total budget and is never counted as a cost.
- The honeymoon budget and shared costs are separate and never change the wedding totals. Vendor tips join the budget only if asked to, as one item.
- `js/calc.js` holds all of the arithmetic. The Budget page cross-checks its own totals.

## Run it on a computer

    python -m http.server 8000

Then open http://localhost:8000. Open `/tests/` on the same address to run the math tests.

## Changing it

There is no build step. After changing any app file, raise `VERSION` in `sw.js`, or phones will keep showing the old copy.

Never commit a backup or CSV file. They contain guest names and addresses. `.gitignore` blocks the usual file names.
