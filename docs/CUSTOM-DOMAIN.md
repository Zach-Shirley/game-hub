# Custom domain: steps for when you buy one

The hub runs at https://foundry-arcade.vercel.app today. These steps point a domain you buy at it. Nothing here costs money except the domain itself.

Below, `example.com` stands for your domain. Do it in this order.

## 1. Add the domain in Vercel

1. Open vercel.com → team **zach-shirleys-projects** → project **foundry-arcade** (repo `game-hub`) → **Settings → Domains**.
2. Type `example.com` and click **Add**. When Vercel asks, choose to also add `www.example.com` and **redirect www to example.com** (or the other way round if you prefer www).
3. Vercel now shows the DNS records it wants. Leave this tab open.

## 2. Add the DNS records at your registrar

Log in where you bought the domain (Cloudflare, Namecheap, Porkbun, Squarespace…), open the domain's **DNS** settings, delete any existing parking records for `@` and `www`, then add:

| Type | Name / Host | Value | TTL |
| --- | --- | --- | --- |
| `A` | `@` | `76.76.21.21` | Auto / 3600 |
| `CNAME` | `www` | `cname.vercel-dns.com` | Auto / 3600 |

If Vercel's Domains page shows a different value (it sometimes gives a project-specific CNAME such as `xxxx.vercel-dns-017.com`), **use what Vercel shows**; it wins over this table.

On Cloudflare, set both records to **DNS only** (grey cloud), not proxied, or Vercel can't issue the certificate.

Alternative: instead of the two records, change the domain's nameservers to `ns1.vercel-dns.com` and `ns2.vercel-dns.com`, and Vercel manages all DNS. Simpler, but then email records and anything else must be added in Vercel too.

## 3. Wait and check

- Vercel's Domains page turns green ("Valid Configuration") within minutes to a few hours. HTTPS certificates are automatic.
- Open `https://example.com` and `https://www.example.com`; the second should redirect.

## 4. Tell the agent

After it's green, the hub needs two small updates (a chat can do them):

- `og:image` and the README link use the new domain.
- The PWA keeps working, but anyone who installed the `vercel.app` version has a separate app; they can uninstall it and install from the new domain. The `vercel.app` address keeps working, so nothing breaks.

## Optional later: game subdomains

Each game can get `firelight.example.com` and so on: in that game's Vercel project → Domains → add `firelight.example.com`, then add a `CNAME` record `firelight` → `cname.vercel-dns.com` at the registrar. Then update its `url` in the hub's `games.json`.
