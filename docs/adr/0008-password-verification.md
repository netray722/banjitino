# Split password processing between the browser and the Worker

Running the full password derivation on the server exceeded the Workers Free CPU budget in staging. Derive a versioned key in the browser using the normalized email and password, then verify it on the Worker using an independent server secret and a per-account salt. In the 70-game staging test, password sign-ins used 3–4 ms of Worker CPU without enabling billing.

## Consequences

Treat the browser-derived key as a password equivalent. Send it only over a protected connection and never log request bodies. The browser checks the minimum password length. The server can validate the derived key’s format but cannot verify the original password length.

Changing the normalized email changes the input to derivation. A member changing email must set a new password or use another verified method. Losing the server secret also affects password verification and pending codes.

See the [versioned password procedure](../pickup-five-release.md#password-handling), [browser derivation](../../src/app/membership/password-key.ts) and [server verification](../../server/member-auth.ts).
