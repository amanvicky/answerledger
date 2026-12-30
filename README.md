# AnswerLedger

Fill enterprise security questionnaires from answers you already approved.

If you sell software to companies bigger than yours, you know the moment: the
deal is basically done, then procurement sends a spreadsheet with 100–300
security questions and a deadline. Most of them are questions you have answered
before, worded slightly differently each time. The rest of the afternoon goes
on hunting through old spreadsheets, and the answers you send are whatever
version you found first.

AnswerLedger is a small local tool for that afternoon. You keep one library of
approved answers — a JSON file you own, ideally in git — and it drafts the next
questionnaire from that library.

## What it does

- Reads the buyer's questionnaire as CSV, TSV, JSON, or plain text (one
  question per line). The question column is detected automatically.
- Matches each question against your library. Buyer wording varies a lot, so
  common spellings are folded together first: 2FA/MFA, pen test/penetration
  testing, sub-processors/subprocessors, and so on.
- Sorts the result into **ready** (send it), **review** (probably right, worth
  a glance), and **gap** (no approved answer — routed to an owner).
- Flags answers that are stale, still in draft, missing evidence, or pointing
  at evidence that is about to expire. Questions about breaches, lawsuits,
  insurance or certifications always get a "needs human sign-off" flag.
- Exports Markdown, CSV (to paste back into the buyer's sheet) or JSON.

## What it deliberately does not do

It does not write new answers. Matching is plain text matching against your
library, so the worst case is a gap, never an invented claim about your
security posture that ends up in a contract. New questions get answered once by
a person, added to the library, and reused for every buyer after that.

It also has no server and no account. The web version runs in your browser tab,
the CLI runs in your terminal, and your answer library — which is effectively a
map of your defences — never leaves your machine.

## Quick start

No dependencies. You need Node 18+ for the CLI, or just open `web/app.html`
in a browser.

```bash
# see it work on the bundled sample
node src/cli.js demo

# your own questionnaire
node src/cli.js fill --library library.json --in buyer-questionnaire.csv --out draft.md
node src/cli.js fill --library library.json --in buyer.csv --format csv --out filled.csv
```

Start your library by copying `examples/library.json` and editing it. Each
entry looks like this:

```json
{
  "id": "MFA",
  "topic": "access-control",
  "question": "Do you enforce multi-factor authentication for employees?",
  "keywords": ["multi-factor authentication", "MFA", "2FA", "admin access"],
  "answer": "Yes. Multi-factor authentication is enforced for all employee accounts...",
  "evidence": "security/access-policy.pdf",
  "owner": "IT / Identity",
  "status": "approved",
  "reviewedAt": "2026-10-02"
}
```

`evidence`, `owner`, `status`, `reviewedAt` and `expiresAt` are optional, but
they are what the flags work from, so they are worth filling in.

## Free and premium

The free version processes the first 25 questions of a questionnaire and reads
up to 60 library entries, with full exports and flags. That covers a small
buyer's SIG Lite and lets you judge the matching on real questions.

Premium is a one-time payment for a licence key tied to your email, checked
offline. It removes both limits and adds:

- **Library audit** — stale answers, contradictory yes/no entries on the same
  topic, conflicting numbers (one entry says data is kept 30 days, another
  says 90), expiring evidence, near-duplicate entries.
- **Owner-routed gap sheet** — everything still waiting, grouped by the team
  that owns it, ready to paste into a ticket or a chat thread.

```bash
node src/cli.js audit --library library.json --name you@company.com --license AL-XXXX-XXXX-XXXX-XXXX
node src/cli.js gaps  --library library.json --in buyer.csv --name you@company.com --license AL-XXXX-XXXX-XXXX-XXXX
```

Or set `ANSWERLEDGER_NAME` and `ANSWERLEDGER_LICENSE` in your environment.

## Honest limitations

- Matching is lexical. A question worded in a way that shares almost no words
  with your library entry will land in review or gap even if you have the
  answer. Adding the buyer's phrasing to `keywords` fixes it permanently.
- Excel files need saving as CSV first. There is no .xlsx reader, on purpose:
  zero dependencies means it runs anywhere and you can read every line.
- The licence check runs on your machine, so it is an honour system, not DRM.
  It also means premium works offline forever and cannot be switched off by a
  server going away.
- This is a drafting and bookkeeping tool, not compliance advice. What you
  claim to a buyer is your call; the flags just make sure a person makes it.

## Development

```bash
node --test test/engine.test.js
node --check src/engine.js && node --check src/cli.js
```

The engine (`src/engine.js`) is shared between the CLI and the web app, so a
fix in one is a fix in both. Sample input and a generated sample output live
in `examples/`.

## Licence

MIT for the code in this repository. Premium licence keys are sold separately
and unlock the premium features in the distributed build.
