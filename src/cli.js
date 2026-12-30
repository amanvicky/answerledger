#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const engine = require('./engine');
const license = require('./license');

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
function has(name) { return process.argv.indexOf('--' + name) > -1; }

function premium() {
  const name = arg('name', process.env.ANSWERLEDGER_NAME || '');
  const key = arg('license', process.env.ANSWERLEDGER_LICENSE || '');
  return license.verify(name, key);
}

function readLibrary() {
  const file = arg('library', path.join(__dirname, '..', 'examples', 'library.json'));
  return engine.parseLibrary(fs.readFileSync(file, 'utf8'));
}

function emit(text) {
  const out = arg('out', '');
  if (out) { fs.writeFileSync(out, text); console.error('wrote ' + out); }
  else process.stdout.write(text.endsWith('\n') ? text : text + '\n');
}

function usage() {
  console.log([
    'AnswerLedger — fill security questionnaires from your approved answers.',
    '',
    '  node src/cli.js demo',
    '  node src/cli.js fill --library library.json --in questionnaire.csv [--format md|csv|json] [--out file]',
    '  node src/cli.js gaps --library library.json --in questionnaire.csv        (premium)',
    '  node src/cli.js audit --library library.json                               (premium)',
    '',
    'Premium unlock: --name "you@example.com" --license AL-XXXX-XXXX-XXXX-XXXX',
    'or set ANSWERLEDGER_NAME and ANSWERLEDGER_LICENSE.',
    'Free plan processes the first ' + engine.FREE_LIMITS.questions + ' questions per run.',
    'Everything runs locally. Nothing is uploaded anywhere.'
  ].join('\n'));
}

function main() {
  const cmd = process.argv[2] || 'help';
  const isPremium = premium();

  if (cmd === 'help' || cmd === '--help' || has('help') && cmd === 'help') return usage();

  if (cmd === 'demo') {
    const lib = readLibrary();
    const qFile = path.join(__dirname, '..', 'examples', 'questionnaire.csv');
    const questions = engine.parseQuestionnaire(fs.readFileSync(qFile, 'utf8'));
    const report = engine.fill(questions, lib, { premium: isPremium, now: arg('now') });
    console.error(summary(report));
    return emit(engine.toMarkdown(report, 'Sample questionnaire — draft answers'));
  }

  if (cmd === 'fill' || cmd === 'gaps') {
    const inFile = arg('in', '');
    if (!inFile) { console.error('missing --in <questionnaire.csv|.txt|.json>'); process.exit(2); }
    if (cmd === 'gaps' && !isPremium) {
      console.error('The owner-routed gap sheet is a premium feature: $39 one-time. Email elugam.labs@gmail.com for payment instructions (UPI settles to bank); activate with --name and --license. The fill output already lists every gap inline.');
      process.exit(3);
    }
    const lib = readLibrary();
    if (!isPremium && lib.length > engine.FREE_LIMITS.libraryEntries) {
      console.error('Note: free plan reads the first ' + engine.FREE_LIMITS.libraryEntries +
        ' library entries (' + lib.length + ' found). Premium reads the whole library.');
    }
    const usable = isPremium ? lib : lib.slice(0, engine.FREE_LIMITS.libraryEntries);
    const questions = engine.parseQuestionnaire(fs.readFileSync(inFile, 'utf8'));
    const report = engine.fill(questions, usable, { premium: isPremium, now: arg('now') });
    console.error(summary(report));
    if (cmd === 'gaps') return emit(engine.gapSheet(report));
    const format = arg('format', 'md');
    if (format === 'csv') return emit(engine.toCSV(report));
    if (format === 'json') return emit(JSON.stringify(report, null, 2));
    return emit(engine.toMarkdown(report, arg('title', 'Security questionnaire — draft answers')));
  }

  if (cmd === 'audit') {
    if (!isPremium) {
      console.error('Library audit (stale answers, contradictions, expiring evidence, near-duplicates) is a premium feature: $39 one-time. Email elugam.labs@gmail.com for payment instructions (UPI settles to bank); activate with --name and --license.');
      process.exit(3);
    }
    const audit = engine.auditLibrary(readLibrary(), { now: arg('now') });
    if (arg('format') === 'json') return emit(JSON.stringify(audit, null, 2));
    const lines = ['Library audit — ' + audit.entries + ' entries, ' + audit.issues.length + ' issue(s)', ''];
    audit.issues.forEach(i => lines.push('- [' + i.topic + '] ' + i.entry + ': ' + i.issue + (i.owner ? '  (owner: ' + i.owner + ')' : '')));
    if (!audit.issues.length) lines.push('No issues found. Answers are current, evidenced and consistent.');
    return emit(lines.join('\n'));
  }

  console.error('unknown command: ' + cmd);
  usage();
  process.exit(2);
}

function summary(r) {
  return r.processed + '/' + r.total + ' questions processed · ' +
    r.counts.ready + ' ready · ' + r.counts.review + ' review · ' + r.counts.gap + ' gaps · ' +
    r.coverage + '% covered' + (r.locked ? ' · ' + r.locked + ' held back on free plan' : '');
}

main();
