# Delivery backlog

Source: ref-doc/Design.html against the code on 2026-12-28. Run one with `/deliver <id>`, in order.

- [x] `f0-local-env`: Docker dev stack (Postgres, backend, client, admin), env files, seed data; fix CI branches (`main`/`develop`, but the repo uses `master`).
- [x] `f1-profile`: `/me` endpoint, client Profile, logout.
- [x] `f2-pets`: pet model and APIs; client Home, MyPets, PetDetail; admin PetRegistry and pet detail.
- [x] `f3-apply`: applications, document upload, RegisterPet, Payment (mocked: record method, mark paid, no card fields), Success.
- [x] `f4-review`: admin Applications, ApplicationReview (approve, reject), RequestInfo, client RespondRequest.
- [x] `f5-assign-users`: AdminAssign, AdminUsers, role permissions.
- [x] `f6-dashboard-owners-reports`: admin Dashboard, Owners, Reports.
- [x] `f7-notifications-settings`: notification centre, AdminSettings (fees, general, notifications).

Not scheduled: real SMS/email OTP delivery, real payment gateway, rate limiting on OTP request (do before any public deployment).
