/**
 * Saves invitation replies to the first tab of this Google Sheet.
 * Row 1 holds the column names: ID | Full name | Come | Not come | Downloaded
 * Columns are found by their names, so their order does not matter.
 * Paste into the sheet's Extensions > Apps Script, then deploy as a Web app.
 */
const COLUMNS = {
  id: ['ID'],
  name: ['Full name'],
  come: ['Come', "I'm coming"],
  notCome: ['Not come', "I'm not coming"],
  downloaded: ['Downloaded'],
};
const DEFAULT_HEADERS = ['ID', 'Full name', 'Come', 'Not come', 'Downloaded'];
const YES = '✓';

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000); // two guests replying at once must not share a row
    const data = JSON.parse(e.postData.contents);
    const id = text(data.id);
    const name = text(data.name);
    if (!id || !name) throw new Error('Missing name');

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    const col = columns(sheet);
    const coming = data.coming === true;

    // The ID lets a guest change their answer, or download, without adding a second row.
    const last = sheet.getLastRow();
    const ids = last > 1 ? sheet.getRange(2, col.id, last - 1, 1).getValues() : [];
    const found = ids.findIndex(function (r) { return String(r[0]) === id; });
    const row = found >= 0 ? found + 2 : last + 1;

    set(sheet, row, col.id, id);
    set(sheet, row, col.name, safe(name));
    set(sheet, row, col.come, coming ? YES : '');
    set(sheet, row, col.notCome, coming ? '' : YES);
    if (data.downloaded === true) set(sheet, row, col.downloaded, YES);

    SpreadsheetApp.flush();
    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Open the web app link in a browser to check that it is deployed correctly.
function doGet() {
  return json({ ok: true, message: 'The invitation script is working.' });
}

/** Finds each column by its name in row 1; writes the names if row 1 is empty. */
function columns(sheet) {
  if (sheet.getLastColumn() === 0 || sheet.getRange(1, 1).getValue() === '') {
    sheet.getRange(1, 1, 1, DEFAULT_HEADERS.length).setValues([DEFAULT_HEADERS]);
  }
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    .map(function (h) { return String(h).trim().toLowerCase().replace(/[’`]/g, "'"); });
  const result = {};
  Object.keys(COLUMNS).forEach(function (key) {
    const index = headers.findIndex(function (h) {
      return COLUMNS[key].some(function (n) { return n.toLowerCase() === h; });
    });
    if (index < 0) throw new Error('Column "' + COLUMNS[key][0] + '" was not found in row 1');
    result[key] = index + 1;
  });
  return result;
}

function set(sheet, row, column, value) {
  sheet.getRange(row, column).setValue(value);
}

function text(v) {
  return String(v == null ? '' : v).trim().slice(0, 80);
}

// Stops a typed name such as "=1+1" from running as a formula.
function safe(v) {
  return /^[=+\-@']/.test(v) ? "'" + v : v;
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
