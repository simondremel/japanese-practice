# 日本語 Practice

A small web app for practicing the Japanese words and sentences from the Duolingo units you've unlocked. It installs to your phone's home screen and works offline.

**Live:** https://simondremel.github.io/japanese-practice/

## Modes

- **English → Japanese.** You see an English sentence and type it in Japanese with your phone's hiragana keyboard. Punctuation and spacing are ignored. Katakana words typed in hiragana count as correct, with a reminder. The app explains two common slips: writing わ for the particle は, and letting the keyboard convert to kanji. Hints show the words in the sentence, then the romaji. Missed sentences come back once at the end of the session, and sentences you often miss show up more often.

- **Hiragana.** You see a romanized syllable (ka, shi, kya…) and type the hiragana. Pick which rows of the chart to drill: basic, dakuten (が, ぱ…) and combinations (きゃ…). A right answer moves on by itself. Typing katakana or romaji is pointed out, and same-sound spellings (じ/ぢ, ず/づ, お/を) are accepted with a note.

Modes live in `src/modes/`.

## Updating the course data

`data/course.json` holds the words, key phrases and grammar tips for your unlocked units. To refresh it after unlocking more units:

1. Sign in at duolingo.com in a desktop browser.
2. Open DevTools → Application → Cookies → `https://www.duolingo.com` and copy the `jwt_token` value.
3. Run:

   ```sh
   DUOLINGO_JWT='eyJ…' npm run sync
   # or: npm run sync -- --token-file ~/duolingo.jwt
   # add --all-in-section to include every unit of your current section
   ```

4. Commit `data/course.json`, push, and run `npm run deploy`.

The script sends only read requests and never saves the token. The output contains course content only, with no user ID, XP or progress. The token gives full access to your Duolingo account, so keep it out of the repo. `.gitignore` already excludes `*.jwt`, `jwt*.txt` and `.env`.

## Development

```sh
npm install
npm run dev     # local dev server
npm test        # unit + component tests
npm run build   # production build in dist/
npm run deploy  # test, build and publish dist/ to the gh-pages branch
```

Built with Vite, React and TypeScript. Progress is stored per device in `localStorage`.

## Note on content

The sentences, vocabulary and grammar tips in `data/course.json` come from Duolingo's Japanese course. They're here for personal study only. This project isn't affiliated with Duolingo.
