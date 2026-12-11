# AGENTS.md — Repository Rules & Privacy / Safety Gate

This repository preserves a 2019 Roblox DOM snapshot (`ORIGINAL.html`), reconstructed 2017–2018 historical Roblox pages (`restored-pages/`), and an anonymized 2015–2026 Roblox activity archive (`archive-dump.json`, `ARCHIVE-DUMP.md`, `archive.html`, `assets/`).

Because this repository is published on **GitHub**, every AI agent (Codex, Claude, Gemini, Antigravity, or custom automation) **MUST** obey the privacy, safety, and hygiene rules below **before** excavating data, editing files, committing, pushing, commenting, or opening/updating a Pull Request.

---

## 1. Hard Privacy & PII Boundaries (NEVER Publish)

When inspecting local archives, browser exports, Google Takeout (`MyActivity.html`), CSVs, or logs:

1. **NEVER include email addresses or email account handles/prefixes** anywhere in tracked files, JSON/Markdown dumps, HTML comments, test regexes, commit messages, PR descriptions, or GitHub comments.
   - Always anonymize multi-account data sources as generic labels (`Account #1`, `Account #2`, `Account #3`, `Account #4`).
   - Do **not** even paste personal strings into negative test regexes — write structural checks (e.g., email pattern `/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i` and strict allowlist `/^Account #[1-4]$/`).
2. **NEVER include personal identity / PII**:
   - Real full names, birthdates, student/employee IDs, phone numbers, physical addresses, or school/work domains.
   - Personal social media links (Facebook profiles/posts, etc.) or unrelated school/university/family videos and documents.
   - Local machine paths (e.g., Windows user directories, OneDrive folders, external data folder names).
3. **NEVER excavate private Google Activity services**:
   - Skip `Gmail`, `Drive`, `Maps`, `Assistant`, `Ads`, `Google Analytics`, `Takeout`, `Payments`, and any non-Roblox personal browsing history.

---

## 2. Hard Content & Moderation Boundaries (Sussy / Inappropriate Content)

Before saving excavated records into the repo or quoting them in GitHub commits/PRs/comments, **filter or redact**:

1. **Free Robux scams & third-party Robux markets**:
   - Redact free Robux generators, fake promo-code scams, phishing/JS bookmarklet scams, scam Chrome extensions, and unofficial third-party Robux shops.
2. **Roblox exploits, hacks & ToS-violating tooling**:
   - Redact Roblox exploit/executor downloads, DLL injectors, account-hacking/password-guessing guides, stolen/hacked place dumps, clothing template stealers, FE exploit scripts, mod APKs, and leaked game packs.
3. **Inappropriate / NSFW content**:
   - Drop or redact any NSFW, offensive, or inappropriate search queries, URLs, or titles immediately — never surface them in Markdown reports, JSON archives, UI tables, commit messages, PRs, or comments.
4. **Bypassed Roblox Audio Asset IDs**:
   - Preserve verified public pre-2022 Roblox Audio Asset IDs, but keep modern Creator Store bypassed audio IDs redacted (`Bypassed audio (ID redacted)`) for moderation and anti-spam compliance.

When keeping a chronological timestamp slot for a censored timeline entry in `assets/roblox-timeline-full.json`, strip `url` to `""`, set `"redacted": true`, and replace `text` with a neutral category label (e.g., `[Redacted — Free Robux / Scam Query]` or `[Redacted — Roblox Exploit / Hack Query]`).

---

## 3. Immutable Files & Read-Only External Data

- **`ORIGINAL.html`** is the untouched historical source snapshot — **never modify it**.
- Any external personal backup / Google Takeout directories outside this repo must remain **strictly read-only**.
- Do not stage or commit temporary/untracked export scratch files (e.g., `export_*.txt`).

---

## 4. Mandatory Pre-Commit / Pre-PR / Pre-Comment Audit Gate

Before running `git commit`, `git push`, `gh pr create`, `gh pr edit`, `gh pr comment`, or `gh issue comment`:

1. **Rebuild generated artifacts**:
   ```bash
   node scripts/build-reconstructed-pages.mjs
   npm run build
   ```
2. **Run the full automated verification suite** (Node unit/privacy checks + Playwright E2E browser tests):
   ```bash
   npm test
   ```
3. **Scan staged diffs, commit messages, AND PR/comment text** for:
   - Email addresses (`@` + domain) or personal account prefixes
   - Local filesystem paths (`Users\`, `OneDrive`, etc.)
   - Uncensored free Robux scams, Roblox exploit/hack links, third-party Robux shops, or inappropriate/NSFW strings
   - Unintended files (`git status --short`)
4. **Clean PR history if sensitive content was ever committed to an unmerged PR branch**:
   - Squash/rewrite unmerged feature branches before merging so sensitive strings never land in `master`.
