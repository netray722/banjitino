import { createRemoteJWKSet, jwtVerify } from 'jose';
import { z } from 'zod';
import { requireRule } from '../domain/scorebook/box-score';
import type { Context, MemberRow, Transaction } from './member.types';
import { accessDigest } from './organizer-access';
import { changeSession, response } from './member-session';
import { guarded } from './member-store';
import { isAssignableRole } from '../domain/organizer/authorize';

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const emailSchema = z
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());
const loginSchema = z.object({
  type: z.enum(['sendCode', 'signIn', 'linkAccount']),
  email: emailSchema.optional(),
  password: z.never().optional(),
  passwordKey: z
    .string()
    .regex(/^[A-Za-z0-9+/]{43}=$/)
    .optional(),
  code: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
  google: z.string().max(5000).optional(),
  invite: z.uuid().optional(),
  purpose: z.enum(['login', 'claim', 'reset', 'link']).default('login'),
});
const unavailable = 'Sign-in details were not accepted.';
const sent = 'If eligible, a code will arrive shortly. It expires in 10 minutes.';

export async function limit(c: Context, address: string, max: number) {
  const result = await c.db
    .prepare(
      `INSERT INTO court_attempts VALUES(?,1,?)
 ON CONFLICT(address) DO UPDATE SET attempts=CASE WHEN expires<=? THEN 1 ELSE attempts+1 END,
 expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING attempts`,
    )
    .bind(address, c.now + 300000, c.now, c.now)
    .first<number>('attempts');
  requireRule(result && result <= max, 'Too many attempts. Try again in five minutes.');
}
function pepper(c: Context) {
  requireRule(
    c.env.AUTH_PEPPER && c.env.AUTH_PEPPER.length >= 32,
    'Member authentication is not configured.',
  );
  return c.env.AUTH_PEPPER;
}
// The browser performs 600k PBKDF2 rounds. Bind the result to a server-only pepper
// and an independent random salt so a database record cannot be replayed as a login.
async function passwordHash(c: Context, passwordKey: string, salt: string = crypto.randomUUID()) {
  const enc = new TextEncoder();
  const secret = await crypto.subtle.importKey(
    'raw',
    enc.encode(pepper(c)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const key = await crypto.subtle.importKey(
    'raw',
    await crypto.subtle.sign('HMAC', secret, enc.encode(passwordKey)),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 10_000, salt: enc.encode(salt) },
    key,
    256,
  );
  return 'v1:' + salt + ':' + btoa(String.fromCharCode(...new Uint8Array(bits)));
}
function equal(a: string, b: string) {
  return crypto.subtle.timingSafeEqual(new TextEncoder().encode(a), new TextEncoder().encode(b));
}
async function sendCode(c: Context, email: string, address: string, purpose: string) {
  const { db, env, now } = c;
  requireRule(env.RESEND_API_KEY && env.EMAIL_FROM, 'Email delivery is not configured.');
  await limit(c, 'mail:' + (await accessDigest(email)), 3);
  const count = await db
    .prepare(
      `INSERT INTO code_delivery VALUES(?,1) ON CONFLICT(day) DO UPDATE SET sent=sent+1 RETURNING sent`,
    )
    .bind(new Date(now).toISOString().slice(0, 10))
    .first<number>('sent');
  requireRule(count && count <= 100, 'Daily email limit reached. Use another sign-in method.');
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
  const digest = await accessDigest(pepper(c) + address + code);
  await db
    .prepare('INSERT OR REPLACE INTO verification VALUES(?,?,?,5,?)')
    .bind(address, digest, now + 600000, await accessDigest(email))
    .run();
  const title =
    purpose === 'reset'
      ? 'Reset your password'
      : purpose === 'login'
        ? 'Sign in to your league'
        : 'Verify your email';
  const mail = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + env.RESEND_API_KEY.trim(),
      'Content-Type': 'application/json',
      'User-Agent': 'PickupFive/1.0 (https://banjitino.com)',
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM.trim(),
      to: [email],
      subject: 'Pickup Five · ' + title,
      html: `<div style="max-width:420px;margin:auto;padding:32px;background:#131519;color:#fff;font:16px/1.55 Arial,sans-serif"><strong style="color:#ff783e">PICKUP FIVE</strong><h1 style="font-size:24px">${title}</h1><p>Enter this code to continue</p><div style="font:bold 36px monospace;letter-spacing:5px;color:#ff9159;user-select:all">${code}</div><p>Expires in 10 minutes. Never share this code.</p><small>If you did not request it, ignore this email.</small></div>`,
      text:
        title +
        ' · Your Pickup Five code is ' +
        code +
        '. It expires in 10 minutes. Never share this code. If you did not request it, ignore this email.',
    }),
  }).catch(() => null);
  if (!mail?.ok) {
    // Provider messages can contain recipient or sender details. Log only the status.
    console.warn('Pickup Five email delivery failed', mail?.status ?? 'network');
    await db
      .prepare('DELETE FROM verification WHERE address=? AND digest=?')
      .bind(address, digest)
      .run();
    throw Error('Email delivery failed. Try again later.');
  }
}
async function verifyCode(c: Context, address: string, code: string) {
  const digest = await accessDigest(pepper(c) + address + code);
  const result = await c.db.batch([
    c.db
      .prepare('DELETE FROM verification WHERE address=? AND digest=? AND expires>? AND tries>0')
      .bind(address, digest, c.now),
    c.db.prepare('UPDATE verification SET tries=tries-1 WHERE address=? AND tries>0').bind(address),
  ]);
  requireRule(result[0].meta.changes === 1, 'Invalid or expired code.');
}
async function googleIdentity(c: Context, token: string) {
  requireRule(c.env.GOOGLE_CLIENT_ID, 'Google sign-in is not configured.');
  const result = await jwtVerify(token, googleKeys, {
    algorithms: ['RS256'],
    issuer: ['accounts.google.com', 'https://accounts.google.com'],
    audience: c.env.GOOGLE_CLIENT_ID,
    requiredClaims: ['sub', 'exp', 'iat'],
  }).catch(() => null);
  const p = result?.payload;
  requireRule(p?.sub && p['email_verified'] === true, unavailable);
  const email = emailSchema.parse(p['email']);
  requireRule(
    email.endsWith('@gmail.com') || p['hd'],
    'Use an email code for this Google account.',
  );
  return { sub: p.sub, email };
}
export async function invitation(c: Context, value: string) {
  const row = await c.db
    .prepare('SELECT player,role,recipient FROM invitations WHERE digest=? AND expires>?')
    .bind(await accessDigest(value), c.now)
    .first<{ player: number; role: string; recipient: string | null }>();
  if (!row) return null;
  const role = c.roles.find((r) => r.id === row.role);
  return role && isAssignableRole(role) ? { ...row, role } : null;
}
export async function authenticate(t: Transaction, raw: unknown) {
  const a = loginSchema.parse(raw);
  const { db, subject, now } = t;
  const link = a.purpose === 'link';
  const claim = a.purpose === 'claim';
  const reset = a.purpose === 'reset';
  requireRule(
    !link || (subject > 0 && t.role !== 'kiosk' && t.role !== 'public'),
    'Sign in to link an account.',
  );
  requireRule(a.type === 'sendCode' || link === (a.type === 'linkAccount'), unavailable);
  const invite = claim && a.invite ? await invitation(t, a.invite) : null;
  const profile = t.league.players.find((p) => p.id === invite?.player && !p.archived);
  requireRule(!claim || profile, 'Invitation has expired or was replaced.');
  const google = a.google ? await googleIdentity(t, a.google) : null;
  const email = google?.email ?? a.email;
  requireRule(email, 'Enter an email address.');
  const existing = await db
    .prepare('SELECT * FROM members WHERE email=?')
    .bind(email)
    .first<MemberRow>();
  if (t.lockdown && !t.owner) {
    requireRule(a.purpose === 'login', unavailable);
    if (a.type === 'sendCode' && existing?.role !== 'owner') return response({ message: sent });
  }
  if (invite?.recipient)
    requireRule(invite.recipient === (await accessDigest(email)), 'Use the invited email address.');
  const address = await accessDigest(
    [a.purpose, email, link ? subject : '', a.invite ?? ''].join('|'),
  );
  if (a.type === 'sendCode') {
    if (
      claim
        ? !existing
        : link
          ? !existing || existing.player === subject
          : existing?.status === 'claimed'
    )
      await sendCode(t, email, address, a.purpose);
    return response({ message: sent });
  }
  if (a.code) await verifyCode(t, address, a.code);
  requireRule(!google || (!a.code && !a.passwordKey && !reset), unavailable);
  if (claim || link || reset) {
    requireRule(google || a.code, unavailable);
    if (reset) requireRule(a.passwordKey, 'Enter a new password.');
    const password = a.passwordKey ? await passwordHash(t, a.passwordKey) : null;
    if (claim) {
      requireRule(profile && invite && !existing, 'This email is already linked. Sign in instead.');
      const preset = invite.role;
      const reclaim = !!(await db
        .prepare('SELECT player FROM unclaimed_history WHERE player=?')
        .bind(profile.id)
        .first());
      if (!reclaim) t.autoClaim = { player: profile.id, role: preset.id };
      guarded(
        t,
        'INSERT INTO members(player,email,google,password,status,role) SELECT ?,?,?,?,?,? WHERE ',
        profile.id,
        email,
        google?.sub ?? null,
        password,
        reclaim ? 'pending' : 'claimed',
        preset.id,
      );
      guarded(t, 'DELETE FROM invitations WHERE player=? AND ', profile.id);
      return {
        summary:
          (reclaim ? 'Requested reclaim for player ' : 'Verified first claim for player ') +
          profile.id +
          ' · ' +
          preset.name,
        reply: reclaim
          ? { pending: true, message: 'Returning account sent for owner review.' }
          : undefined,
      };
    }
    const target = link ? subject : existing?.player;
    requireRule(
      target &&
        (!existing || existing.player === target) &&
        (!reset || existing?.status === 'claimed'),
      unavailable,
    );
    if (link && google)
      requireRule(existing?.player === target, 'Link Google with your verified account email.');
    guarded(
      t,
      'UPDATE members SET email=?,password=COALESCE(?,CASE WHEN email=? THEN password END),google=CASE WHEN email<>? THEN NULL ELSE COALESCE(?,google) END WHERE player=? AND ',
      email,
      password,
      email,
      email,
      google?.sub ?? null,
      target,
    );
    guarded(t, 'DELETE FROM member_sessions WHERE player=? AND ', target);
    guarded(t, 'DELETE FROM verification WHERE recipient=? AND ', await accessDigest(email));
    if (link) {
      const old = await db
        .prepare('SELECT email FROM members WHERE player=?')
        .bind(subject)
        .first<string>('email');
      if (old && old !== email)
        guarded(t, 'DELETE FROM verification WHERE recipient=? AND ', await accessDigest(old));
    }
    return {
      summary: 'Updated sign-in methods for player ' + target,
      reply: { message: 'Account updated. Sign in again.' },
    };
  }
  const member = google
    ? await db.prepare('SELECT * FROM members WHERE google=?').bind(google.sub).first<MemberRow>()
    : existing;
  if (!google && !a.code) {
    requireRule(a.passwordKey, unavailable);
    const hash = await passwordHash(t, a.passwordKey, member?.password?.split(':')[1]);
    requireRule(member?.password?.startsWith('v1:') && equal(hash, member.password), unavailable);
  }
  requireRule(member && member.status !== 'suspended', unavailable);
  requireRule(!t.lockdown || member.role === 'owner', unavailable);
  if (member.status === 'pending')
    return response({ pending: true, message: 'Awaiting administrator approval.' });
  const effective =
    member.temporary && (!member.until_ms || member.until_ms > now)
      ? member.temporary
      : member.role;
  return startMemberSession(t, member.player, effective);
}

export function startMemberSession(c: Context, player: number, role: string) {
  return changeSession(c, player, role === 'player' ? 'player' : 'admin');
}
