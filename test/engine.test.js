'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const engine = require('../src/engine');
const license = require('../src/license');

const NOW = '2026-12-30';
const library = engine.parseLibrary(fs.readFileSync(path.join(__dirname, '..', 'examples', 'library.json'), 'utf8'));
const questions = engine.parseQuestionnaire(fs.readFileSync(path.join(__dirname, '..', 'examples', 'questionnaire.csv'), 'utf8'));

test('parses CSV questionnaire with sections and ids', () => {
  assert.strictEqual(questions.length, 22);
  assert.strictEqual(questions[0].id, '1.1');
  assert.strictEqual(questions[0].section, 'Access control');
  assert.match(questions[0].question, /multi-factor/i);
});

test('parses quoted CSV cells with commas and newlines', () => {
  const rows = engine.parseCSV('id,question\n1,"Do you encrypt, at rest\nand in transit?"\n2,"Say ""yes""?"');
  assert.strictEqual(rows.length, 3);
  assert.match(rows[1][1], /at rest\nand in transit/);
  assert.strictEqual(rows[2][1], 'Say "yes"?');
});

test('parses plain-text and JSON questionnaires', () => {
  const txt = engine.parseQuestionnaire('1. Is data encrypted at rest?\n2) Do you enforce MFA for admins?\n- Where is data hosted?');
  assert.strictEqual(txt.length, 3);
  assert.strictEqual(txt[0].question, 'Is data encrypted at rest?');
  const json = engine.parseQuestionnaire('[{"id":"A1","question":"Do you back up data daily?"}]');
  assert.strictEqual(json[0].id, 'A1');
});

test('sample questionnaire: most questions match, unknowns stay gaps', () => {
  const report = engine.fill(questions, library, { premium: true, now: NOW });
  assert.strictEqual(report.processed, 22);
  assert.ok(report.counts.ready >= 14, 'ready=' + report.counts.ready);
  assert.ok(report.coverage >= 80, 'coverage=' + report.coverage);
  const byId = {};
  report.results.forEach(r => { byId[r.id] = r; });
  assert.strictEqual(byId['1.1'].matchedEntry, 'MFA');
  assert.strictEqual(byId['2.1'].matchedEntry, 'ENC-REST');
  assert.strictEqual(byId['2.2'].matchedEntry, 'ENC-TRANSIT');
  assert.strictEqual(byId['6.1'].matchedEntry, 'PENTEST');
  assert.strictEqual(byId['5.2'].matchedEntry, 'SUBPROCESSORS');
  /* insurance has no approved answer in the sample library: must not invent one */
  assert.strictEqual(byId['9.1'].status, 'gap');
  assert.strictEqual(byId['9.1'].answer, '');
  /* breach-history question must demand a human, whatever it matches */
  assert.ok(byId['9.2'].flags.includes('needs-human-signoff'));
});

test('synonym wording still matches (2FA, pen test, sub-processors)', () => {
  const qs = [
    { id: 'a', section: '', question: 'Is 2FA required for administrator logins?' },
    { id: 'b', section: '', question: 'When was your most recent pen test?' },
    { id: 'c', section: '', question: 'Who are your sub-processors?' }
  ];
  const r = engine.fill(qs, library, { premium: true, now: NOW });
  assert.strictEqual(r.results[0].matchedEntry, 'MFA');
  assert.strictEqual(r.results[1].matchedEntry, 'PENTEST');
  assert.strictEqual(r.results[2].matchedEntry, 'SUBPROCESSORS');
});

test('stale, draft and expiring answers are flagged, not hidden', () => {
  const r = engine.fill(questions, library, { premium: true, now: NOW });
  const byId = {};
  r.results.forEach(x => { byId[x.id] = x; });
  assert.ok(byId['7.2'].flags.includes('draft-answer'), JSON.stringify(byId['7.2'].flags));
  assert.ok(byId['7.1'].flags.includes('answer-stale') || byId['7.1'].status !== 'ready');
});

test('free plan caps at 25 questions and reports the rest as locked', () => {
  const many = Array.from({ length: 40 }, (_, i) => ({
    id: 'Q' + i, section: '', question: 'Is customer data encrypted at rest?'
  }));
  const free = engine.fill(many, library, { premium: false, now: NOW });
  assert.strictEqual(free.processed, 25);
  assert.strictEqual(free.locked, 15);
  const paid = engine.fill(many, library, { premium: true, now: NOW });
  assert.strictEqual(paid.processed, 40);
  assert.strictEqual(paid.locked, 0);
});

test('audit finds contradictions, stale entries and expiring evidence', () => {
  const lib = engine.parseLibrary(JSON.stringify([
    { id: 'R1', topic: 'privacy', question: 'Retention after termination?', answer: 'Yes. Data is kept for 30 days after termination.', evidence: 'dpa.pdf', reviewedAt: '2026-12-01' },
    { id: 'R2', topic: 'privacy', question: 'How long is data retained?', answer: 'No. Data is deleted after 90 days.', evidence: '', reviewedAt: '2025-01-01' },
    { id: 'C1', topic: 'compliance', question: 'SOC 2?', answer: 'We are 100% compliant and never have findings.', evidence: 'soc2.pdf', reviewedAt: '2026-12-01', expiresAt: '2027-01-15' }
  ]));
  const audit = engine.auditLibrary(lib, { now: NOW });
  const issues = audit.issues.map(i => i.issue).join(' | ');
  assert.match(issues, /contradictory-yes-no/);
  assert.match(issues, /conflicting-numbers \(30 day vs 90 day\)/);
  assert.match(issues, /answer-stale/);
  assert.match(issues, /no-evidence-linked/);
  assert.match(issues, /absolute-claim/);
  assert.match(issues, /evidence-expiring-soon/);
});

test('exports contain answers, gaps and owners; CSV round-trips', () => {
  const report = engine.fill(questions, library, { premium: true, now: NOW });
  const md = engine.toMarkdown(report);
  assert.match(md, /AES-256/);
  assert.match(md, /No approved answer matched/);
  const csv = engine.toCSV(report);
  const rows = engine.parseCSV(csv);
  assert.strictEqual(rows.length, 23);
  assert.strictEqual(rows[0][2], 'question');
  const gaps = engine.gapSheet(report);
  assert.match(gaps, /9\.1/);
});

test('owner routing sends gaps to a plausible team', () => {
  assert.strictEqual(engine.suggestOwner('How long do you retain data?', null), 'Privacy / Legal');
  assert.strictEqual(engine.suggestOwner('Describe your incident response plan', null), 'Security lead');
});

test('licence keys verify offline and reject wrong names', () => {
  const key = license.mint('buyer@example.com');
  assert.match(key, /^AL-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.ok(license.verify('buyer@example.com', key));
  assert.ok(license.verify(' Buyer@Example.com ', key.toLowerCase()));
  assert.ok(!license.verify('someone-else@example.com', key));
  assert.ok(!license.verify('buyer@example.com', 'AL-XXXX-XXXX-XXXX-XXXX'));
  assert.ok(!license.verify('', key));
});

test('empty and malformed inputs fail soft', () => {
  assert.deepStrictEqual(engine.parseQuestionnaire(''), []);
  assert.deepStrictEqual(engine.parseQuestionnaire('  \n '), []);
  const r = engine.fill([], library, { now: NOW });
  assert.strictEqual(r.coverage, 0);
  const noLib = engine.fill(questions.slice(0, 3), [], { premium: true, now: NOW });
  assert.strictEqual(noLib.counts.gap, 3);
});
