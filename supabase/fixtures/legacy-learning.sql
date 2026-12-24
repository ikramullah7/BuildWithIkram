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
insert into public.courses(id,title,description,status,demonstration) values
('20000000-0000-0000-0000-000000000001','Linux foundations: local demonstration','Synthetic course for testing the learning platform. Practical activities are self-confirmed.','published',true),
('20000000-0000-0000-0000-000000000002','Draft demonstration course','Not approved for publication.','draft',true) on conflict do nothing;
insert into public.modules(id,course_id,title,position) values
('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','Prepare your environment',1),
('30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','Explore the command line',2) on conflict do nothing;
insert into public.lessons(id,module_id,course_id,title,body,objectives,prerequisites_text,position,quiz_required,status) values
('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','Installing Linux on Windows',
E'## Demonstration material\nThis local lesson is not an owner-approved course.\n\n## Before you begin\nUse a supported Windows installation and check the current Microsoft WSL instructions before changing your computer. Save your work and obtain permission on managed devices.\n\n## Practical steps\nOpen PowerShell as administrator and run:\n\n```powershell\nwsl --install\n```\n\nRestart if requested, open the installed distribution and choose a local Linux username and password.\n\n## Verify\nIn PowerShell run:\n\n```powershell\nwsl --list --verbose\n```\n\nExpected output includes your distribution and its WSL version. Names and running state vary. In Linux, run `pwd` to see the current directory.\n\n## Hint\nThe Windows terminal and the Linux shell are different environments.\n\n## Troubleshooting\nIf installation reports missing virtualisation support, consult your device and Microsoft documentation. Do not bypass workplace restrictions.\n\n## Optional stretch task\nFind the distribution version with `cat /etc/os-release`.\n\n[Microsoft WSL installation guide](https://learn.microsoft.com/windows/wsl/install)',
'Identify the Windows and Linux shells; install a distribution; inspect its status.','A supported Windows device, permission to install software and a backup of important work.',1,true,'published'),
('40000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','Find your way around Linux','## Practice\nUse `pwd`, `ls` and `cd` in your local Linux shell.','Identify the current directory and navigate safely.','Complete the installation lesson.',2,false,'published'),
('40000000-0000-0000-0000-000000000003','30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','Read a local text file','## Practice\nUse `cat /etc/os-release` to inspect distribution information.','Read a file without editing it.','Complete navigation practice.',1,false,'published'),
('40000000-0000-0000-0000-000000000004','30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','Draft stretch lesson','Unpublished demonstration.','Explore optional practice.','',2,false,'draft') on conflict do nothing;
insert into public.lesson_prerequisites values
('40000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001'),
('40000000-0000-0000-0000-000000000003','40000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001') on conflict do nothing;
insert into public.checklist_items(id,lesson_id,label,position) values
('50000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','I installed a Linux distribution and opened its shell.',1),
('50000000-0000-0000-0000-000000000002','40000000-0000-0000-0000-000000000001','I checked the distribution with wsl --list --verbose.',2),
('50000000-0000-0000-0000-000000000003','40000000-0000-0000-0000-000000000002','I used pwd, ls and cd in my Linux shell.',1),
('50000000-0000-0000-0000-000000000004','40000000-0000-0000-0000-000000000003','I read /etc/os-release.',1) on conflict do nothing;
insert into learning_private.question_banks values('60000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','Linux foundations demonstration bank') on conflict do nothing;
do $$ declare q record; qid uuid; vid uuid; distractors text[]; begin
for q in select * from (values
(1,'installation','Which PowerShell command starts the default WSL installation?','wsl --install','It requests installation of WSL and a default distribution.'),
(2,'installation','Which command lists installed distributions and WSL versions?','wsl --list --verbose','The verbose distribution list includes the version column.'),
(3,'installation','Which environment runs wsl --install in this lesson?','Administrator PowerShell','Installation may require elevated Windows permissions.'),
(4,'installation','What should you do before restarting after installation?','Save your open work','Restarting can close applications and unsaved work.'),
(5,'installation','What should you check on a managed work device?','Permission to install software','Workplace policies may restrict installation and virtualisation.'),
(6,'installation','What does WSL provide?','A Linux environment on Windows','WSL supports running Linux distributions alongside Windows.'),
(7,'installation','What should you do if virtualisation is unavailable?','Consult device and Microsoft documentation','Requirements depend on the device and Windows setup.'),
(8,'installation','What credentials are chosen when a new Linux distribution first starts?','A local Linux username and password','These are credentials for the local Linux distribution.'),
(9,'installation','Where is the authoritative WSL installation guidance?','Microsoft documentation','Use the current platform documentation when instructions change.'),
(10,'installation','Which output field distinguishes WSL 1 from WSL 2?','The VERSION column in the verbose distribution list','The verbose list reports the WSL version for each distribution.'),
(11,'navigation','Which command prints the current directory?','pwd','pwd means print working directory.'),
(12,'navigation','Which command lists directory contents?','ls','ls lists directory entries.'),
(13,'navigation','Which command changes directory?','cd','cd changes the shell working directory.'),
(14,'navigation','What does cd .. do?','Moves to the parent directory','Two dots refer to the parent directory.'),
(15,'navigation','What does an absolute Linux path begin with?','/','A leading slash begins at the filesystem root.'),
(16,'navigation','What does the shell expand ~ to?','The current user home directory','The tilde commonly expands to the home directory.'),
(17,'navigation','Which command shows hidden directory entries?','ls -a','The -a option includes entries whose names begin with a dot.'),
(18,'navigation','Why quote a path containing spaces?','To keep it as one argument','Unquoted spaces normally separate shell arguments.'),
(19,'navigation','Which command returns to your home directory?','cd','With no directory argument cd uses your home directory.'),
(20,'navigation','What does . represent in a path?','The current directory','A single dot refers to the current directory.'),
(21,'files','Which command displays a small text file?','cat','cat writes file contents to standard output.'),
(22,'files','Which file commonly describes the Linux distribution?','/etc/os-release','os-release contains operating system identification fields.'),
(23,'files','Which command creates an empty file or updates its timestamp?','touch','touch updates timestamps and creates a missing file.'),
(24,'files','Which command creates a directory?','mkdir','mkdir creates directories.'),
(25,'files','Which command copies a file?','cp','cp copies files and, with options, directories.'),
(26,'files','Which command moves or renames a file?','mv','mv moves a path or changes its name.'),
(27,'files','Why check a path before removing a file?','Removal may be difficult to undo','Shell deletion does not generally use a desktop recycle bin.'),
(28,'files','Which command shows the start of a text file?','head','head prints the first lines by default.'),
(29,'files','Which command shows the end of a text file?','tail','tail prints the last lines by default.'),
(30,'files','What does a file permission control?','Which users may read, write or execute it','Unix permission bits govern these access operations.')
) t(n,topic,prompt,answer,explanation) loop
 qid := ('70000000-0000-0000-0000-'||lpad(q.n::text,12,'0'))::uuid;
 vid := ('71000000-0000-0000-0000-'||lpad(q.n::text,12,'0'))::uuid;
 insert into learning_private.questions values(qid,'60000000-0000-0000-0000-000000000001') on conflict do nothing;
 insert into learning_private.question_versions values(vid,qid,1,q.prompt,q.topic,q.explanation,'published') on conflict do nothing;
 distractors := case q.n
 when 1 then array['wsl --list','wsl --shutdown','wsl --unregister Ubuntu']
 when 2 then array['wsl --install','wsl --shutdown','wsl --update']
 when 3 then array['A text editor document','The browser address bar','A Linux shell command prompt']
 when 4 then array['Leave all documents unsaved','Unregister the distribution','Delete the home directory']
 when 5 then array['Only the desktop wallpaper','Only the browser version','Only whether the device has speakers']
 when 6 then array['A replacement for every Windows application','A browser-based text editor','An email delivery service']
 when 7 then array['Disable every security setting','Delete all Windows updates','Ignore the installation error']
 when 8 then array['A new public email account','A payment-card PIN','The device serial number']
 when 9 then array['An unverified comment without a date','A random download advert','An old cached screenshot only']
 when 10 then array['The distribution display name alone','The Linux username','The terminal colour scheme']
 when 11 then array['ls','cd','cat']
 when 12 then array['pwd','cd','mkdir']
 when 13 then array['ls','pwd','cat']
 when 14 then array['Moves to the filesystem root every time','Deletes the current directory','Lists the home directory']
 when 15 then array['~','..','.']
 when 16 then array['The filesystem root in every case','The previous command output','A remote server name']
 when 17 then array['ls -l','pwd -a','cd -a']
 when 18 then array['To make the file executable','To encrypt the path','To switch to administrator privileges']
 when 19 then array['ls','pwd','mkdir']
 when 20 then array['The parent directory','The filesystem root','The last deleted file']
 when 21 then array['mkdir','cd','touch']
 when 22 then array['/home/os-version','/tmp/windows-version','/var/linux-name']
 when 23 then array['cat','ls','cd']
 when 24 then array['touch','pwd','cat']
 when 25 then array['mv','mkdir','pwd']
 when 26 then array['cp','cat','ls']
 when 27 then array['Checking always encrypts the file','Shell removal always moves files to a recycle bin','Paths never contain mistakes']
 when 28 then array['tail','touch','mkdir']
 when 29 then array['head','cd','pwd']
 when 30 then array['Only its display colour','Only its filename length','Which editor was last opened']
 end;
 insert into learning_private.answer_options(version_id,label,correct,position) values
 (vid,q.answer,true,0),(vid,distractors[1],false,1),(vid,distractors[2],false,2),(vid,distractors[3],false,3) on conflict(version_id,position) do nothing;
end loop; end $$;
insert into learning_private.quiz_configs values('40000000-0000-0000-0000-000000000001','60000000-0000-0000-0000-000000000001',10,8,'{"installation":3,"navigation":3,"files":2}',true,true) on conflict do nothing;
insert into public.enrolments(user_id,course_id) values('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001') on conflict do nothing;
-- Demonstrate failed and passed history through the real marking functions.
do $$ declare a jsonb; answers jsonb; begin
 if not exists(select 1 from learning_private.attempts where user_id='10000000-0000-0000-0000-000000000004') then
 perform set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000004',true);
 perform public.enrol('20000000-0000-0000-0000-000000000001');
 a:=public.start_attempt('40000000-0000-0000-0000-000000000001');
 select jsonb_object_agg(q.id::text,(select o->>'id' from jsonb_array_elements(q.options) o where o->>'id'<>q.correct_option::text limit 1)) into answers from learning_private.attempt_questions q where attempt_id=(a->>'id')::uuid;
 perform public.submit_attempt((a->>'id')::uuid,answers);
 perform public.confirm_checklist('50000000-0000-0000-0000-000000000001',true);
 perform public.confirm_checklist('50000000-0000-0000-0000-000000000002',true);
 a:=public.start_attempt('40000000-0000-0000-0000-000000000001');
 select jsonb_object_agg(id::text,correct_option::text) into answers from learning_private.attempt_questions where attempt_id=(a->>'id')::uuid;
 perform public.submit_attempt((a->>'id')::uuid,answers);
 perform set_config('request.jwt.claim.sub','',true);
 end if;
end $$;
