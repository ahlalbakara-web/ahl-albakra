/* تصدير لمرة واحدة من Google Sheets — الصقي هذه الدالة في محرر Apps Script
   الحالي وشغّلي exportAll، ثم نزّلي ملف ahl-export.json من Google Drive.
   (الواجهة الحالية لا تعرض الهاشات، فالتصدير من الجدول نفسه هو الطريق الوحيد.) */
function exportAll() {
  var out = {};
  Object.keys(SHEETS).forEach(function (name) {
    out[name] = rows(name).map(function (r) { var o = {}; SHEETS[name].forEach(function (k) { o[k] = r[k]; }); return o; });
  });
  var f = DriveApp.createFile('ahl-export.json', JSON.stringify(out), 'application/json');
  Logger.log('تم التصدير: ' + f.getName() + ' — نزّليه من Google Drive. الصفوف: ' +
    Object.keys(out).map(function (k) { return k + '=' + out[k].length; }).join('، '));
}
