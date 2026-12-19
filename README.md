# Seat Sniper

A bookmarklet that waits for a seat in a full course section on the PSUT registration portal and registers it the moment one opens.

**Use it:** open the GitHub Pages site for this repo, drag the **🎯 Seat Sniper** button to your bookmarks bar, then click it on the PSUT Registration page.

## How it works

1. You enter a course number and a section. Leave the section blank to take **any** section.
2. It loads a hidden copy of the Registration page and runs the portal's own **Search** every few seconds (3 s minimum).
3. When registered students drop below capacity, it clicks **Add Course** for that section. In any-section mode, if the portal refuses a section (a clash, for example), it tries the other open ones and retries the refused one after a minute.
4. It stops once the course shows up under **Courses registered**.

## Notes

- Works in desktop browsers only. Keep the tab open and the computer awake (`caffeinate -dimsu` on macOS).
- The portal still checks clashes, credit limits and prerequisites as usual.
- Unofficial and not affiliated with PSUT. Use at your own risk.

## Development

Edit `watcher.js`, then run `node build.js` to regenerate `index.html`.
