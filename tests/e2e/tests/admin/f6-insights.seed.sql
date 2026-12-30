-- Known data for QA_F6. Instants are UTC; Colombo month and year starts are at 18:30Z.
insert into "User"(id,email,phone,nic,"fullName",district,"isVerified","isActive","createdAt","updatedAt") values
('qo-main','main.owner@test.lk','+94710000001','200000000001','Qa Main Owner','Kandy',true,true,now()-interval '300 days',now()),
('qo-long','a.very.long.made.up.email.address.for.layout.testing.only@example-long-domain.test.lk','+94710000002','200000000002','Wickramasinghearachchige Don Bartholomeusz Sirimewan Padmakumara Jayawardhanapura','Nuwara Eliya',true,true,now()-interval '1 day',now()),
('qo-off','inactive.owner@test.lk','+94710000003','200000000003','Qa Inactive Owner','Galle',true,false,now()-interval '2 days',now()),
('qo-unver','unverified@test.lk',null,null,'Qa Unverified','Kandy',false,true,now(),now());
insert into "User"(id,email,"fullName",district,"isVerified","createdAt","updatedAt")
select 'qo-p'||g,'page.'||g||'@test.lk','Qa Paging '||g,'Matara',true,now()-interval '100 days'+g*interval '1 day',now() from generate_series(1,20) g;
-- applications on own pet each: n, instant (UTC), status, fee, decided, district
create temp table a(n int, t timestamp, st "ApplicationStatus", fee int, dec timestamp, d text);
-- m/y: start of this Colombo month/year as UTC. Expected figures assume July or later (y before the window).
with p as (select date_trunc('month', now() at time zone 'Asia/Colombo') - interval '5 hours 30 minutes' m,
  date_trunc('year', now() at time zone 'Asia/Colombo') - interval '5 hours 30 minutes' y,
  now() at time zone 'UTC' u),
w as (select *, date_trunc('month', now() at time zone 'Asia/Colombo') - interval '5 months' - interval '5 hours 30 minutes' m5 from p)
insert into a select v.n, v.t, v.st::"ApplicationStatus", v.fee, v.dec::timestamp, v.d from w, lateral (values
(1, y - interval '1 ms', 'PENDING', 1, null::timestamp, 'Kandy'),
(2, y, 'PENDING', 2, null, 'Kandy'),
(3, m5 - interval '1 ms', 'PENDING', 4, null, 'Kandy'),
(4, m5, 'APPROVED', 8, m5 + interval '2 days', 'Kandy'),
(5, m - interval '1 ms', 'REJECTED', 16, m - interval '1 ms' + interval '5 days', 'Colombo'),
(6, m, 'PENDING', 32, null, 'Colombo'),
(7, m + (u - m) * 0.3, 'INFO_REQUIRED', 64, null, 'Colombo'),
(8, m + (u - m) * 0.6, 'CLOSED', 128, null, 'Galle')) as v(n, t, st, fee, dec, d);
insert into "Pet"(id,"ownerId",name,species,breed,sex,sterilised,dob,city,district,"licenceNumber","licenceType","licenceIssuedAt","licenceExpiresAt","updatedAt")
select 'qp'||n,'qo-main','Qa Pet '||n,'Cat','x','Male',true,'2020-01-01','x',d,
 case when n<=3 then 'QA-LIC-'||n end, case when n<=3 then 'ONE_YEAR'::"LicenceType" end, case when n<=3 then date '2025-01-01' end,
 case n when 1 then (now() at time zone 'Asia/Colombo')::date-1 when 2 then (now() at time zone 'Asia/Colombo')::date when 3 then (now() at time zone 'Asia/Colombo')::date+1 end, now() from a;
insert into "Pet"(id,"ownerId",name,species,breed,sex,sterilised,dob,city,district,"updatedAt") values
('qp-long','qo-long','Sir Maximilian Bartholomew Fluffington the Third of Nuwara Eliya Highlands Estate','Dog','x','Male',true,'2020-01-01','x','Jaffna',now());
insert into "Application"(id,"ownerId","petId","submissionId",status,"licenceType","feeAmount","paymentMethod","mockPayment","paidAt","decidedAt","createdAt","updatedAt","respondBy")
select 'qa'||n,'qo-main','qp'||n,'qs'||n,st,'ONE_YEAR',fee,'CARD',true,t,dec,t,now(), case when st='INFO_REQUIRED' then now()+interval '7 days' end from a;
