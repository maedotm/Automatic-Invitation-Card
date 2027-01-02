/**
 * For the GUEST sheet. Saves to three tabs of this Google Sheet:
 *   First tab: invitation replies (ID | Full name | Come | Not come | Downloaded)
 *   Sheet2:    guests who arrived (NO | ID | FULL NAME | TIME | INVITED | USER)
 *   Sheet3:    books sold         (NO | ID | NAME | PAYMENT MODE | AMOUNT | USER)
 * Row 1 holds the column names; they are written for you when the tab is empty.
 * USER is who entered the row. The users themselves are in the admin sheet (Admin.gs).
 * Sheet2 and Sheet3 are found by name and created if missing. If you rename a tab, change it below too.
 * Columns are found by their names, so their order and capital letters do not matter.
 * NO counts 1, 2, 3... by itself, and stays in order if a row is deleted.
 * INVITED is a checkbox, ticked when the name is also on the first tab. INVITED and USER are added for you if missing.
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
const NUMBER = '=ROW()-1'; // the first row below the column names is 1

const GUESTS = {
  tab: 'Sheet2',
  columns: { no: ['NO'], id: ['ID'], name: ['FULL NAME', 'NAME'], time: ['TIME'], invited: ['INVITED'], user: ['USER'] },
  headers: ['NO', 'ID', 'FULL NAME', 'TIME', 'INVITED', 'USER'],
};
const BOOKS = {
  tab: 'Sheet3',
  columns: { no: ['NO'], id: ['ID'], name: ['NAME', 'FULL NAME'], payment: ['PAYMENT MODE'], amount: ['AMOUNT', 'AMOUNT PAID'], user: ['USER'] },
  headers: ['NO', 'ID', 'NAME', 'PAYMENT MODE', 'AMOUNT', 'USER'],
};

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.type === 'invited') return json({ ok: true, names: invitedList() }); // only reads, so no waiting

    lock.waitLock(20000); // two guests replying at once must not share a row
    if (data.type === 'guest') return json(saveGuest(data.entry));
    if (data.type === 'book') return json(saveBook(data.entry));

    const id = text(data.id);
    const name = text(data.name);
    if (!id || !name) throw new Error('Missing name');

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    const col = columns(sheet, COLUMNS, DEFAULT_HEADERS);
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

/** Registers a guest at the door. The same name is kept once, so scanning a card twice is harmless. */
function saveGuest(entry) {
  const id = text(entry.id);
  const name = text(entry.name);
  if (!id || !name) throw new Error('Missing name');
  const sheet = tab(GUESTS.tab);
  addHeading(sheet, 'INVITED');
  addHeading(sheet, 'USER');
  const col = columns(sheet, GUESTS.columns, GUESTS.headers);
  const key = sameName(name);
  const invited = invitedRows().some(function (r) { return sameName(r.name) === key; });
  const rows = body(sheet);
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][col.id - 1]) === id) return { ok: true, already: false, invited: invited }; // the same request, sent again
    if (sameName(rows[i][col.name - 1]) === key) return { ok: true, already: true, invited: invited };
  }
  const row = nextRow(rows, col);
  set(sheet, row, col.no, NUMBER);
  set(sheet, row, col.id, id);
  set(sheet, row, col.name, safe(name));
  set(sheet, row, col.time, new Date());
  sheet.getRange(row, col.time).setNumberFormat('yyyy-mm-dd hh:mm');
  sheet.getRange(row, col.invited).insertCheckboxes();
  set(sheet, row, col.invited, invited);
  set(sheet, row, col.user, safe(text(entry.user)));
  SpreadsheetApp.flush();
  return { ok: true, already: false, invited: invited };
}

/** Everyone who answered the invitation, from the first tab. */
function invitedRows() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  const rows = body(sheet);
  if (!rows.length) return [];
  const col = columns(sheet, COLUMNS, DEFAULT_HEADERS);
  return rows
    .map(function (r) { return { name: text(r[col.name - 1]), coming: text(r[col.come - 1]) !== '' }; })
    .filter(function (r) { return r.name; });
}

/** The names staff can pick from: each name once, and whether that guest is already registered. */
function invitedList() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GUESTS.tab);
  const arrived = {};
  const rows = sheet ? body(sheet) : [];
  if (rows.length) {
    addHeading(sheet, 'INVITED');
    addHeading(sheet, 'USER');
    const col = columns(sheet, GUESTS.columns, GUESTS.headers);
    rows.forEach(function (r) { arrived[sameName(r[col.name - 1])] = true; });
  }
  const byName = {};
  invitedRows().forEach(function (r) {
    const key = sameName(r.name);
    if (byName[key]) byName[key].coming = byName[key].coming || r.coming;
    else byName[key] = { name: r.name, coming: r.coming, arrived: arrived[key] === true };
  });
  return Object.keys(byName).map(function (key) { return byName[key]; });
}

/** Names match whatever their capital letters and spacing. */
function sameName(v) {
  return text(v).replace(/\s+/g, ' ').toLowerCase();
}

/** Adds a column name after the last one, if row 1 is filled in but does not have it. */
function addHeading(sheet, name) {
  const last = sheet.getLastColumn();
  if (last === 0 || sheet.getRange(1, 1).getValue() === '') return; // columns() writes them all
  const has = sheet.getRange(1, 1, 1, last).getValues()[0].some(function (h) { return sameName(h) === sameName(name); });
  if (!has) set(sheet, 1, last + 1, name);
}

/** Adds a book sale. One buyer may pay more than once, so only a repeated request is skipped. */
function saveBook(entry) {
  const id = text(entry.id);
  const name = text(entry.name);
  const payment = text(entry.payment);
  const amount = Number(entry.amount);
  if (!id || !name || !payment || !(amount > 0)) throw new Error('Missing sale details');
  const sheet = tab(BOOKS.tab);
  addHeading(sheet, 'USER');
  const col = columns(sheet, BOOKS.columns, BOOKS.headers);
  const rows = body(sheet);
  if (rows.some(function (r) { return String(r[col.id - 1]) === id; })) return { ok: true };
  const row = nextRow(rows, col);
  set(sheet, row, col.no, NUMBER);
  set(sheet, row, col.id, id);
  set(sheet, row, col.name, safe(name));
  set(sheet, row, col.payment, safe(payment));
  set(sheet, row, col.amount, amount);
  set(sheet, row, col.user, safe(text(entry.user)));
  sheet.getRange(row, col.amount).setNumberFormat('#,##0.00');
  SpreadsheetApp.flush();
  return { ok: true };
}

/** The tab with this name, added after the others if it does not exist yet. */
function tab(name) {
  const file = SpreadsheetApp.getActiveSpreadsheet();
  return file.getSheetByName(name) || file.insertSheet(name, file.getSheets().length);
}

/** All rows below the column names. */
function body(sheet) {
  const last = sheet.getLastRow();
  return last > 1 ? sheet.getRange(2, 1, last - 1, sheet.getLastColumn()).getValues() : [];
}

/** The row after the last entry. Numbers already typed down the NO column do not count as entries. */
function nextRow(rows, col) {
  let last = rows.length;
  while (last > 0 && !text(rows[last - 1][col.id - 1]) && !text(rows[last - 1][col.name - 1])) last--;
  return last + 2;
}

// Open the web app link in a browser to check that it is deployed correctly.
function doGet() {
  return json({ ok: true, message: 'The invitation script is working.' });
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
