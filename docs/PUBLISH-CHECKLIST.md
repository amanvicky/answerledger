# Publish checklist — AnswerLedger

Nothing here has been published yet. Work through in order.

## Before the repo goes public

- [ ] Decide the final repo name/owner and update any links in `web/index.html`
      (currently no external download link — add the release URL).
- [ ] Add a `LICENSE` file with the MIT text and the correct copyright holder
      (README already states MIT; the file itself is not in the repo yet).
- [ ] Confirm no sample data contains real company answers — `examples/` is
      fictional, keep it that way.
- [ ] Run the full check: `npm run check && npm test && node src/cli.js demo`.
- [ ] Screenshot the web app with the sample loaded for the repo README and
      the landing page (results table with ready/review/gap badges reads well).
- [ ] Tag `v0.1.0` and attach a zip of the repo as the downloadable build
      (web app + CLI work straight from the unzipped folder, no build step).

## Selling premium

- [ ] Pick the checkout (one-time payment, USD, foreign buyers). The product
      itself never mentions an amount — that lives only on the checkout page.
- [ ] After each sale, mint the key from the buyer's checkout email and send
      it with a one-line "paste it into the Premium box / pass --license" note.
      Minting uses the same algorithm as `src/license.js` (`mint(email)`).
      Keep the minting step private; do not ship a key generator page.
- [ ] Write the refund/support line before the first sale, not after.
- [ ] Decide the AppSumo/lifetime-marketplace question separately — the
      one-time licence shape already fits it, but listing terms (refund
      window, code redemption) need reading first.

## Launch posts (draft, do not auto-post)

- [ ] Show HN / Indie Hackers angle: "I kept answering the same 180 security
      questions, so I built a local tool that reuses my approved answers and
      refuses to invent new ones." Lead with the no-invention and local-first
      points; they are the differentiators.
- [ ] Founder communities (r/SaaS, r/startups): post the sample run
      (17 ready / 3 review / 2 gaps) and ask what their last questionnaire
      looked like.
- [ ] Collect the first five real libraries' worth of missing keywords from
      early users and fold them into the synonym list — that is the moat.

## Known limits to state plainly if asked

- Lexical matching, not semantic: unusual phrasing lands in review/gap.
- No .xlsx reader (save as CSV), no buyer-portal automation.
- Licence check is an honour system by design; no server, no DRM.
