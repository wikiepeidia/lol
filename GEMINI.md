# GEMINI.md — Gemini / Antigravity Project Instructions

Follow all repository rules in [AGENTS.md](./AGENTS.md) alongside user global Git/PR workflow and attribution preferences.

## Non-Negotiable Privacy, Safety & Pre-GitHub Gate

Before excavating external data, editing files, committing, pushing, opening/editing Pull Requests, or posting comments on GitHub:

1. **Zero Email / PII Leakage**:
   - **Never** include email addresses, Google/personal email account usernames/prefixes, real names, birthdates, student IDs, phone numbers, personal social links, or local Windows/OneDrive paths anywhere in tracked files, JSON/Markdown dumps, test regexes, commit messages, PR bodies, or GitHub comments.
   - Anonymize multi-account activity sources strictly as `Account #1`, `Account #2`, `Account #3`, `Account #4`.
   - Never dig into private Google services (`Gmail`, `Drive`, `Maps`, `Assistant`, `Ads`, `Analytics`, `Takeout`) or unrelated school/personal files.
2. **Zero Sussy / Inappropriate / ToS-Violating Content**:
   - Redact or exclude Free Robux scams/generators, unofficial third-party Robux shops, Roblox exploits/executors/DLL injectors/hacks/account-hacking/stolen-place links, FE exploit scripts, mod APKs, and any NSFW/inappropriate queries or titles.
   - Keep modern Creator Store bypassed Roblox audio Asset IDs redacted (`Bypassed audio (ID redacted)`) while preserving verified public pre-2022 Audio Asset IDs.
   - Redacted timeline rows must clear `url: ""`, set `"redacted": true`, and use neutral placeholder text.
3. **Read-Only & Immutable Boundaries**:
   - **Never** modify `ORIGINAL.html`.
   - Keep external backup / Takeout directories strictly read-only.
   - Never stage stray untracked scratch/export files (`export_*.txt`).
4. **Mandatory Verification Before Git / GitHub Actions**:
   - Run `node scripts/build-reconstructed-pages.mjs` (when reconstructed page scripts change), `npm run build`, and `npm test` (Node unit + privacy tests and Playwright E2E suite must pass 100%).
   - Audit `git status --short`, staged diffs, commit messages, and PR/comment text for emails, PII, local paths, and sussy/inappropriate content **before** committing, pushing, or commenting on GitHub.
   - If sensitive content was ever pushed to an unmerged PR branch, squash/clean the feature branch history so it never lands in `master`.
