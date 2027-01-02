/**
 * For the ADMIN sheet, which is a separate Google Sheet from the guests' one.
 * Keeps the staff users made on the /admin page, in the first tab:
 *   ID | USER NAME | PASSWORD | SESSION TIME | Access page URL
 * Row 1 holds the column names; they are written for you when the tab is empty.
 * SESSION TIME is when that user last signed in. PASSWORD is scrambled on purpose.
 * To remove a user or reset a password, delete their row and create them again on the admin page.
 * Paste into the admin sheet's Extensions > Apps Script, then deploy as a Web app.
 */
const COLUMNS = {
  id: ['ID'],
  name: ['USER NAME'],
  password: ['PASSWORD'],
  session: ['SESSION TIME'],
  access: ['ACCESS PAGE URL'],
};
const HEADERS = ['ID', 'USER NAME', 'PASSWORD', 'SESSION TIME', 'Access page URL'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.type === 'account') return json({ ok: true, account: findUser(data.entry.user) }); // only reads, so no waiting

    lock.waitLock(20000); // two entries at once must not share a row
    if (data.type === 'user') return json(saveUser(data.entry));
    if (data.type === 'signedin') return json(saveSessionTime(data.entry));
    throw new Error('This is the admin sheet. Check the links in the site settings.');
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Open the web app link in a browser to check that it is deployed correctly.
function doGet() {
  return json({ ok: true, message: 'The admin script is working.' });
}

/** Creates a staff user, unless the name is taken. */
function saveUser(entry) {
  const id = text(entry.id);
  const name = text(entry.user);
  const password = String(entry.password || ''); // already scrambled by the site
  const access = String(entry.access || '');
  if (!id || !name || !password || !access) throw new Error('Missing user details');
  const sheet = firstTab();
  const col = columns(sheet, COLUMNS, HEADERS);
  const rows = body(sheet);
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][col.id - 1]) === id) return { ok: true }; // the same request, sent again
    if (sameName(rows[i][col.name - 1]) === sameName(name)) return { ok: true, exists: true };
  }
  const row = nextRow(rows, col);
  set(sheet, row, col.id, id);
  set(sheet, row, col.name, safe(name));
  set(sheet, row, col.password, password);
  set(sheet, row, col.access, access);
  SpreadsheetApp.flush();
  return { ok: true };
}

/** One staff user for signing in, or null. */
function findUser(user) {
  const sheet = firstTab();
  const rows = body(sheet);
  if (!rows.length) return null;
  const col = columns(sheet, COLUMNS, HEADERS);
  const index = rows.findIndex(function (r) { return text(user) && sameName(r[col.name - 1]) === sameName(user); });
  if (index < 0) return null;
  const r = rows[index];
  return { name: text(r[col.name - 1]), password: String(r[col.password - 1]), access: String(r[col.access - 1]), row: index + 2 };
}

/** Notes when a user last signed in. */
function saveSessionTime(entry) {
  const user = findUser(entry.user);
  if (!user) throw new Error('User not found');
  const sheet = firstTab();
  const col = columns(sheet, COLUMNS, HEADERS);
  set(sheet, user.row, col.session, new Date());
  sheet.getRange(user.row, col.session).setNumberFormat('yyyy-mm-dd hh:mm');
  SpreadsheetApp.flush();
  return { ok: true };
}

function firstTab() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
}

/** All rows below the column names. */
function body(sheet) {
  const last = sheet.getLastRow();
  return last > 1 ? sheet.getRange(2, 1, last - 1, sheet.getLastColumn()).getValues() : [];
}

/** The row after the last entry. Rows without an ID and a name do not count as entries. */
function nextRow(rows, col) {
  let last = rows.length;
  while (last > 0 && !text(rows[last - 1][col.id - 1]) && !text(rows[last - 1][col.name - 1])) last--;
  return last + 2;
}

/** Names match whatever their capital letters and spacing. */
function sameName(v) {
  return text(v).replace(/\s+/g, ' ').toLowerCase();
}

/** Finds each column by its name in row 1; writes the names if row 1 is empty. */
function columns(sheet, names, defaults) {
  if (sheet.getLastColumn() === 0 || sheet.getRange(1, 1).getValue() === '') {
    sheet.getRange(1, 1, 1, defaults.length).setValues([defaults]);
  }
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    .map(function (h) { return String(h).trim().toLowerCase().replace(/[’`]/g, "'"); });
  const result = {};
  Object.keys(names).forEach(function (key) {
    const index = headers.findIndex(function (h) {
      return names[key].some(function (n) { return n.toLowerCase() === h; });
    });
    if (index < 0) throw new Error('Column "' + names[key][0] + '" was not found in row 1 of ' + sheet.getName());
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
