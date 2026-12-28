# tools

Simple web tools I'd otherwise have to use with ads or a paywall: https://tools.saltymermaid.dev

- **[Word Picker](https://tools.saltymermaid.dev/words/)**: shows random words in batches, collects the
  ones you like, and builds a memorable password from them. Everything runs in the browser.

## How it works

Served as a static-assets Cloudflare
Worker (no script), like `play`. No build step, backend, secrets or sign-in, so nothing personal goes here.

    index.html          launcher
    site.css            shared look (Motor Court, from LifeOS)
    _headers            security headers; the CSP blocks pages from sending data anywhere
    words/              Word Picker
      words.js          49,000 words tagged by commonness and part of speech (generated)
      LICENSES.txt      notices for the word sources, which must ship with the list
    scripts/build_words.py   rebuilds words.js; its docstring says how to fetch the sources

Scripts and styles must be separate files: the CSP blocks inline ones.

Word Picker uses `crypto.getRandomValues`, and saves only its settings in localStorage (`words:settings`),
never a word or password.

Preview: `python3 -m http.server 8091`. Deploy: `npx wrangler@4 deploy`.

## License

[MIT](LICENSE), except the word list (`words/LICENSES.txt`) and the fonts (`fonts/LICENSE-*.txt`), which keep
their own licenses.
