# Link Google, password and email codes to one account

Players should be able to sign in without a Google account or a memorized password. Support Google Identity Services, a verified email address with a password, and single-use email codes through Resend. Keep these methods on the same account so a change of sign-in method cannot create a second player or establish membership.

## Consequences

Use the verified Google identity for Google sign-in. A matching email address alone cannot link Google to an existing member. An already signed-in member links the matching identity from Profile. A verified email change clears the previous Google link and password, and updating sign-in methods ends existing sessions.

Email codes are tied to their purpose. A password reset requires a verified code. Restrict sending to the dedicated Pickup Five subdomain, leave the parent domain’s mail setup alone and use separate sending-only keys and Google clients for staging and production. Provider failures and sending quotas make alternative sign-in methods important.

See [provider setup and limits](../pickup-five-release.md#google-and-resend) and [authentication](../../server/member-auth.ts).
