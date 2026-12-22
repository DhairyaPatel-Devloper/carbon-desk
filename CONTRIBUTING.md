# How we work in this repo

1. **Issue first.** Every change starts from an issue. The roadmap issue lists them in order.
2. **Branch.** One branch per issue, named `area/<issue-number>-short-name`.
3. **Pull request.** Open a pull request that says `Closes #<issue-number>`. Never commit to `main`.
4. **Green before merge.** Tests and lint must pass. Small, routine pull requests are merged once green.
   Anything that needs a real test on the Atlassian site waits for Dhairya.
5. **Commits.** Written under Dhairya Patel's name only. No other author, co-author or tool credit lines.
6. **No secrets.** Tokens live only in GitHub Actions secrets. Never in code, issues, commits or chat.
7. **No video or audio.** Images are limited to a few compressed screenshots in `docs/images/`, each
   under 250 KB, and the SVG diagrams in `site/assets/diagrams/`.
8. **No invented numbers.** Every figure comes from an official file listed in `docs/SOURCES.md`
   or is entered by the user and labelled as theirs.
