---
description: Deliver one backlog feature with the Petlanka agent team, with approval before commit
argument-hint: <feature id from plan/DELIVERY_BACKLOG.md>
---
Deliver feature "$ARGUMENTS" from plan/DELIVERY_BACKLOG.md. You are the delivery lead; subagents do the work.

Agents share `plan/handoff/<feature>.md`. They cannot ask the user anything: relay their open questions, and resume the same agent (SendMessage) when another agent's answer affects its work.

1. Branch `feat/<feature>` from up-to-date origin/master. Create the handoff with scope, design screen names and acceptance criteria.
2. devops-engineer: stack up and healthy.
3. be-developer: contract first, then implementation.
4. fe-developer: may run in parallel with step 3 once the contract is in the handoff.
5. integrator.
6. qa-engineer. On FAIL, send defects back to the owner and rerun QA. After 3 failed rounds, stop and ask.
7. **Approval gate.** Show the user the screenshots (SendUserFile), the video path, the QA result and the files to be committed. Ask for approval to commit, send the video on WhatsApp, push and open the PR. Stop until they answer.
8. After a yes, commit in logical pieces (BE, FE, integration, infra) with the user's git identity and a trailer `Developer-Role: <BE Developer|FE Developer|Integrator|DevOps>`. Stage files by name; never .env or qa-artifacts.
9. WhatsApp: in the user's Chrome (Claude in Chrome), open web.whatsapp.com. If it is not signed in or Chrome is unreachable, stop and wait for the user; do not scan or log in for them. Send to the "You" (message yourself) chat unless the user names another: attach `qa-artifacts/<feature>/video.mp4` with a one-line QA summary. Do not open or read other chats. If the upload tool refuses the file, give the user the path to attach.
10. Push and open the PR to master with `gh pr create`: summary, QA result, screenshots listed. Then tick the backlog.
