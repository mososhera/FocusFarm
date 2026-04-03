# FocusFarm — Claude Instructions

## Git & GitHub

- After completing any meaningful unit of work (new feature, bug fix, refactor, asset additions), create a commit with a clear, descriptive message.
- Push commits to `origin/main` on GitHub (`git@github.com:mososhera/FocusFarm.git`) regularly — at minimum after every commit, or after a logical group of related commits.
- Never let more than a few related changes accumulate without committing and pushing.

## Branches

- `main` — active development branch. All work happens here.
- `prod` — production branch used for GitHub Pages deployment. Merge `main` into `prod` when a stable set of changes is ready to ship. Never commit directly to `prod`; always merge from `main`.
- To deploy: `git checkout prod && git merge main && git push origin prod && git checkout main`
