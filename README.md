# Knowledge Base

**Read it as a site → [heavye.github.io/Knowledge_Base](https://heavye.github.io/Knowledge_Base)**

Engineering writeups from things I've actually shipped — not tutorials assembled from
documentation.

Every guide comes out of production code: what the flow is, why it was chosen over the obvious
alternative, the exact steps to rebuild it, and the bugs that only show up once real users
arrive. Written so someone outside my codebase can follow along.

## Guides

| Guide | What it covers | Stack |
|---|---|---|
| [Telegram bot login](./guides/telegram-bot-login.md) | Passwordless sign-in via a Telegram bot: deep link → contact share → webhook → polling. Yields a **verified phone number**, which the Telegram Login Widget can't. Works in Expo Go with no native module. | Express 5 · Prisma · Postgres · Next.js · Expo |
| [Context as a build artifact](./guides/context-as-a-build-artifact.md) | Working with AI coding agents over months: four maintained artifacts with different lifetimes, a session handover protocol, chokepoint doctrine, and gates that make "done" mean something. Includes [templates](./templates). | Any codebase · Claude Code, Cursor, Copilot |

## The shape of a guide

Ordered for someone building, not browsing:

1. **Why this approach** — the trade-off against the obvious alternative, in a table
2. **The mechanism** — a sequence diagram; who talks to whom, in what order
3. **Reference layout** — which files exist and what each one owns
4. **Build it** — numbered steps, real code, no pseudocode
5. **Testing locally** — including the one debugging command that actually helps
6. **Ship checklist** — security and correctness items cheap to add, expensive to omit
7. **Limits** — where the approach doesn't fit, stated plainly

Diagrams are [Mermaid](https://mermaid.js.org/) fences, so they render both on GitHub and on
the site. No credentials, hostnames, or infrastructure details appear in any guide; real-world
identifiers are replaced with placeholders.

## Running the site locally

The site is plain [Jekyll](https://jekyllrb.com/) on GitHub Pages — it builds on push, with no
CI to maintain. To preview changes before pushing:

```bash
bundle exec jekyll serve      # → http://localhost:4000/Knowledge_Base/
```

Adding a guide means adding one file: `guides/your-topic.md` with front matter
(`title`, `subtitle`, `permalink`, `updated`, `tags`, `stack`, `mermaid: true`). It joins the
index and the search corpus automatically.

## Contributing

Found something wrong, or hit a case a guide doesn't cover?
[Open an issue](https://github.com/heavye/Knowledge_Base/issues) — corrections and gaps are the
most useful thing anyone can send.

## License

[MIT](./LICENSE) — copy the code, adapt the prose, no attribution required.
