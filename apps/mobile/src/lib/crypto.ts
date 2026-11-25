import { gcm } from "@noble/ciphers/aes.js";
import { pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import * as ExpoCrypto from "expo-crypto";
import { configureVault, CryptoBackend, KeyStore, StoredKey } from "@invapp/shared";
import { getItem, removeItem, setItem } from "./storage";

const KEY_STORE_KEY = "invapp.vaultKey";

const nobleBackend: CryptoBackend = {
  randomBytes(length) {
    return ExpoCrypto.getRandomValues(new Uint8Array(length));
  },
  async pbkdf2Sha256(secret, salt, iterations) {
    return new Uint8Array(await pbkdf2Async(sha256, secret, salt, { c: iterations, dkLen: 32, asyncTick: 50 }));
  },
  async aesGcmEncrypt(key, iv, plaintext) {
    return new Uint8Array(gcm(key, iv).encrypt(plaintext));
  },
  async aesGcmDecrypt(key, iv, ciphertext) {
    return new Uint8Array(gcm(key, iv).decrypt(ciphertext));
  },
};

const keychainStore: KeyStore = {
  async save(value: StoredKey) {
    await setItem(KEY_STORE_KEY, JSON.stringify(value));
  },
  async load() {
    const stored = await getItem(KEY_STORE_KEY);
    return stored ? (JSON.parse(stored) as StoredKey) : null;
  },
  async clear() {
    await removeItem(KEY_STORE_KEY);
  },
};

configureVault({ backend: nobleBackend, keyStore: keychainStore });
