# Homepage

Open the [standalone cover](index.html) directly to see the fallback. From the repository root, run `npm run dev -w home` to include the local D1 message. The [cover handler](server/cover.js) inserts the message as plain text. Without a binding or a message, the original HTML still works.

## Production D1

The `env.production` section in `wrangler.jsonc` binds `DB` to the `banjitino` database. Sign in with `npx wrangler login` before reading the live message.

```sh
npx wrangler d1 execute DB --env production --remote --command "SELECT message FROM cover WHERE id = 1"
```

To apply pending migrations, run `npx wrangler d1 migrations apply DB --env production --remote`.

To change the live message after setup, update the row with `id = 1` in the `cover` table. Keep the fallback in `index.html` up to date too.
