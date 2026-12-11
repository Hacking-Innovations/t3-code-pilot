# TEST - Tool Checkout (Spice Run Test 1) — User Stories

Spice Run Test 1. Throwaway T1 business app to test the build flow. Demo data only. Gets its own Lovable project (not created in this step). Builder: HI Builder. Tier: T1. Spike skipped.

Intake start: 9:27 PM MT Nov 27, 2026.
Stories approved: 12:30 PM MT Nov 28, 2026 (HI Lead chat, widget t765s2679).
Open questions answered: 12:30 PM MT Nov 28, 2026 (HI Lead chat, message t765u), just before the stories yes.

## Roles

- **Crew member** — checks tools out and in on a phone.
- **Manager** — is also a crew member, so they can check tools out and in, and also sees who has what, what's overdue, a tool's history, and the crew, and can add or retire tools.
- A crew member who is not a manager cannot open the manager views.

The crew UI is phone-first. Where a control is named below, use that shadcn component (labels only, no code in this file).

---

## Crew member

### 1. Sign in on a phone

As a crew member, I want to sign in on my phone, so that I can check tools out and in from the yard.

Acceptance criteria:

- On a phone-width screen, I can sign in with a simple role picker on the login screen (no SSO, no magic link) and land on a home I can use with my thumb (no pinch-zoom, no sideways scroll).
- If I pick crew member, the screen shows I am signed in as a crew member, not as a manager, and I land on a crew home.
- If sign-in fails, I see a plain error I can act on, not a blank screen.
- shadcn: Select (role picker), Input, Label, Button, and Alert (or a toast) for errors.

### 2. Find a tool

As a crew member, I want to find a tool by search or by picking from a list, so that I can check out the right one quickly.

Acceptance criteria:

- I can type a name or code and see matching tools, or pick from a list of tools.
- Each result shows the tool name, a short code or ID, and whether it is available or already checked out (Badge).
- If nothing matches, I see a clear empty state, not a blank list.
- Typed search plus a pick-from-list is enough for v1. There is no camera or barcode scan in v1.
- shadcn: Input, Command or a simple list, Card, Badge.

### 3. Check out with an expected return date

As a crew member, I want to check out an available tool and set when I expect to bring it back, so that the shop knows who has it and when it is due.

Acceptance criteria:

- From an available tool, I can check it out in a few taps and must pick an expected return date before the checkout is saved.
- After a successful checkout, I see a confirmation and the tool appears under My tools as checked out to me.
- I cannot check out a tool that is already out (see story 6).
- shadcn: Calendar or a date Select, Button, Dialog or Sheet to confirm.

### 4. See my tools

As a crew member, I want to see the tools I currently have checked out, so that I know what I still need to return.

Acceptance criteria:

- My tools lists only tools currently checked out to me, with name, code, and expected return date.
- If a tool is past its expected return date, it is clearly marked overdue (Badge).
- If I have nothing out, I see a short empty state, not a blank screen.
- shadcn: Card or list, Badge for overdue.

### 5. Check in

As a crew member, I want to check a tool back in, so that it is available for someone else.

Acceptance criteria:

- From My tools, I can check in a tool in a couple of taps and confirm.
- After check-in, it leaves My tools and shows as available to others.
- I cannot check in a tool that is not checked out to me.
- shadcn: Button, Dialog or Sheet to confirm, toast or Alert for success.

### 6. Already-checked-out message

As a crew member, I want a clear message when a tool is already checked out, so that I don't think I took it or that the app failed.

Acceptance criteria:

- If I try to check out a tool that is already out, the checkout does not go through.
- I see a friendly message that the tool is already checked out.
- For v1, "already checked out" is enough. Naming the holder is optional and must not leak manager-only lists to crew.
- shadcn: Alert or toast, Badge on the tool showing it is out.

---

## Manager

### 7. Who has what

As a manager, I want to see who has which tools right now, so that I can find a tool or follow up with the right person.

Acceptance criteria:

- A who-has-what view lists each currently checked-out tool, who has it, and the expected return date.
- I can tell at a glance which items are overdue (Badge).
- I can search or filter the list by tool or crew name.
- This view is not available to a crew member (see role-check).
- shadcn: Table on a wider screen, Card list on a narrower one, Input for search, Badge.

### 8. Overdue list

As a manager, I want a list of overdue tools, so that I can chase returns without scanning everything.

Acceptance criteria:

- The overdue list shows only tools past their expected return date, with the tool, who has it, the due date, and how late it is.
- If nothing is overdue, I see a clear empty state.
- Opening this list from a manager menu or a Badge count takes me to the same list.
- shadcn: Table or Card list, Badge, empty-state copy.

### 9. A tool's history

As a manager, I want to see a tool's checkout history, so that I can tell who had it and when it moved.

Acceptance criteria:

- From a tool, I can open its history and see check-outs and check-ins in time order, with the crew member and dates.
- History includes the current checkout if the tool is out.
- Crew members cannot open this history view.
- shadcn: Table or a simple timeline list.

### 10. Add or retire tools

As a manager, I want to add a new tool or retire one we no longer use, so that the list stays accurate.

Acceptance criteria:

- I can add a tool with a name and a short code or ID; it then shows as available.
- I can retire a tool so it no longer appears as available to check out. If it is currently checked out, I am told to get it checked in first (it cannot be retired while it is out).
- Retired tools do not appear in the crew pick list. A manager can still find them, marked as retired.
- shadcn: Button, Input, Label, Dialog, Badge for retired.

### 11. See crew

As a manager, I want to see the crew who can check tools out, so that I know who the names on the board are.

Acceptance criteria:

- I can open a simple crew list with each person's name and role.
- The list shows the manager, marked as manager and crew.
- Demo data includes at least two crew members and one manager (the manager is also crew).
- I cannot add, edit, or remove people in v1 (see Later).
- shadcn: Table or list.

---

## Role-check (system)

### 12. Crew is blocked from manager views, on the server

As a crew member, I want to be blocked with a friendly message if I open a manager URL directly, so that I never see who has what, overdue items, history, crew, or add/retire tools.

Acceptance criteria:

- Opening a manager URL while signed in as crew shows a friendly "you don't have access" message (Alert), not a crash or a blank page.
- The page shows no manager data: no names of who has what, no overdue rows, no history, no crew roster, and no add/retire actions.
- This is enforced on the server and in the database (row-level security), not only by hiding nav links. A direct URL or API call as crew still returns no data.
- The manager is also crew: a manager has My tools and can check tools out and in, and also sees manager views. Crew members are still blocked from manager views.
- A manager session is clearly a manager session and cannot be mistaken for a crew-only session.

---

## Later / not in v1

- Reservations or holds
- Maintenance, damage, or repair tickets
- Photos of tools
- Required camera or barcode scan (typed search plus a list is enough)
- Email, SMS, or push reminders for overdue tools
- Multiple shops, yards, or jobs
- Approvals before checkout
- Reports or analytics beyond the overdue list
- Importing a real inventory
- Adding, editing, or deactivating people (demo accounts are seeded)
- Transfers between crew members without a check-in
- Offline use

---

## Answered

Johnny answered these at 12:30 PM MT Nov 28 in HI Lead chat, message t765u, just before the stories yes. His own words:

> To answer questions: one, yes, a simple role picker will work for this. Number two: yes, a manager is a crew member as well so they can also check tools out. Number 3, yes. Type search plus a pick from the list is enough for V1

1. Story 1 uses a simple role picker on the login screen (no SSO, no magic link).
2. Story 12: the manager is also crew, so the manager has My tools and can check tools out and in, and crew are still blocked from manager views. Story 11: the crew list shows the manager, marked as manager and crew.
3. Story 2: typed search plus a pick list, with no scan in v1.
