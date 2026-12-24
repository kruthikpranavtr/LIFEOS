# LifeOS

Tasks, habits, study, money, goals and a journal in one place. Made for a student's day. It runs in the browser, opens like an app on a phone, and works without internet.

**Live: https://kruthikpranavtr.github.io/LIFEOS/** (choose "Show sample data" to look around)

![The Today page: the day as a ruler, tasks, habits, next exam and money](docs/today.png)

## What it does

| Page | |
|---|---|
| Today | The day as a ruler with the time now, late and planned tasks, habits, the next exam, money left |
| Tasks | Dates, times, importance, subjects, and tasks that repeat |
| Study | Focus timer, exam countdown, and how many classes you can miss and stay at 75% |
| Money | Spending by category, monthly budget, and what is left for each day |
| Habits | Streaks, chosen days of the week, last 12 weeks |
| Goals | Small steps with progress |
| Journal | Notes with a mood, and search |
| Review | This week next to the week before |

## Type it the way you say it

One box adds everything. It understands English, Tanglish and Tamil, and shows what it understood before you save.

| You type | You get |
|---|---|
| `naalaiku 5 maniku DBMS assignment` | Task, tomorrow, 5 pm |
| `நாளைக்கு 5 மணிக்கு DBMS assignment` | Task, tomorrow, 5 pm |
| `every monday 9 am standup` | Task that repeats every week |
| `tea 20 rs` | Expense, ₹20, Food |
| `habit: read 20 pages` | New habit |

It works with fixed rules, not an AI model, so it needs no key and no internet. Press `n` on a keyboard to add from any page.

## Your data

Everything stays in your browser. There is no account and no server, so other devices do not see it, and clearing the browser deletes it. Use Settings to save a backup and open it on another device.

LifeOS cannot remind you while it is closed. It can send tasks and exams to the phone's calendar, which can.

## Run it

```bash
npm start          # http://localhost:8080
npm test           # rules: dates, repeats, streaks, attendance, money, typing
python3 tests/browser.py   # clicks through the app (needs playwright and Chrome)
```

Plain HTML, CSS and JavaScript with no build step. `js/core.js` holds the rules, `js/quickadd.js` reads the typed line, `js/store.js` saves and repairs data, and `js/pages.js` draws the pages.

Font: Schibsted Grotesk, SIL Open Font License (`fonts/LICENSE`).
