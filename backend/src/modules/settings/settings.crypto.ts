import * as crypto from 'crypto';

export const MASKED_SECRET = '••••••••';

const ENCRYPTED_PREFIX = 'enc:v1:';
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const DEFAULT_FALLBACK_SECRET = 'nsbm-exam-erp-default-settings-key-change-in-prod';

function getEncryptionKey(): Buffer {
  const rawKey =
    process.env.SETTINGS_ENCRYPTION_KEY ||
    process.env.SESSION_SECRET ||
    DEFAULT_FALLBACK_SECRET;
  return crypto.createHash('sha256').update(rawKey, 'utf8').digest();
}

export function isEncryptedSecret(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(ENCRYPTED_PREFIX);
}

/**
 * Encrypts a plain-text secret using AES-256-GCM.
 * Returns empty string for empty input, or `enc:v1:<iv>:<tag>:<ciphertext>`.
 */
export function encryptSecret(plaintext: string): string {
  if (!plaintext) {
    return '';
  }
  if (isEncryptedSecret(plaintext)) {
    return plaintext;
  }

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${ENCRYPTED_PREFIX}${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Decrypts an AES-256-GCM encrypted secret produced by `encryptSecret`.
 */
export function decryptSecret(ciphertext: string): string {
  if (!ciphertext) {
    return '';
  }
  if (!isEncryptedSecret(ciphertext)) {
    throw new Error('Invalid encrypted secret format');
  }

  const payload = ciphertext.slice(ENCRYPTED_PREFIX.length);
  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted secret payload');
  }

  const [ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const encryptedData = Buffer.from(dataB64, 'base64');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encryptedData),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}

/**
 * Masks any non-empty or encrypted secret value with `MASKED_SECRET`.
 */
export function maskSecretValue(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0) {
    return '';
  }
  return MASKED_SECRET;
}
