-- LOCAL DEMONSTRATION ONLY. Not owner-approved production content.
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,email_change,email_change_token_new,recovery_token)
select '00000000-0000-0000-0000-000000000000',id::uuid,'authenticated','authenticated',email,
extensions.crypt('Local-demo-123!',extensions.gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{}',now(),now(),'','','',''
from (values
('10000000-0000-0000-0000-000000000001','learner-a@example.test'),
('10000000-0000-0000-0000-000000000002','learner-b@example.test'),
('10000000-0000-0000-0000-000000000003','admin@example.test'),
('10000000-0000-0000-0000-000000000004','history@example.test')) t(id,email)
on conflict(id) do nothing;
insert into auth.identities(id,user_id,provider_id,identity_data,provider,last_sign_in_at,created_at,updated_at)
select id,id,id::text,jsonb_build_object('sub',id::text,'email',email),'email',now(),now(),now()
from auth.users where email in ('learner-a@example.test','learner-b@example.test','admin@example.test','history@example.test') on conflict(provider_id,provider) do nothing;
insert into learning_private.admins values('10000000-0000-0000-0000-000000000003') on conflict do nothing;

-- Course fixtures are loaded only while tests run; the application starts empty.
