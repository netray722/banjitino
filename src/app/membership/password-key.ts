// This value is a password equivalent. Send it only over HTTPS and never persist it.
export async function passwordKey(email: string, password: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations: 600_000,
      salt: encoder.encode('pickup-five:v1:' + email.trim().toLowerCase()),
    },
    key,
    256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
