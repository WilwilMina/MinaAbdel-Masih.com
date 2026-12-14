/*
  guestbook.gs — the server side of the site's guestbook. A Google Apps
  Script web app in front of a Google Sheet. It is separate from the contact
  form's script and sheet on purpose: guestbook entries are public once
  approved, contact messages never are.

  What it does
    POST  name + message  ->  adds a row with approved = FALSE
    GET                   ->  returns the rows where approved is ticked

  Nothing a visitor writes shows on the site until Mina ticks its "approved"
  box in the sheet.

  HOW TO DEPLOY (Mina, about five minutes)
    1. Go to sheets.new and name the new sheet "Portfolio Guestbook".
    2. In the sheet: Extensions > Apps Script. Delete the sample code, paste
       this whole file in, and press Save.
    3. In the function drop-down at the top choose "setUp" and press Run.
       Google asks for permission the first time. If it says "Google hasn't
       verified this app", that is expected for your own script: choose
       Advanced > Go to (project name) > Allow.
       setUp adds a "Guestbook" tab with the header row. The approved column
       shows an empty tick box on every row.
    4. Deploy > New deployment > type "Web app".
         Execute as:      Me
         Who has access:  Anyone
       It must be "Anyone", NOT "Anyone with a Google account": with the
       second one every visitor gets a silent 403. The setting goes back to
       the default on each new deployment, so check it every time.
    5. Copy the web app URL (it ends in /exec).
    6. Check it: open that URL in a private browser window. It should show
         {"result":"success","entries":[]}
       A Google sign-in page instead means step 4's access is wrong.
    7. In Vercel: Project > Settings > Environment Variables, add
         VITE_GUESTBOOK_URL = <that URL>
       for Production and Preview, then redeploy. The guestbook section
       appears on the site by itself once the variable is set. Do not put
       the variable in .env.local: the site's browser tests expect a build
       without a guestbook.

  TO APPROVE AN ENTRY: tick its box in the "approved" column. It shows on
  the site straight away.
  TO REMOVE ONE: untick its box; it is gone from the site straight away.
  Deleting the row afterwards is fine. (Deleting a row without unticking it
  first also works, but the entry can stay on the site for up to five
  minutes.)
  IF THE SHEET EVER PASSES 1,000 ROWS: run setUp again. It gives the new
  rows their tick boxes and text format and does not touch any entry.

  After changing this file: Deploy > Manage deployments > edit (pencil) >
  Version: "New version" > Deploy. That keeps the same URL.

  MAX_NAME, MAX_MESSAGE and MAX_SHOWN are repeated in the site's
  src/data/guestbookLimits.js. The site checks them first to be friendly;
  this script checks them again because anyone can call the URL directly.
*/

var SHEET_NAME = 'Guestbook'
var HEADER = ['date', 'name', 'message', 'approved']
var MAX_NAME = 40
var MAX_MESSAGE = 140
var MAX_SHOWN = 50
// At most this many new entries an hour, from everyone together. A real
// guestbook never comes close; a script hammering the URL stops here.
var MAX_PER_HOUR = 30
// How long the list of approved entries is remembered between requests, so
// a burst of visitors does not re-read the whole sheet each time.
var CACHE_SECONDS = 300
var CACHE_KEY = 'approved-entries'

function setUp() {
  var book = SpreadsheetApp.getActiveSpreadsheet()
  var sheet = book.getSheetByName(SHEET_NAME) || book.insertSheet(SHEET_NAME)
  sheet.getRange(1, 1, 1, HEADER.length).setValues([HEADER]).setFontWeight('bold')
  sheet.setFrozenRows(1)
  // Names and messages are kept exactly as typed: without this, Sheets
  // would turn "0042" into a number and "1/2" into a date.
  sheet.getRange('B2:C').setNumberFormat('@')
  // Tick boxes down the approved column. This sets the cells' format only
  // and leaves them empty: filling them with FALSE would make Sheets treat
  // a thousand rows as used and add new entries underneath them all.
  sheet
    .getRange('D2:D')
    .setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build())
}

function json(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  )
}

/* One line of plain text.
   - Control characters and line breaks become spaces (\p{Cc} is Unicode's
     "control" class; Zl and Zp are the line and paragraph separators).
   - The invisible marks that reorder text on screen are removed, so a name
     cannot flip the text printed after it.
   - A pile of stacked accents ("Zalgo" text) is cut to three per letter, so
     one entry cannot draw over its neighbours.
   - Runs of spaces collapse and the ends are trimmed. */
function clean(value) {
  return String(value == null ? '' : value)
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/\p{Bidi_Control}/gu, '')
    .replace(/(\p{M}{3})\p{M}+/gu, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

/* A cell that starts with = + - or @ is run as a formula by Sheets (and by
   Excel, if the sheet is ever exported). A leading apostrophe makes it plain
   text; Sheets does not show the apostrophe. */
function asText(value) {
  return /^[=+\-@]/.test(value) ? "'" + value : value
}

/* Sheets normally swallows that apostrophe when it stores the cell. If one
   is still there when the row is read back, it is the guard, not something
   the visitor typed, so it is dropped. */
function withoutGuard(value) {
  return value.replace(/^'(?=[=+\-@])/, '')
}

/* Web addresses and HTML tags. The site shows entries as plain text and
   never as links, so this is about not hosting spam, not about safety. */
function looksLikeSpam(text) {
  return /https?:\/\/|www\.|<\/?[a-z]/i.test(text)
}

/* Call only while holding the script lock: two requests reading the count
   at the same moment would otherwise both be let through. */
function underHourlyLimit() {
  var cache = CacheService.getScriptCache()
  var key = 'posts-' + Math.floor(Date.now() / 3600000)
  var count = Number(cache.get(key) || 0)
  if (count >= MAX_PER_HOUR) return false
  cache.put(key, String(count + 1), 3600)
  return true
}

function doPost(e) {
  try {
    var params = (e && e.parameter) || {}

    // A hidden "Website" field: people never see it, bots that fill in every
    // field do. The site's own form drops such a submission before it gets
    // here; this catches a bot posting straight to this URL. Answer like a
    // success so it learns nothing.
    if (clean(params.Website) || clean(params.website)) return json({ result: 'success' })

    var name = clean(params.name)
    var message = clean(params.message)

    // Empty, or nothing but invisible "format" characters (\p{Cf}), which
    // would otherwise sit in the sheet as a blank entry to approve.
    if (!message.replace(/[\p{Cf}\s]/gu, '')) return json({ result: 'error', reason: 'empty' })
    if (name.length > MAX_NAME || message.length > MAX_MESSAGE) {
      return json({ result: 'error', reason: 'too-long' })
    }
    if (looksLikeSpam(name) || looksLikeSpam(message)) {
      return json({ result: 'error', reason: 'links' })
    }

    // One request at a time from here: the hourly count is read and raised,
    // and the row written, without another request slipping in between.
    var lock = LockService.getScriptLock()
    lock.waitLock(10000)
    try {
      if (!underHourlyLimit()) return json({ result: 'error', reason: 'busy' })
      var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME)
      sheet.appendRow([new Date(), asText(name), asText(message), false])
    } finally {
      lock.releaseLock()
    }
    return json({ result: 'success' })
  } catch (err) {
    console.error(err)
    // Never send the error text back: it can name the sheet or the account.
    return json({ result: 'error', reason: 'server' })
  }
}

function approvedEntries() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME)
  var rows = sheet.getDataRange().getValues().slice(1)
  return rows
    .filter(function (row) {
      // Exactly a ticked box: the text "TRUE" or a 1 typed by hand does not
      // count, so a mistake in the sheet hides an entry and never shows one.
      return row[3] === true && clean(row[2])
    })
    .map(function (row) {
      return {
        date: row[0] instanceof Date ? row[0].toISOString() : '',
        name: withoutGuard(clean(row[1])).slice(0, MAX_NAME),
        message: withoutGuard(clean(row[2])).slice(0, MAX_MESSAGE),
      }
    })
    .reverse() // newest first
    .slice(0, MAX_SHOWN)
}

function doGet() {
  try {
    var cache = CacheService.getScriptCache()
    var cached = cache.get(CACHE_KEY)
    if (cached) return json({ result: 'success', entries: JSON.parse(cached) })

    var entries = approvedEntries()
    cache.put(CACHE_KEY, JSON.stringify(entries), CACHE_SECONDS)
    return json({ result: 'success', entries: entries })
  } catch (err) {
    console.error(err)
    return json({ result: 'error', reason: 'server' })
  }
}

/* Runs by itself whenever a cell is edited by hand (ticking or unticking a
   box, fixing a typo): forget the remembered list so the change shows on
   the site at once instead of after CACHE_SECONDS. Google does not run it
   when a whole row is deleted; that change waits for the cache to expire. */
function onEdit() {
  CacheService.getScriptCache().remove(CACHE_KEY)
}
