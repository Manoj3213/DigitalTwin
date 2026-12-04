import crypto from 'node:crypto';
import type { FarmerProfile } from '../shared/types.ts';

interface StoredFarmerRecord extends FarmerProfile {
  passwordHash?: string;
  passwordSalt?: string;
  createdAt: string;
}

interface PendingOtpRecord {
  salt: string;
  hashHex: string;
  expiresAt: number;
  attempts: number;
  name?: string;
  village?: string;
}

interface OtpChallengePayload {
  mobile: string;
  salt: string;
  hashHex: string;
  exp: number;
  name?: string;
  village?: string;
}

interface TokenPayload extends FarmerProfile {
  iat: number;
  exp: number;
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_OTP_ATTEMPTS = 5;

// Ephemeral fallback secret per process when SESSION_SECRET env var is unset
const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_FALLBACK_SECRET;
}

export function normalizeMobileNumber(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (digits.length < 10 || digits.length > 15) {
    return null;
  }
  return digits;
}

async function tryDeliverSmsOtp(mobile: string, otp: string): Promise<boolean> {
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioFrom = process.env.TWILIO_FROM_NUMBER;

  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const to = mobile.startsWith('+') ? mobile : `+91${mobile}`;
      const body = new URLSearchParams({
        To: to,
        From: twilioFrom,
        Body: `Your AgriDew Digital Twin verification code is ${otp}. Valid for 5 minutes.`,
      });
      const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body.toString(),
        }
      );
      if (res.ok) return true;
    } catch {
      // Fall back to on-screen OTP preview if SMS gateway fails
    }
  }

  const fast2SmsKey = process.env.FAST2SMS_API_KEY;
  if (fast2SmsKey && mobile.length === 10) {
    try {
      const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
        method: 'POST',
        headers: {
          authorization: fast2SmsKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          route: 'otp',
          variables_values: otp,
          numbers: mobile,
        }),
      });
      if (res.ok) return true;
    } catch {
      // Fall back to on-screen OTP preview
    }
  }

  return false;
}

export class FarmerAuthService {
  private farmersByMobile = new Map<string, StoredFarmerRecord>();
  private pendingOtps = new Map<string, PendingOtpRecord>();
  private revokedTokenHashes = new Set<string>();

  private signPayload(payload: object): string {
    const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(payloadB64)
      .digest('base64url');
    return `${payloadB64}.${sig}`;
  }

  private verifySignedPayload<T>(token: unknown): T | null {
    if (typeof token !== 'string' || !token.includes('.')) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payloadB64, sigB64] = parts;

    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(payloadB64)
      .digest('base64url');

    const a = Buffer.from(sigB64, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    try {
      return JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as T;
    } catch {
      return null;
    }
  }

  private signToken(farmer: FarmerProfile): string {
    const now = Date.now();
    const payload: TokenPayload = {
      ...farmer,
      iat: now,
      exp: now + SESSION_TTL_MS,
    };
    return this.signPayload(payload);
  }

  verifyBearerHeader(authHeader: unknown): FarmerProfile | null {
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    const token = authHeader.slice(7).trim();
    return this.verifyToken(token);
  }

  verifyToken(token: string): FarmerProfile | null {
    if (!token || !token.includes('.')) return null;
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    if (this.revokedTokenHashes.has(tokenHash)) return null;

    const parsed = this.verifySignedPayload<TokenPayload>(token);
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return {
      id: parsed.id,
      name: parsed.name,
      mobile: parsed.mobile,
      village: parsed.village,
      authMethod: parsed.authMethod,
    };
  }

  revokeToken(authHeader: unknown) {
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) return;
    const token = authHeader.slice(7).trim();
    if (!token) return;
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    this.revokedTokenHashes.add(tokenHash);
  }

  async requestOtp(input: { mobile?: unknown; name?: unknown; village?: unknown }): Promise<
    | {
        ok: true;
        mobile: string;
        expiresInSec: number;
        smsDelivered: boolean;
        demoOtpPreview?: string;
        challengeToken: string;
      }
    | { ok: false; status: number; error: string }
  > {
    const mobile = normalizeMobileNumber(input.mobile);
    if (!mobile) {
      return {
        ok: false,
        status: 400,
        error: 'Enter a valid 10-digit mobile number.',
      };
    }

    const cleanName =
      typeof input.name === 'string' && input.name.trim().length > 0
        ? input.name.trim().slice(0, 60)
        : undefined;
    const cleanVillage =
      typeof input.village === 'string' && input.village.trim().length > 0
        ? input.village.trim().slice(0, 80)
        : undefined;

    const otp = crypto.randomInt(100000, 1000000).toString();
    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = crypto.createHash('sha256').update(`${salt}:${otp}`).digest('hex');
    const expiresAt = Date.now() + OTP_TTL_MS;

    this.pendingOtps.set(mobile, {
      salt,
      hashHex,
      expiresAt,
      attempts: 0,
      name: cleanName,
      village: cleanVillage,
    });

    const challengeToken = this.signPayload({
      mobile,
      salt,
      hashHex,
      exp: expiresAt,
      name: cleanName,
      village: cleanVillage,
    } satisfies OtpChallengePayload);

    const smsDelivered = await tryDeliverSmsOtp(mobile, otp);

    return {
      ok: true,
      mobile,
      expiresInSec: Math.round(OTP_TTL_MS / 1000),
      smsDelivered,
      ...(smsDelivered ? {} : { demoOtpPreview: otp }),
      challengeToken,
    };
  }

  verifyOtp(input: {
    mobile?: unknown;
    otp?: unknown;
    name?: unknown;
    village?: unknown;
    challengeToken?: unknown;
  }):
    | { ok: true; token: string; farmer: FarmerProfile }
    | { ok: false; status: number; error: string } {
    const mobile = normalizeMobileNumber(input.mobile);
    if (!mobile) {
      return { ok: false, status: 400, error: 'Invalid mobile number.' };
    }

    const rawOtp = typeof input.otp === 'string' ? input.otp.replace(/\D/g, '') : '';
    if (rawOtp.length !== 6) {
      return { ok: false, status: 400, error: 'Enter the 6-digit OTP code.' };
    }

    let pending = this.pendingOtps.get(mobile);
    let fallbackName = pending?.name;
    let fallbackVillage = pending?.village;

    if (!pending && input.challengeToken) {
      const challenge = this.verifySignedPayload<OtpChallengePayload>(input.challengeToken);
      if (challenge && challenge.mobile === mobile && Date.now() <= challenge.exp) {
        pending = {
          salt: challenge.salt,
          hashHex: challenge.hashHex,
          expiresAt: challenge.exp,
          attempts: 0,
          name: challenge.name,
          village: challenge.village,
        };
        fallbackName = challenge.name;
        fallbackVillage = challenge.village;
      }
    }

    if (!pending) {
      return {
        ok: false,
        status: 401,
        error: 'No active OTP found for this mobile. Please request a new OTP.',
      };
    }

    if (Date.now() > pending.expiresAt) {
      this.pendingOtps.delete(mobile);
      return {
        ok: false,
        status: 401,
        error: 'OTP expired. Please request a fresh OTP.',
      };
    }

    if (pending.attempts >= MAX_OTP_ATTEMPTS) {
      this.pendingOtps.delete(mobile);
      return {
        ok: false,
        status: 429,
        error: 'Too many invalid OTP attempts. Please request a new OTP.',
      };
    }

    pending.attempts += 1;

    const candidateHex = crypto
      .createHash('sha256')
      .update(`${pending.salt}:${rawOtp}`)
      .digest('hex');
    const a = Buffer.from(candidateHex, 'hex');
    const b = Buffer.from(pending.hashHex, 'hex');

    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false, status: 401, error: 'Incorrect OTP. Please try again.' };
    }

    this.pendingOtps.delete(mobile);

    const existing = this.farmersByMobile.get(mobile);
    const chosenName =
      (typeof input.name === 'string' && input.name.trim()) ||
      fallbackName ||
      existing?.name ||
      `Farmer ${mobile.slice(-4)}`;
    const chosenVillage =
      (typeof input.village === 'string' && input.village.trim()) ||
      fallbackVillage ||
      existing?.village;

    const record: StoredFarmerRecord = {
      id: existing?.id || `farmer_${mobile}`,
      name: chosenName.slice(0, 60),
      mobile,
      village: chosenVillage?.slice(0, 80),
      authMethod: 'otp',
      passwordHash: existing?.passwordHash,
      passwordSalt: existing?.passwordSalt,
      createdAt: existing?.createdAt || new Date().toISOString(),
    };
    this.farmersByMobile.set(mobile, record);

    const farmer: FarmerProfile = {
      id: record.id,
      name: record.name,
      mobile: record.mobile,
      village: record.village,
      authMethod: 'otp',
    };
    return {
      ok: true,
      token: this.signToken(farmer),
      farmer,
    };
  }

  registerWithPassword(input: {
    mobile?: unknown;
    password?: unknown;
    name?: unknown;
    village?: unknown;
  }):
    | { ok: true; token: string; farmer: FarmerProfile }
    | { ok: false; status: number; error: string } {
    const mobile = normalizeMobileNumber(input.mobile);
    if (!mobile) {
      return { ok: false, status: 400, error: 'Enter a valid 10-digit mobile number.' };
    }

    const password = typeof input.password === 'string' ? input.password : '';
    if (password.length < 6 || password.length > 128) {
      return {
        ok: false,
        status: 400,
        error: 'Password must be between 6 and 128 characters.',
      };
    }

    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (name.length < 2) {
      return { ok: false, status: 400, error: 'Please enter the farmer name.' };
    }

    const existing = this.farmersByMobile.get(mobile);
    if (existing?.passwordHash) {
      return {
        ok: false,
        status: 409,
        error: 'This mobile number already has a password account. Please sign in.',
      };
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hashHex = crypto.scryptSync(password, salt, 64).toString('hex');
    const cleanVillage =
      typeof input.village === 'string' && input.village.trim().length > 0
        ? input.village.trim().slice(0, 80)
        : existing?.village;

    const record: StoredFarmerRecord = {
      id: existing?.id || `farmer_${mobile}`,
      name: name.slice(0, 60),
      mobile,
      village: cleanVillage,
      authMethod: 'password',
      passwordHash: hashHex,
      passwordSalt: salt,
      createdAt: existing?.createdAt || new Date().toISOString(),
    };
    this.farmersByMobile.set(mobile, record);

    const farmer: FarmerProfile = {
      id: record.id,
      name: record.name,
      mobile: record.mobile,
      village: record.village,
      authMethod: 'password',
    };

    return {
      ok: true,
      token: this.signToken(farmer),
      farmer,
    };
  }

  loginWithPassword(input: { mobile?: unknown; password?: unknown }):
    | { ok: true; token: string; farmer: FarmerProfile }
    | { ok: false; status: number; error: string } {
    const mobile = normalizeMobileNumber(input.mobile);
    if (!mobile) {
      return { ok: false, status: 400, error: 'Enter a valid 10-digit mobile number.' };
    }

    const password = typeof input.password === 'string' ? input.password : '';
    if (!password) {
      return { ok: false, status: 400, error: 'Password is required.' };
    }

    const record = this.farmersByMobile.get(mobile);
    if (!record || !record.passwordHash || !record.passwordSalt) {
      return {
        ok: false,
        status: 401,
        error: 'Account not found or no password set. Register first or sign in with OTP.',
      };
    }

    const derived = crypto.scryptSync(password, record.passwordSalt, 64);
    const stored = Buffer.from(record.passwordHash, 'hex');
    if (derived.length !== stored.length || !crypto.timingSafeEqual(derived, stored)) {
      return { ok: false, status: 401, error: 'Incorrect mobile number or password.' };
    }

    const farmer: FarmerProfile = {
      id: record.id,
      name: record.name,
      mobile: record.mobile,
      village: record.village,
      authMethod: 'password',
    };

    return {
      ok: true,
      token: this.signToken(farmer),
      farmer,
    };
  }
}
