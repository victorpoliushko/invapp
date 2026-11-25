import { CryptoBackend, KeyStore } from "./backend";
import { fromBase64, toBase64, utf8Decode, utf8Encode } from "./bytes";

const PBKDF2_ITERATIONS = 600_000;
const PREFIX = "v1";

export const ENCRYPTED_FIELDS = new Set([
  "amount",
  "quantity",
  "quantityChange",
  "price",
  "pricePerUnit",
  "purchasePrice",
  "currentValue",
  "faceValue",
  "couponRate",
  "monthlyRent",
  "goal",
]);

export type VaultMode = "STANDARD" | "PRIVATE";

export type VaultRecord = {
  salt: string;
  iterations: number;
  wrappedKey: string;
  recoverySalt: string;
  recoveryWrappedKey: string;
};

export type StoredVault = {
  mode: VaultMode;
  managedKey: string | null;
} & { [K in keyof VaultRecord]: VaultRecord[K] | null };

export type PassphraseWrap = Pick<VaultRecord, "salt" | "iterations" | "wrappedKey">;

export class VaultLockedError extends Error {
  constructor() {
    super("Your data is locked. Enter your passphrase to continue.");
  }
}

let backend: CryptoBackend | null = null;
let keyStore: KeyStore | null = null;
let activeRaw: Uint8Array<ArrayBuffer> | null = null;
let activeUserId: string | null = null;

export function configureVault(options: { backend: CryptoBackend; keyStore: KeyStore }): void {
  backend = options.backend;
  keyStore = options.keyStore;
}

function crypto(): CryptoBackend {
  if (!backend) throw new Error("Vault is not configured");
  return backend;
}

async function seal(key: Uint8Array<ArrayBuffer>, plaintext: Uint8Array<ArrayBuffer>): Promise<string> {
  const iv = crypto().randomBytes(12);
  const ciphertext = await crypto().aesGcmEncrypt(key, iv, plaintext);
  return `${PREFIX}:${toBase64(iv)}:${toBase64(ciphertext)}`;
}

async function open(key: Uint8Array<ArrayBuffer>, sealed: string): Promise<Uint8Array<ArrayBuffer>> {
  const [prefix, iv, ciphertext] = sealed.split(":");
  if (prefix !== PREFIX || !iv || !ciphertext) throw new Error("Unsupported ciphertext");
  return crypto().aesGcmDecrypt(key, fromBase64(iv), fromBase64(ciphertext));
}

function deriveKey(secret: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  return crypto().pbkdf2Sha256(utf8Encode(secret), salt, iterations);
}

function normalizeRecoveryKey(value: string): string {
  return value.toUpperCase().replace(/[^0-9A-F]/g, "");
}

function formatRecoveryKey(bytes: Uint8Array): string {
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return hex.match(/.{1,5}/g)!.join("-");
}

async function wrapWith(secret: string, dataKey: Uint8Array<ArrayBuffer>): Promise<{ salt: string; wrappedKey: string }> {
  const salt = crypto().randomBytes(16);
  const kek = await deriveKey(secret, salt, PBKDF2_ITERATIONS);
  return { salt: toBase64(salt), wrappedKey: await seal(kek, dataKey) };
}

async function unwrapWith(secret: string, salt: string, iterations: number, wrappedKey: string) {
  const kek = await deriveKey(secret, fromBase64(salt), iterations);
  return open(kek, wrappedKey);
}

export function newDataKey(): Uint8Array<ArrayBuffer> {
  return crypto().randomBytes(32);
}

export function encodeKey(dataKey: Uint8Array<ArrayBuffer>): string {
  return toBase64(dataKey);
}

export function decodeKey(value: string): Uint8Array<ArrayBuffer> {
  return fromBase64(value);
}

export function currentDataKey(): Uint8Array<ArrayBuffer> {
  if (!activeRaw) throw new VaultLockedError();
  return activeRaw;
}

export function privateRecord(vault: StoredVault): VaultRecord {
  if (vault.mode !== "PRIVATE" || !vault.salt || !vault.iterations || !vault.wrappedKey || !vault.recoverySalt || !vault.recoveryWrappedKey) {
    throw new Error("Your account doesn't use a passphrase");
  }
  return vault as VaultRecord;
}

export async function createVault(passphrase: string, dataKey: Uint8Array<ArrayBuffer> = newDataKey()) {
  const recoveryKey = formatRecoveryKey(crypto().randomBytes(20));

  const passphraseWrap = await wrapWith(passphrase, dataKey);
  const recoveryWrap = await wrapWith(normalizeRecoveryKey(recoveryKey), dataKey);

  const record: VaultRecord = {
    salt: passphraseWrap.salt,
    iterations: PBKDF2_ITERATIONS,
    wrappedKey: passphraseWrap.wrappedKey,
    recoverySalt: recoveryWrap.salt,
    recoveryWrappedKey: recoveryWrap.wrappedKey,
  };
  return { record, recoveryKey, dataKey };
}

export async function unlockWithPassphrase(vault: VaultRecord, passphrase: string) {
  try {
    return await unwrapWith(passphrase, vault.salt, vault.iterations, vault.wrappedKey);
  } catch {
    throw new Error("Wrong passphrase");
  }
}

export async function unlockWithRecoveryKey(vault: VaultRecord, recoveryKey: string) {
  try {
    return await unwrapWith(normalizeRecoveryKey(recoveryKey), vault.recoverySalt, vault.iterations, vault.recoveryWrappedKey);
  } catch {
    throw new Error("Wrong recovery key");
  }
}

export async function wrapForPassphrase(dataKey: Uint8Array<ArrayBuffer>, passphrase: string): Promise<PassphraseWrap> {
  const wrap = await wrapWith(passphrase, dataKey);
  return { salt: wrap.salt, iterations: PBKDF2_ITERATIONS, wrappedKey: wrap.wrappedKey };
}

export async function activateKey(userId: string, dataKey: Uint8Array<ArrayBuffer>): Promise<void> {
  activeRaw = dataKey;
  activeUserId = userId;
  try {
    await keyStore?.save({ userId, key: toBase64(dataKey) });
  } catch {
    return;
  }
}

export async function restoreKey(userId: string): Promise<boolean> {
  if (activeRaw && activeUserId === userId) return true;
  try {
    const stored = await keyStore?.load();
    if (!stored) return false;
    if (stored.userId !== userId) {
      await keyStore?.clear();
      return false;
    }
    activeRaw = fromBase64(stored.key);
    activeUserId = userId;
    return true;
  } catch {
    return false;
  }
}

export function lockVault(): void {
  activeRaw = null;
  activeUserId = null;
  keyStore?.clear().catch(() => {});
}

export function isUnlocked(): boolean {
  return activeRaw != null;
}

function requireKey(): Uint8Array<ArrayBuffer> {
  if (!activeRaw) throw new VaultLockedError();
  return activeRaw;
}

export function isCiphertext(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(`${PREFIX}:`);
}

export async function encryptNumber(value: number): Promise<string> {
  return seal(requireKey(), utf8Encode(String(value)));
}

export async function decryptNumber(value: string): Promise<number> {
  return Number(utf8Decode(await open(requireKey(), value)));
}

export async function encryptDeep<T>(value: T): Promise<T> {
  if (Array.isArray(value)) return (await Promise.all(value.map((v) => encryptDeep(v)))) as T;
  if (value === null || typeof value !== "object") return value;
  const entries = await Promise.all(
    Object.entries(value).map(async ([k, v]) => {
      if (ENCRYPTED_FIELDS.has(k) && typeof v === "number" && Number.isFinite(v)) return [k, await encryptNumber(v)];
      return [k, await encryptDeep(v)];
    }),
  );
  return Object.fromEntries(entries) as T;
}

export async function decryptDeep<T>(value: T): Promise<T> {
  if (Array.isArray(value)) return (await Promise.all(value.map((v) => decryptDeep(v)))) as T;
  if (value === null || typeof value !== "object") return value;
  const entries = await Promise.all(
    Object.entries(value).map(async ([k, v]) => {
      if (ENCRYPTED_FIELDS.has(k) && isCiphertext(v)) return [k, await decryptNumber(v)];
      return [k, await decryptDeep(v)];
    }),
  );
  return Object.fromEntries(entries) as T;
}
