/* النسخ الاحتياطي اليومي لبيانات منصة «رحلة أهل البقرة» من Supabase إلى Google Drive.
   يوضع في مشروع Apps Script جديد على حساب الأكاديمية (وليس مشروع المنصة القديم).

   الإعداد مرة واحدة:
   ١) شغّلي makeKey وانسخي المفتاح من السجل، وضعيه في Supabase باسم BACKUP_KEY.
   ٢) شغّلي installDailyBackup: تأخذ أول نسخة الآن وتفعّل النسخ كل يوم ٣ فجرًا بتوقيت الكويت.
   النسخ تحتوي بيانات الطالبات، فلا تشاركي المجلد. عند فشل نسخة ترسل Google رسالة لبريد الحساب. */
var API = 'https://uwfewsshanhbhvdwtujt.supabase.co/functions/v1/api';
var FOLDER = 'رحلة أهل البقرة — نسخ احتياطية Supabase';
var PREFIX = 'ahl-backup-';
var KEEP = 30;

function makeKey() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('BACKUP_KEY')) p.setProperty('BACKUP_KEY', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  Logger.log('BACKUP_KEY = ' + p.getProperty('BACKUP_KEY'));
}

function post_(data) {
  var key = PropertiesService.getScriptProperties().getProperty('BACKUP_KEY');
  if (!key) throw new Error('شغّلي makeKey أولًا.');
  data.action = 'backup'; data.key = key;
  var last = '';
  for (var i = 0; i < 3; i++) {
    if (i) Utilities.sleep(4000 * i);
    var res = UrlFetchApp.fetch(API, { method: 'post', contentType: 'application/json', payload: JSON.stringify(data), muteHttpExceptions: true });
    try {
      var r = JSON.parse(res.getContentText());
      if (r.ok) return r;
      last = r.error || '';
    } catch (e) { last = 'HTTP ' + res.getResponseCode(); }
  }
  throw new Error('فشل النسخ الاحتياطي: ' + last + ' — تأكدي أن BACKUP_KEY في Supabase مطابق وأن دالة api محدّثة.');
}

function backup() {
  var info = post_({}), out = { app: 'ahl-albaqarah', version: info.version, at: new Date().toISOString(), tables: {} }, counts = [];
  info.tables.forEach(function (t) {
    var rows = [], r;
    do { r = post_({ table: t, from: rows.length }); rows = rows.concat(r.rows); } while (r.rows.length && rows.length < r.total);
    if (rows.length < r.total) throw new Error('نسخة ناقصة: ' + t + ' ' + rows.length + ' من ' + r.total);
    out.tables[t] = rows; counts.push(t + '=' + rows.length);
  });
  if (!out.tables.users.length) throw new Error('جدول الحسابات فارغ، لم تُحفظ النسخة.');
  var name = PREFIX + Utilities.formatDate(new Date(), 'Asia/Kuwait', 'yyyy-MM-dd-HHmm') + '.json';
  var folder = folder_();
  folder.createFile(Utilities.gzip(Utilities.newBlob(JSON.stringify(out), 'application/json', name), name + '.gz'));
  /* لا تُحذف نسخة قديمة إلا بعد نجاح الجديدة، ولا يُمس أي ملف آخر في المجلد */
  var files = [], it = folder.getFiles();
  while (it.hasNext()) { var f = it.next(); if (f.getName().indexOf(PREFIX) === 0) files.push(f); }
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(KEEP).forEach(function (x) { x.setTrashed(true); });
  Logger.log('تمت النسخة: ' + name + ' — ' + counts.join('، '));
}

/* المجلد يُعرف برقمه المحفوظ، لا باسمه، حتى لا تُكتب النسخ في مجلد آخر يحمل الاسم نفسه */
function folder_() {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('FOLDER_ID');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  var n = DriveApp.createFolder(FOLDER); p.setProperty('FOLDER_ID', n.getId()); return n;
}

function installDailyBackup() {
  backup();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'backup') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('backup').timeBased().everyDays(1).atHour(3).inTimezone('Asia/Kuwait').create();
  Logger.log('تم تفعيل النسخ اليومي الساعة ٣ فجرًا بتوقيت الكويت.');
}
