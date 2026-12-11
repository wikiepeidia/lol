# CLAUDE.md — Claude Code Instructions

Follow all rules in [AGENTS.md](./AGENTS.md) as the canonical policy for this repository.

## Non-Negotiable Privacy & Pre-GitHub Rules

1. **No PII or email account leakage**: Never excavate, commit, or mention email addresses, personal email account handles/prefixes, real names, birthdates, student IDs, personal social media URLs, or local Windows/OneDrive paths in tracked files, tests, commit messages, PR descriptions, or GitHub comments. Anonymize multi-account data sources as `Account #1`..`Account #4`.
2. **No sussy / ToS-violating / inappropriate content**: Never publish uncensored Free Robux scams, third-party Robux shops, Roblox exploits/executors/DLL injectors/hacks/account-hacking/stolen-place links, NSFW/inappropriate queries, or raw Asset IDs of modern bypassed Roblox audios (`Bypassed audio (ID redacted)`).
3. **Skip private services**: Never dig into `Gmail`, `Drive`, `Maps`, `Assistant`, `Ads`, `Analytics`, `Takeout`, or unrelated school/personal files. External archive folders are strictly read-only.
4. **Keep `ORIGINAL.html` untouched**: Only modify generator scripts, reconstructed pages, and sanitized archive outputs.
5. **Mandatory verification before any Git/GitHub action**:
   - Run `npm run build && npm test` (both Node unit/privacy tests and Playwright E2E tests must pass 100%).
   - Audit staged diffs, commit messages, and PR/comment bodies for emails, PII, local paths, and sensitive/inappropriate terms before pushing, creating/editing PRs, or posting comments.
