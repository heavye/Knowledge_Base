# Knowledge Base

Engineering writeups from things I've actually shipped — not tutorials copied from docs.

Every guide here comes out of production code: what the flow is, why it was chosen over the
obvious alternative, the exact steps to rebuild it, and the bugs that only show up once real
users hit it. Written so someone outside my codebase can follow along.

## Guides

| Guide | What it covers | Stack |
|---|---|---|
| [Telegram bot login](./guides/telegram-bot-login.md) | Passwordless sign-in via a Telegram bot: deep link → contact share → webhook → polling. Yields a **verified phone number**, which the Telegram Login Widget can't. Works in Expo Go with no native module. | Express 5 · Prisma · Postgres · Next.js · Expo |

## Conventions

Each guide follows the same shape, because that's the order you need things in when you're
building rather than browsing:

1. **Why this approach** — the trade-off against the obvious alternative, in a table
2. **The mechanism** — a sequence diagram; who talks to whom, in what order
3. **Reference layout** — which files exist and what each one owns
4. **Build it** — numbered steps, real code, no pseudocode
5. **Testing locally** — including the one debugging command that actually helps
6. **Ship checklist** — the security and correctness items that are cheap to add and expensive to omit
7. **Limits** — where the approach doesn't fit, stated honestly

Diagrams are [Mermaid](https://mermaid.js.org/) fences so they render on GitHub.

No credentials, tokens, hostnames, or internal infrastructure details appear in any guide.
Real-world identifiers are replaced with `yourapp` placeholders.

## Contributing

Found something wrong, or hit a case a guide doesn't cover? Open an issue — corrections and
gaps are the most useful thing anyone can send.

## License

[MIT](./LICENSE) — copy the code, adapt the prose, no attribution required.
