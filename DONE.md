# DONE.md - a task is done only when every line is true

- [ ] The gate passes and its output is pasted: `npm run lint`, `npm test`, `npm run build`
- [ ] The full chain works with real data: UI > API > service > database > response > UI
- [ ] Failure cases handled and tested (invalid input, empty, offline, unauthorized)
- [ ] Loading, error and empty states exist for the affected screen
- [ ] Server-side validation and permission checks exist for the affected routes
- [ ] No new dead code, copy files, mock data or stubs
- [ ] `.env.example` and `STATE.md` updated when something new was introduced
- [ ] An independent reviewer (a separate session) returned PASS on the diff
- [ ] `docs/FINAL_AUDIT_CHECKLIST.md` has a row with the real evidence
- [ ] For security-sensitive work (auth, payments, personal data): the owner reviewed it

If a line is not true, the task is not done - say what is missing instead.
