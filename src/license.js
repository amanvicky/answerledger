'use strict';
/*
 * Offline licence check. A key is bound to the buyer's name/email and
 * carries a checksum, so it works with no server and no account.
 * Honest note: any check that runs on the buyer's own machine can be
 * read by a determined person. This keeps honest buyers honest; it is
 * not DRM and does not phone home.
 */
var SALT = 'answerledger-v1';

function hash(str) {
  var h1 = 0x811c9dc5, h2 = 0x01000193, i, c;
  for (i = 0; i < str.length; i++) {
    c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 + c, 0x85ebca6b) >>> 0;
  }
  return (h1.toString(36) + h2.toString(36)).toUpperCase();
}

function normaliseName(name) {
  return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/* Seller-side helper, used by the mint script and the tests. */
function mint(name) {
  var body = hash(SALT + '|' + normaliseName(name)).slice(0, 12);
  var check = hash(body + '|' + SALT).slice(0, 4);
  return 'AL-' + body.slice(0, 4) + '-' + body.slice(4, 8) + '-' + body.slice(8, 12) + '-' + check;
}

function verify(name, key) {
  if (!name || !key) return false;
  return mint(name) === String(key).trim().toUpperCase();
}

var api = { mint: mint, verify: verify };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.AnswerLedgerLicense = api;
