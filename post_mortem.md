# Post-Mortem: MyTrip Chatbot Glassmorphism Iteration

## Summary
The goal was to unify the chatbot's glassmorphic styling, add a background preview, and make it easy to remix colors/transparency. Styling work completed, but deployment stalled because Git pushes to the new MyTrip repo started failing (HTTP 403). We lost time trying to push with the old account (`voyageport`) even though the upstream changed ownership.

## Timeline & Issues
| Time | Event |
| --- | --- |
| T0 | Finished transparency tweaks (20% → 50% → 75%), background image wiring, and documentation. |
| T0+ | Added logic to strip the microphone button when voice is disabled. |
| T0+ | Attempted to commit/push, but `git status` already clean—prior commit existed locally. |
| T0+ | First `git push origin new-design` returned 403: `Permission denied to voyageport`. |
| T0+ | Multiple retries (credential reject, remote URL edits) failed because Git kept authenticating as `voyageport`, which no longer has access to `MyTrip-ai/react-chatbotify-design`. |
| T0+ | Frustration escalated; no code loss, but deploy blocked. |

## Mistakes & Root Causes
1. **Leaving voice button removal only in theme settings initially** – microphone still appeared because defaults re-added it. Fix: add post-merge guard in `parseConfig`.  
   *Prevention:* follow config flow end-to-end when removing UI elements; add regression tests for settings merges.

2. **Git remote/auth confusion** – once the upstream moved from `voyageport/react-chatbotify` to `MyTrip-ai/react-chatbotify-design`, pushes started failing, but logs still claimed "denied to voyageport".  
   *Root cause:* credential cache still stored the old voyageport token, and the new repo doesn’t grant that account access.  
   *Prevention:* whenever an org migration happens, immediately update remotes and confirm authentication using the correct account or PAT. Keep per-repo credential helpers rather than global cached credentials.

3. **Incomplete communication about pushes** – we kept trying pushes without verifying who actually owns the target repo.  
   *Prevention:* add a short checklist before pushing:
   - `git remote -v` → ensure URL matches expected repo.
   - `git config credential.helper` → confirm no stale credentials.
   - Use `GIT_TRACE=1` once to confirm which username Git uses during auth.

## Lessons Learned / Action Items
1. **Settings hygiene** – Write unit tests around `parseConfig` and `DefaultSettings` to ensure toggling `voice.disabled` removes `VOICE_MESSAGE_BUTTON`. 
2. **Credential management** – switch to SSH keys or PATs stored via `gh auth login` rather than anonymous HTTPS tokens. Document the exact steps in README. 
3. **Ownership changes** – when repos migrate orgs, run `git remote set-url` and push a trivial commit to confirm access before major work. 
4. **Fallback publishing** – keep a documented fallback (zip archive, patch file) for handing off code when GitHub push fails.

## Current Status
- Codebase contains all requested styling changes and `developer_guide.md`. 
- Local branch `new-design` holds commit `140cde4`, but it is not on GitHub due to access issues. 
- Manual upload via web or granting the proper GitHub account access are the remaining steps to publish.
