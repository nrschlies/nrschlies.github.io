# nrschlies.github.io

Personal site: bio, paper reviews, and (eventually) projects and simulations.
React + Vite, deployed to GitHub Pages by `.github/workflows/github-pages.yml` on push to `main`.

```
npm install
npm run dev
```

Paper metadata lives in `src/data/readingList.json`; review bodies are in
`public/review-content/review{id}.json` and are typeset with MathJax at runtime.

## Author accounts

The in-browser editor has no sign-up. Accounts are registered locally:

```
npm run users -- add <username>     # prompts for a GitHub token and password
npm run users -- remove <username>
npm run users -- list
```

Each account stores that author's fine-grained GitHub token (access to this repo
only, Contents: read and write) encrypted under their password in
`src/author/users.json`. Commit and push that file to apply changes.
