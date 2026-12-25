# Team Tasks

Who is doing what: tasks, daily reports, reminders and month-end reviews, in one Glow Hub module
(`/m/tasks`). Server: `server/modules/tasks`. Screens: `client/src/modules/tasks`. Database:
`MONGODB_URI_TASKS` (its own; without it the module says it is not set up).

## Who can do what

Give people the module under **Admin > Modules**. The level decides their role here:

| Level | Role | Can |
|---|---|---|
| View | Team member | See and update tasks given to them, make tasks for themselves, send their reports, mark their own leave, add a note on their month. |
| Edit | Lead | Everything above, plus give tasks to anyone, see every task and report, reply to reports, see **Team today**, remind people. |
| Manage | HR or boss | Everything above, plus set report schedules, report rules, holidays and anyone's leave, write month-end reviews. The owner has this level. |

## Screens

- **My day**: today's reports (with a countdown to each deadline) and my open tasks: overdue, due today, under way, coming up. One button moves a task to its next step. Days up to 3 back can still get late reports.
- **Tasks**: a board (drag a card to change its status) or a list grouped by status, person or due date. Mine, I gave, or the whole team.
- **Task page**: details, links (files are shared as links), checklist, and the activity thread with comments.
- **Team today** (leads): for each person, which reports are sent, late, missed or due; what they are working on; what is blocked. **Remind** sends them a nudge in the bell.
- **Reports**: sent reports by day with replies. A lead's reply marks the report as seen and reaches the person in the bell.
- **Month end**: per person, tasks finished and on time, deadlines missed, reports sent on time, missed reports, leave and hours. HR or the boss writes a rating and review; each person adds their own note. **Download CSV** exports the month.
- **Schedules & leave** (leads view, HR and boss change): 2 reports (day start, end of day), 4 reports (day start, before lunch, mid day, end of day) or a custom list, each with a deadline and working days; the reminder and grace minutes; holidays and leave.

## Reports and reminders

- Each report slot has a deadline. A report can be sent any time that day. After the deadline plus the grace minutes (15 by default) it counts as late; never sent, it counts as missed.
- The bell reminds the person before a deadline (15 minutes by default) and again once it is missed. Leads get one notice per missed report slot, naming who missed it.
- Leave excuses every report that day; a half day keeps only the reports due before 2 pm; a holiday excuses everyone.
- Reports count from the day a person's schedule was set, so nobody is marked as missing days before it.
- A schedule change applies from the day it is made. Earlier days keep the reports they had, so moving someone from 2 to 4 reports doesn't mark old days as missed. On the day of the change, a new report whose deadline had already passed is not owed.
- A reminder disappears from My day and the bell once the report it asked for is sent.
- A report can move tasks too: the composer lists the person's open tasks to set them in progress, in review or done.
- The first report of the day starts with yesterday's "plan for tomorrow".

## Tasks

- Status: to do, in progress, blocked (needs a reason), in review, done, cancelled. Priorities: urgent, high, normal, low.
- Repeating tasks (every workday, week or month): when one is done the next copy appears with the next due date. Daily copies skip Sundays.
- Two people editing the same task: the second save is refused with "someone else changed this task" instead of overwriting.
- Deleting is for whoever made the task (or HR and the boss); cancelling keeps the history.
