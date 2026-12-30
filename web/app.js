'use strict';
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var lastReport = null;

  function premium() {
    return window.AnswerLedgerLicense.verify(
      localStorage.getItem('al-name') || '', localStorage.getItem('al-key') || '');
  }
  function showLicence() {
    $('licStatus').textContent = premium()
      ? 'Premium unlocked on this browser.'
      : 'Free plan: first 25 questions, 60 library entries.';
    $('licName').value = localStorage.getItem('al-name') || '';
    $('licKey').value = localStorage.getItem('al-key') || '';
  }
  function showUpgrade(reason) {
    var m = $('upgradeModal');
    $('upgradeModalBody').innerHTML = '<h2 id="upgradeTitle">Premium — $39 one-time</h2>' +
      '<p>' + esc(reason || 'You hit a premium feature.') + '</p>' +
      '<p>Pay once, no subscription. Email <a href="mailto:elugam.labs@gmail.com?subject=AnswerLedger%20premium">elugam.labs@gmail.com</a> ' +
      'and we will send payment instructions. UPI payment settles to our bank account. ' +
      'After payment is confirmed, you get a licence key tied to your email — enter that email and key in the Premium section to activate.</p>';
    if (m.showModal) m.showModal(); else m.setAttribute('open', '');
  }
  function error(msg) {
    var box = $('error');
    box.hidden = !msg;
    box.textContent = msg || '';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function readInputs() {
    var library = window.AnswerLedger.parseLibrary($('library').value);
    var questions = window.AnswerLedger.parseQuestionnaire($('questionnaire').value);
    if (!library.length) throw new Error('No answers found in the library JSON. Check the format, or load the sample.');
    if (!questions.length) throw new Error('No questions found. Paste a CSV with a question column, or one question per line.');
    return { library: library, questions: questions };
  }

  $('sampleBtn').addEventListener('click', function () {
    $('library').value = JSON.stringify(window.SAMPLE_LIBRARY, null, 2);
    $('questionnaire').value = window.SAMPLE_QUESTIONNAIRE;
    error('');
    $('fillBtn').click();
  });
  $('clearBtn').addEventListener('click', function () {
    $('library').value = ''; $('questionnaire').value = '';
    $('output').hidden = true; $('auditOut').innerHTML = ''; error('');
  });
  [['libraryFile', 'library'], ['questionnaireFile', 'questionnaire']].forEach(function (pair) {
    $(pair[0]).addEventListener('change', function (ev) {
      var f = ev.target.files[0];
      if (!f) return;
      f.text().then(function (t) { $(pair[1]).value = t; });
    });
  });

  $('fillBtn').addEventListener('click', function () {
    try {
      error('');
      var input = readInputs();
      var isPremium = premium();
      var usable = isPremium ? input.library
        : input.library.slice(0, window.AnswerLedger.FREE_LIMITS.libraryEntries);
      lastReport = window.AnswerLedger.fill(input.questions, usable, { premium: isPremium });
      render(lastReport, input.library.length - usable.length); if (lastReport.locked) showUpgrade('Free plan held back ' + lastReport.locked + ' question(s). Premium processes the whole questionnaire.');
    } catch (e) { error(e.message); }
  });

  function render(report, trimmedEntries) {
    $('output').hidden = false;
    var stats = [
      [report.counts.ready, 'ready to send'],
      [report.counts.review, 'worth a glance'],
      [report.counts.gap, 'gaps'],
      [report.coverage + '%', 'covered']
    ];
    if (report.locked) stats.push([report.locked, 'held back (free plan)']);
    $('stats').innerHTML = stats.map(function (s) {
      return '<div class="stat"><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>';
    }).join('') + (trimmedEntries > 0
      ? '<div class="stat"><b>' + trimmedEntries + '</b><span>library entries over free limit</span></div>' : '');

    $('results').innerHTML = report.results.map(function (r) {
      var flags = r.flags.map(function (f) { return '<span class="flag">' + esc(f) + '</span>'; }).join('');
      var body = r.status === 'gap'
        ? '<p class="a"><em>No approved answer matched.</em> Owner: ' + esc(r.owner) + '.</p>'
        : '<p class="a">' + esc(r.answer) + '</p><p class="small">Matched ' + esc(r.matchedEntry) +
          ' · confidence ' + r.confidence +
          (r.evidence ? ' · evidence: ' + esc(r.evidence) : '') + '</p>';
      return '<div class="result"><span class="badge ' + r.status + '">' + r.status + '</span> ' +
        '<span class="q">' + esc(r.id) + '. ' + esc(r.question) + '</span>' + body + flags + '</div>';
    }).join('') + (report.locked
      ? '<div class="notice">' + report.locked + ' more question(s) were not processed on the free plan. ' +
        'Premium processes the whole questionnaire in one run.</div>' : '');
  }

  $('auditBtn').addEventListener('click', function () {
    try {
      error('');
      if (!premium()) {
        showUpgrade('The library audit is a premium feature.'); $('auditOut').innerHTML = '<div class="notice">The library audit is a premium feature. ' +
          'It checks for stale answers, contradictions between entries, conflicting numbers, ' +
          'expiring evidence and near-duplicates.</div>';
        return;
      }
      var library = window.AnswerLedger.parseLibrary($('library').value);
      var audit = window.AnswerLedger.auditLibrary(library);
      $('auditOut').innerHTML = '<h2>Library audit</h2><p>' + audit.entries + ' entries, ' +
        audit.issues.length + ' issue(s).</p>' + (audit.issues.length
          ? '<table><tr><th>Entry</th><th>Topic</th><th>Issue</th><th>Owner</th></tr>' +
            audit.issues.map(function (i) {
              return '<tr><td>' + esc(i.entry) + '</td><td>' + esc(i.topic) + '</td><td>' +
                esc(i.issue) + '</td><td>' + esc(i.owner) + '</td></tr>';
            }).join('') + '</table>'
          : '<p>No issues found. Answers are current, evidenced and consistent.</p>');
    } catch (e) { error(e.message); }
  });

  document.querySelectorAll('[data-export]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!lastReport) return;
      var kind = btn.getAttribute('data-export');
      if (kind === 'gaps' && !premium()) {
        showUpgrade('The owner-routed gap sheet is a premium feature.'); error('The owner-routed gap sheet is a premium feature. Gaps are already listed inline above.');
        return;
      }
      var content = kind === 'md' ? window.AnswerLedger.toMarkdown(lastReport)
        : kind === 'csv' ? window.AnswerLedger.toCSV(lastReport)
        : kind === 'gaps' ? window.AnswerLedger.gapSheet(lastReport)
        : JSON.stringify(lastReport, null, 2);
      var name = kind === 'gaps' ? 'gap-sheet.md' : 'questionnaire-draft.' + kind;
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([content], { type: 'text/plain' }));
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
    });
  });

  $('unlockBtn').addEventListener('click', function () {
    var name = $('licName').value.trim(), key = $('licKey').value.trim();
    if (window.AnswerLedgerLicense.verify(name, key)) {
      localStorage.setItem('al-name', name);
      localStorage.setItem('al-key', key);
      error('');
    } else {
      error('That key does not match that email. Check both for typos — the key is tied to the checkout email.');
    }
    showLicence();
  });

  $('showUpgradePrice').addEventListener('click', function () { showUpgrade('Premium removes the free limits and adds the library audit and gap sheet.'); });
  showLicence();
})();
