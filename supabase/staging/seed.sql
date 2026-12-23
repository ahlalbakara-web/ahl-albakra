-- بيانات وهمية لمشروع Supabase التجريبي فقط. يُشغَّل بعد ملف الجداول (migrations).
-- لا يعمل على قاعدة فيها حسابات، فلا يمكن أن يخلط بيانات وهمية بالمنصة الحقيقية.
-- كلمة مرور عشوائية واحدة لكل الحسابات التجريبية تظهر في نتيجة التشغيل: انسخيها.
begin;
create temp table seed_out (username text, role text, password text) on commit preserve rows;
do $$
declare
  pw text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
  salt text := gen_random_uuid()::text;
  h text;
begin
  if exists (select 1 from public.users) then
    raise exception 'هذه القاعدة فيها حسابات بالفعل، ولم يتغير شيء. شغّلي الملف في المشروع التجريبي الجديد فقط.';
  end if;
  -- نفس طريقة hashPw في دالة api
  h := salt || '|' || pw;
  for i in 1..300 loop h := encode(sha256(convert_to(h || '|' || salt, 'UTF8')), 'hex'); end loop;

  insert into public.users (id, role, name, username, "groupId", salt, hash, "createdAt") values
    ('t-admin',  'admin',   'مشرفة تجريبية',  'test-admin',    '',   salt, h, now()),
    ('t-teach1', 'teacher', 'معلمة تجريبية ١', 'test-teacher1', '',   salt, h, now()),
    ('t-teach2', 'teacher', 'معلمة تجريبية ٢', 'test-teacher2', '',   salt, h, now());
  insert into public.groups (id, name, "teacherId", "createdAt") values
    ('t-g1', 'حلقة تجريبية ١', 't-teach1', now()), ('t-g2', 'حلقة تجريبية ٢', 't-teach2', now());
  insert into public.users (id, role, name, username, "groupId", salt, hash, "createdAt")
    select 't-stu' || i, 'student', 'طالبة تجريبية ' || translate(i::text, '0123456789', '٠١٢٣٤٥٦٧٨٩'), 'test-student' || i,
           case when i <= 6 then 't-g1' else 't-g2' end, salt, h, now() + i * interval '1 second'
    from generate_series(1, 10) i;
  insert into public.attendance ("groupId", date, "userId", status, by, at)
    select u."groupId", current_date - d, u.id, (array['حاضرة','حاضرة','حاضرة','متأخرة','غائبة'])[1 + (d + length(u.id) + ascii(right(u.id, 1))) % 5], 't-teach1', now()
    from public.users u, generate_series(1, 5) d where u.role = 'student';
  insert into public.homework (id, "groupId", text, due, by, "createdAt") values
    ('t-h1', 't-g1', 'حفظ الآيات من ١ إلى ٥ (تجريبي)', current_date + 3, 't-teach1', now());
  insert into public.records (id, "userId", date, "from", "to", kind, note, by, at)
    select 't-r' || i, 't-stu' || i, current_date - 1, 1, 5, 'new', 'تسجيل تجريبي', 't-teach1', now() from generate_series(1, 6) i;

  insert into seed_out values ('test-admin', 'مشرفة', pw), ('test-teacher1', 'معلمة', pw), ('test-student1', 'طالبة', pw);
end $$;
commit;
select * from seed_out;
