# خادم المنصة على Supabase (منشور ويعمل منذ ٢٢ ديسمبر ٢٠٢٦)

- `migrations/20261222000001_init.sql` — الجداول العشرة + login_fails، فهارس، RLS مقفول بلا سياسات.
- `functions/api/index.ts` — Edge Function واحدة بنفس إجراءات Code.gs كلها (login, google, me, touch, logout, changePassword, load/saveProgress, myHalaqa, myReport, groups, group, student, users, create/updateUser, resetPassword, create/updateGroup, setAttendance, homework, notes, records, report, groupReport, dash, certs, allReport, add/deleteCert, resetVerse, audit). الهاش متوافق (٣٠٠ دورة SHA-256) فكلمات المرور الحالية تعمل.
- `scripts/export-from-sheets.gs` — دالة تصدير تُلصق في Apps Script الحالي (الواجهة لا تعرض الهاشات).
- `scripts/import.mjs` — استيراد مع عدّ وتحقق (`--dry-run` أولًا). الجلسات لا تُنقل عمدًا.
- `tests/api.test.mjs` — `node supabase/tests/api.test.mjs` (عميل وهمي).

- `scripts/daily-backup.gs` — نسخ احتياطي يومي إلى Google Drive، ويحتاج السر `BACKUP_KEY` في الدالة (٣٢ حرفًا على الأقل). خطوات الإعداد في أول الملف.
- `scripts/restore.mjs` — استعادة نسخة إلى مشروع Supabase فارغ (`--dry-run` أولًا).
- `staging/seed.sql` — بيانات وهمية للمشروع التجريبي فقط.

المستودع عام: لا تُرفع إليه نسخة احتياطية ولا مفتاح.

## خطوات النقل الأول (تمت)
1. SQL Editor في Supabase: تشغيل ملف الهجرة.
2. نشر الدالة: `supabase functions deploy api --no-verify-jwt` (الواجهة لا ترسل JWT؛ الحماية بجلسة المنصة نفسها داخل الدالة).
3. تصدير Sheets ثم الاستيراد، ومقارنة الأعداد.
4. نسخة تجريبية من الواجهة: `api` في js/config.js = رابط الدالة، اختبار الأدوار الثلاثة وقياس السرعة.
5. التبديل بعد الموافقة؛ Sheets تبقى رجوعًا فوريًا.

## فجوات معروفة
- لا قفل كتابة عام مثل LockService: الاعتماد على عمليات ذرية/صف واحد؛ ترقيم الشهادات قد يتكرر لو مُنحت شهادتان في نفس اللحظة (نادر جدًا بعدد قليل).
- قراءة الجداول كاملة داخل الدالة لبعض الشاشات (أسرع بكثير من Sheets لكنها ليست استعلامات مفهرسة لكل شاشة)؛ تُحسّن لاحقًا عند الحاجة.
- Google login يحتاج سر GOOGLE_CLIENT_ID في الدالة إن فُعّل.
