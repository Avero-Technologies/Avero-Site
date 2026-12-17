# Avero website source

The public site is static HTML generated from this folder into `../public/`.

```bash
cd site-src
node site/build.mjs            # writes ./dist
cp -r dist/. ../public/        # publish into the Next.js app
```

- `content/`: company, services, solutions, industries and blog posts (Markdown).
- `site/`: the generator (`build.mjs`), templates, CSS and JS.
- `DESIGN-BRIEF.md`: the art direction ("BASTION").

