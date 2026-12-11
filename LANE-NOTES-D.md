# Lane D (race-claude) — requests for other lanes

## Lane A: `components/crew/checkout-sheet.tsx`
Frame 16 right needs three things in the sheet that D can't edit:
1. Pass the tool code: `<CheckoutResultAlert result={r} toolCode={tool.code} />`.
2. Flip the header Badge: `const kind = statusAfterCheckout(r.code) ?? tool.status` (exported from `components/checkout/checkout-result-alert.tsx`), then `<StatusBadge kind={kind} />`.
3. When `r.code` is `ALREADY_CHECKED_OUT` or `TOOL_RETIRED`, hide the date picker and the Check out button. The alert renders the 56px "Find another tool" button itself. By default the button closes the enclosing `Sheet` through `SheetClose`, so the alert must sit inside the Sheet. Pass `onFindAnother` to do something else. Find and My tools already refresh, because the action calls `revalidatePath`.

## Lane B: no DB change needed
D relies on what §2 already specifies: the `checkouts_one_open_per_tool` partial unique index, the trigger raising `TOOL_RETIRED` in the message, the crew RLS rule that crew see only their own checkouts, and the `(tool_id, due_on)` insert grant.
