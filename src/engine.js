'use strict';
/*
 * AnswerLedger core engine.
 * Plain lexical matching on purpose: it only ever returns answers you
 * already approved in your library. It never writes a new answer for you.
 * Runs the same in Node (require) and in the browser (window.AnswerLedger).
 */

var FREE_LIMITS = { questions: 25, libraryEntries: 60 };

var STOP = {};
('a an the and or of to in for on with is are do does you your we our it its this that ' +
 'be by at as from have has had will would can could please describe provide explain ' +
 'how what when where which who whom if any all each per via within into about over ' +
 'under than then there their they them he she his her not no yes').split(' ')
 .forEach(function (w) { STOP[w] = true; });

/* Different buyers word the same control ten different ways. Fold the
 * common spellings onto one token before matching. */
var PHRASES = [
  [/multi[-\s]?factor|two[-\s]?factor|\b2fa\b|\bmfa\b/g, ' mfa '],
  [/single[-\s]?sign[-\s]?on|\bsso\b/g, ' sso '],
  [/penetration test\w*|pen[-\s]?test\w*/g, ' pentest '],
  [/sub[-\s]?processors?|third[-\s]?party (?:vendors?|processors?)/g, ' subprocessor '],
  [/at[-\s]rest/g, ' atrest '],
  [/in[-\s]transit/g, ' intransit '],
  [/incident response/g, ' incidentresponse '],
  [/disaster recovery/g, ' disasterrecovery '],
  [/access control|role[-\s]?based|least privilege|\brbac\b/g, ' accesscontrol '],
  [/audit logs?|logging|log retention/g, ' auditlog '],
  [/vulnerabilit\w+ (?:scanning|management|assessment)/g, ' vulnscan '],
  [/background checks?|screening/g, ' backgroundcheck '],
  [/security (?:awareness )?training/g, ' securitytraining '],
  [/data (?:residency|location|hosting region)/g, ' dataresidency '],
  [/breach notification|notify\w* (?:of|about) (?:a )?breach/g, ' breachnotify '],
  [/soc\s?2/g, ' soc2 '],
  [/iso\s?27001/g, ' iso27001 '],
  [/password (?:policy|requirements?|complexity)/g, ' passwordpolicy '],
  [/data retention|retain\w* (?:data|records)/g, ' dataretention '],
  [/data deletion|delete\w* (?:data|customer)|right to erasure/g, ' datadeletion '],
  [/backups?|restore\w*/g, ' backup '],
  [/encrypt\w*/g, ' encryption '],
  [/offboard\w*|employee termination|leavers?/g, ' offboarding '],
  [/uptime|availability|sla/g, ' availability '],
  [/insurance (?:coverage|policy)|cyber insurance/g, ' insurance ']
];

function normalize(text) {
  var t = ' ' + String(text == null ? '' : text).toLowerCase() + ' ';
  for (var i = 0; i < PHRASES.length; i++) t = t.replace(PHRASES[i][0], PHRASES[i][1]);
  return t;
}

function tokenize(text) {
  var raw = normalize(text).replace(/[^a-z0-9]+/g, ' ').split(' ');
  var out = [];
  for (var i = 0; i < raw.length; i++) {
    var w = raw[i];
    if (!w || STOP[w] || w.length < 2) continue;
    if (w.length > 4 && w.slice(-3) === 'ing') w = w.slice(0, -3);
    else if (w.length > 3 && w.slice(-2) === 'es') w = w.slice(0, -2);
    else if (w.length > 3 && w.slice(-1) === 's') w = w.slice(0, -1);
    out.push(w);
  }
  return out;
}

function termFreq(tokens) {
  var tf = {};
  tokens.forEach(function (t) { tf[t] = (tf[t] || 0) + 1; });
  return tf;
}

/* ---------- input parsing ---------- */

/* Small CSV reader that handles quoted cells, embedded commas/newlines
 * and doubled quotes. Questionnaires arrive as messy spreadsheets. */
function parseCSV(text) {
  var rows = [], row = [], cell = '', inQuotes = false, i, c;
  var s = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (i = 0; i < s.length; i++) {
    c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') { cell += '"'; i++; } else inQuotes = false;
      } else cell += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(function (r) { return r.some(function (x) { return x.trim() !== ''; }); });
}

function csvEscape(v) {
  var s = String(v == null ? '' : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/*
 * Turn whatever the buyer sent into a list of {id, section, question}.
 * Accepts: CSV/TSV (question column auto-detected), JSON array, or
 * plain text with one question per line (numbering stripped).
 */
function parseQuestionnaire(text) {
  var s = String(text || '').trim();
  if (!s) return [];
  if (s[0] === '[' || s[0] === '{') {
    var data = JSON.parse(s);
    var arr = Array.isArray(data) ? data : (data.questions || []);
    return arr.map(function (q, i) {
      if (typeof q === 'string') return { id: 'Q' + (i + 1), section: '', question: q.trim() };
      return {
        id: String(q.id || ('Q' + (i + 1))),
        section: String(q.section || q.category || ''),
        question: String(q.question || q.text || '').trim()
      };
    }).filter(function (q) { return q.question; });
  }
  var delim = s.indexOf('\t') > -1 && s.split('\n')[0].indexOf('\t') > -1 ? '\t' : ',';
  var rows = delim === '\t'
    ? s.split('\n').map(function (l) { return l.split('\t'); })
        .filter(function (r) { return r.some(function (x) { return x.trim(); }); })
    : parseCSV(s);
  if (rows.length && rows[0].length > 1) {
    var header = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    var qCol = header.findIndex(function (h) { return /question|control|requirement|item/.test(h); });
    var idCol = header.findIndex(function (h) { return /^(id|ref|no\.?|#|number)$/.test(h); });
    var secCol = header.findIndex(function (h) { return /section|category|domain|area/.test(h); });
    var start = 0;
    if (qCol === -1) { /* no header: pick the longest-text column */
      var widths = rows[0].map(function (_, ci) {
        return rows.reduce(function (n, r) { return n + (r[ci] || '').length; }, 0);
      });
      qCol = widths.indexOf(Math.max.apply(null, widths));
    } else start = 1;
    return rows.slice(start).map(function (r, i) {
      return {
        id: idCol > -1 && r[idCol] && r[idCol].trim() ? r[idCol].trim() : 'Q' + (i + 1),
        section: secCol > -1 ? (r[secCol] || '').trim() : '',
        question: (r[qCol] || '').trim()
      };
    }).filter(function (q) { return q.question.length > 3; });
  }
  /* plain text, one per line */
  return s.split('\n').map(function (line, i) {
    var q = line.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim();
    return { id: 'Q' + (i + 1), section: '', question: q };
  }).filter(function (q) { return q.question.length > 3; });
}

function parseLibrary(text) {
  var data = JSON.parse(String(text));
  var arr = Array.isArray(data) ? data : (data.entries || data.answers || []);
  return arr.map(function (e, i) {
    return {
      id: String(e.id || ('A' + (i + 1))),
      topic: String(e.topic || 'general').toLowerCase(),
      question: String(e.question || ''),
      keywords: Array.isArray(e.keywords) ? e.keywords.map(String) : [],
      answer: String(e.answer || ''),
      evidence: String(e.evidence || ''),
      owner: String(e.owner || ''),
      status: String(e.status || 'approved').toLowerCase(),
      reviewedAt: e.reviewedAt || null,
      expiresAt: e.expiresAt || null
    };
  }).filter(function (e) { return e.answer.trim(); });
}

/* ---------- matching ---------- */

function buildIndex(library) {
  var docs = library.map(function (e) {
    var text = e.question + ' ' + e.topic + ' ' + e.keywords.join(' ') + ' ' + e.keywords.join(' ');
    return { entry: e, tf: termFreq(tokenize(text)) };
  });
  var df = {};
  docs.forEach(function (d) {
    Object.keys(d.tf).forEach(function (t) { df[t] = (df[t] || 0) + 1; });
  });
  var n = Math.max(docs.length, 1);
  docs.forEach(function (d) {
    d.vec = {}; d.norm = 0;
    Object.keys(d.tf).forEach(function (t) {
      var w = (1 + Math.log(d.tf[t])) * Math.log(1 + n / df[t]);
      d.vec[t] = w; d.norm += w * w;
    });
    d.norm = Math.sqrt(d.norm) || 1;
  });
  return { docs: docs, df: df, n: n };
}

function scoreQuestion(index, question) {
  var qTokens = tokenize(question);
  var qtf = termFreq(qTokens);
  var qvec = {}, qnorm = 0;
  Object.keys(qtf).forEach(function (t) {
    var idf = Math.log(1 + index.n / (index.df[t] || index.n));
    var w = (1 + Math.log(qtf[t])) * idf;
    qvec[t] = w; qnorm += w * w;
  });
  qnorm = Math.sqrt(qnorm) || 1;
  var qNorm = normalize(question);
  var scored = index.docs.map(function (d) {
    var dot = 0;
    Object.keys(qvec).forEach(function (t) { if (d.vec[t]) dot += qvec[t] * d.vec[t]; });
    var score = dot / (qnorm * d.norm);
    /* exact keyword phrases are a strong signal buyers reuse wording */
    var boost = 0;
    d.entry.keywords.forEach(function (k) {
      if (k.length > 3 && qNorm.indexOf(normalize(k).trim()) > -1) boost += 0.07;
    });
    if (qNorm.indexOf(' ' + d.entry.topic.replace(/-/g, ' ') + ' ') > -1) boost += 0.05;
    return { entry: d.entry, score: Math.min(1, score + Math.min(boost, 0.21)) };
  });
  scored.sort(function (a, b) { return b.score - a.score; });
  return scored;
}

/* ---------- risk flags ---------- */

var ABSOLUTE = /\b(100%|never|always|guarantee\w*|fully compliant|zero risk|impossible|all data|no exceptions?)\b/i;
var SIGNOFF = /\b(breach|incident history|lawsuit|litigation|insurance|certif\w+|audit (?:report|finding)|regulatory (?:action|fine))\b/i;

var OWNERS = [
  [/mfa|sso|passwordpolicy|accesscontrol|offboarding/, 'IT / Identity'],
  [/encryption|atrest|intransit|pentest|vulnscan|auditlog/, 'Security engineering'],
  [/backup|disasterrecovery|availability/, 'Infrastructure'],
  [/dataretention|datadeletion|dataresidency|privacy|gdpr/, 'Privacy / Legal'],
  [/subprocessor|insurance|soc2|iso27001/, 'Compliance'],
  [/incidentresponse|breachnotify/, 'Security lead'],
  [/backgroundcheck|securitytraining/, 'People ops']
];

function suggestOwner(question, entry) {
  if (entry && entry.owner) return entry.owner;
  var t = normalize(question);
  for (var i = 0; i < OWNERS.length; i++) if (OWNERS[i][0].test(t)) return OWNERS[i][1];
  return 'Founder / CTO';
}

function daysBetween(a, b) { return Math.round((b - a) / 86400000); }

function entryFlags(entry, now, staleDays) {
  var flags = [];
  if (entry.status !== 'approved') flags.push('draft-answer');
  if (!entry.evidence) flags.push('no-evidence-linked');
  if (ABSOLUTE.test(entry.answer)) flags.push('absolute-claim-check-wording');
  if (entry.expiresAt) {
    var exp = new Date(entry.expiresAt);
    if (!isNaN(exp) && exp < now) flags.push('evidence-expired');
    else if (!isNaN(exp) && daysBetween(now, exp) <= 45) flags.push('evidence-expiring-soon');
  }
  if (entry.reviewedAt) {
    var rev = new Date(entry.reviewedAt);
    if (!isNaN(rev) && daysBetween(rev, now) > (staleDays || 180)) flags.push('answer-stale');
  } else flags.push('never-reviewed');
  return flags;
}

/* ---------- main fill ---------- */

function fill(questions, library, opts) {
  opts = opts || {};
  var now = opts.now ? new Date(opts.now) : new Date();
  var premium = !!opts.premium;
  var limit = premium ? Infinity : FREE_LIMITS.questions;
  var index = buildIndex(library);
  var results = [], locked = 0;

  questions.forEach(function (q, i) {
    if (i >= limit) { locked++; return; }
    var ranked = scoreQuestion(index, q.question);
    var best = ranked[0] || { entry: null, score: 0 };
    var second = ranked[1] ? ranked[1].score : 0;
    var status = best.score >= 0.5 ? 'ready' : best.score >= 0.3 ? 'review' : 'gap';
    var flags = [];
    if (status !== 'gap' && best.entry) flags = entryFlags(best.entry, now, opts.staleDays);
    if (status === 'review' && best.score - second < 0.05 && second > 0.25) flags.push('two-close-matches');
    if (SIGNOFF.test(q.question)) flags.push('needs-human-signoff');
    results.push({
      id: q.id, section: q.section || '', question: q.question,
      status: status,
      confidence: Math.round(best.score * 100) / 100,
      answer: status === 'gap' ? '' : best.entry.answer,
      matchedEntry: status === 'gap' ? null : best.entry.id,
      topic: status === 'gap' ? '' : best.entry.topic,
      evidence: status === 'gap' ? '' : best.entry.evidence,
      owner: suggestOwner(q.question, status === 'gap' ? null : best.entry),
      flags: flags,
      runnerUp: ranked[1] && ranked[1].score >= 0.3
        ? { entry: ranked[1].entry.id, confidence: Math.round(ranked[1].score * 100) / 100 }
        : null
    });
  });

  var counts = { ready: 0, review: 0, gap: 0 };
  results.forEach(function (r) { counts[r.status]++; });
  return {
    generatedAt: now.toISOString(),
    premium: premium,
    total: questions.length,
    processed: results.length,
    locked: locked,
    counts: counts,
    coverage: results.length ? Math.round(100 * (counts.ready + counts.review) / results.length) : 0,
    results: results
  };
}

/* ---------- library audit (premium) ---------- */

function numbersIn(text) {
  var out = [], m, re = /(\d+(?:\.\d+)?)\s*(days?|hours?|weeks?|months?|years?|%|percent)/gi;
  while ((m = re.exec(text))) {
    var unit = m[2].toLowerCase().replace(/s$/, '').replace('percent', '%');
    out.push({ value: parseFloat(m[1]), unit: unit });
  }
  return out;
}

function auditLibrary(library, opts) {
  opts = opts || {};
  var now = opts.now ? new Date(opts.now) : new Date();
  var issues = [];
  library.forEach(function (e) {
    entryFlags(e, now, opts.staleDays).forEach(function (f) {
      issues.push({ entry: e.id, topic: e.topic, issue: f, owner: e.owner || suggestOwner(e.question, e) });
    });
  });
  /* contradictions: same topic, opposite yes/no, or different numbers */
  var byTopic = {};
  library.forEach(function (e) { (byTopic[e.topic] = byTopic[e.topic] || []).push(e); });
  Object.keys(byTopic).forEach(function (topic) {
    var group = byTopic[topic];
    for (var i = 0; i < group.length; i++) for (var j = i + 1; j < group.length; j++) {
      var a = group[i], b = group[j];
      var pa = /^\s*yes\b/i.test(a.answer) ? 'yes' : /^\s*no\b/i.test(a.answer) ? 'no' : '';
      var pb = /^\s*yes\b/i.test(b.answer) ? 'yes' : /^\s*no\b/i.test(b.answer) ? 'no' : '';
      if (pa && pb && pa !== pb) {
        issues.push({ entry: a.id + ' vs ' + b.id, topic: topic, issue: 'contradictory-yes-no', owner: a.owner || b.owner || '' });
      }
      var na = numbersIn(a.answer), nb = numbersIn(b.answer);
      na.forEach(function (x) {
        nb.forEach(function (y) {
          if (x.unit === y.unit && x.value !== y.value) {
            issues.push({
              entry: a.id + ' vs ' + b.id, topic: topic,
              issue: 'conflicting-numbers (' + x.value + ' ' + x.unit + ' vs ' + y.value + ' ' + y.unit + ')',
              owner: a.owner || b.owner || ''
            });
          }
        });
      });
    }
  });
  /* near-duplicate entries waste review time and drift apart */
  var index = buildIndex(library);
  library.forEach(function (e) {
    var ranked = scoreQuestion(index, e.question).filter(function (r) { return r.entry.id !== e.id; });
    if (ranked[0] && ranked[0].score >= 0.85 && e.id < ranked[0].entry.id) {
      issues.push({ entry: e.id + ' / ' + ranked[0].entry.id, topic: e.topic, issue: 'near-duplicate-entries', owner: e.owner || '' });
    }
  });
  return { checkedAt: now.toISOString(), entries: library.length, issues: issues };
}

/* ---------- exports ---------- */

function toMarkdown(report, title) {
  var lines = ['# ' + (title || 'Security questionnaire — draft answers'), '',
    'Generated ' + report.generatedAt.slice(0, 10) + ' with AnswerLedger. ' +
    report.counts.ready + ' ready, ' + report.counts.review + ' to review, ' +
    report.counts.gap + ' gaps out of ' + report.processed + ' questions.' +
    (report.locked ? ' ' + report.locked + ' more questions were not processed on the free plan.' : ''), ''];
  var section = null;
  report.results.forEach(function (r) {
    if (r.section && r.section !== section) { section = r.section; lines.push('## ' + section, ''); }
    lines.push('### ' + r.id + '. ' + r.question, '');
    if (r.status === 'gap') {
      lines.push('_No approved answer matched. Owner: ' + r.owner + '._', '');
    } else {
      lines.push(r.answer, '');
      var meta = ['status: ' + r.status, 'match: ' + r.matchedEntry, 'confidence: ' + r.confidence];
      if (r.evidence) meta.push('evidence: ' + r.evidence);
      if (r.flags.length) meta.push('flags: ' + r.flags.join(', '));
      lines.push('> ' + meta.join(' · '), '');
    }
  });
  return lines.join('\n');
}

function toCSV(report) {
  var head = ['id', 'section', 'question', 'status', 'confidence', 'answer', 'evidence', 'owner', 'flags'];
  var lines = [head.join(',')];
  report.results.forEach(function (r) {
    lines.push([r.id, r.section, r.question, r.status, r.confidence, r.answer, r.evidence, r.owner, r.flags.join('; ')]
      .map(csvEscape).join(','));
  });
  return lines.join('\n') + '\n';
}

function gapSheet(report) {
  var lines = ['# Gaps and review queue', ''];
  var byOwner = {};
  report.results.filter(function (r) { return r.status !== 'ready' || r.flags.length; })
    .forEach(function (r) { (byOwner[r.owner] = byOwner[r.owner] || []).push(r); });
  Object.keys(byOwner).sort().forEach(function (owner) {
    lines.push('## ' + owner, '');
    byOwner[owner].forEach(function (r) {
      lines.push('- [' + r.status + '] ' + r.id + ': ' + r.question +
        (r.flags.length ? '  (' + r.flags.join(', ') + ')' : ''));
    });
    lines.push('');
  });
  if (lines.length === 2) lines.push('Nothing waiting. Every question matched a current approved answer.', '');
  return lines.join('\n');
}

var api = {
  FREE_LIMITS: FREE_LIMITS,
  tokenize: tokenize, normalize: normalize,
  parseCSV: parseCSV, parseQuestionnaire: parseQuestionnaire, parseLibrary: parseLibrary,
  buildIndex: buildIndex, scoreQuestion: scoreQuestion,
  fill: fill, auditLibrary: auditLibrary, entryFlags: entryFlags,
  toMarkdown: toMarkdown, toCSV: toCSV, gapSheet: gapSheet, suggestOwner: suggestOwner
};

if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.AnswerLedger = api;
