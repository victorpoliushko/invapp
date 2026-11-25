export type CryptoBackend = {
  randomBytes(length: number): Uint8Array<ArrayBuffer>;
  pbkdf2Sha256(secret: Uint8Array<ArrayBuffer>, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array<ArrayBuffer>>;
  aesGcmEncrypt(key: Uint8Array<ArrayBuffer>, iv: Uint8Array<ArrayBuffer>, plaintext: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>>;
  aesGcmDecrypt(key: Uint8Array<ArrayBuffer>, iv: Uint8Array<ArrayBuffer>, ciphertext: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>>;
};

export type StoredKey = { userId: string; key: string };

export type KeyStore = {
  save(value: StoredKey): Promise<void>;
  load(): Promise<StoredKey | null>;
  clear(): Promise<void>;
};

export function webCryptoBackend(subtle: SubtleCrypto = globalThis.crypto.subtle): CryptoBackend {
  const imported = new WeakMap<Uint8Array, Promise<CryptoKey>>();
  const aesKey = (raw: Uint8Array<ArrayBuffer>) => {
    let key = imported.get(raw);
    if (!key) {
      key = subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
      imported.set(raw, key);
    }
    return key;
  };

  return {
    randomBytes: (length) => globalThis.crypto.getRandomValues(new Uint8Array(length)),
    async pbkdf2Sha256(secret, salt, iterations) {
      const material = await subtle.importKey("raw", secret, "PBKDF2", false, ["deriveBits"]);
      return new Uint8Array(await subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, material, 256));
    },
    async aesGcmEncrypt(key, iv, plaintext) {
      return new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(key), plaintext));
    },
    async aesGcmDecrypt(key, iv, ciphertext) {
      return new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv }, await aesKey(key), ciphertext));
    },
  };
}
