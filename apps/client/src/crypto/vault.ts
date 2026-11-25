import { configureVault, KeyStore, StoredKey, webCryptoBackend } from "@invapp/shared";

const SESSION_KEY = "invapp.vaultKey";

const sessionKeyStore: KeyStore = {
  async save(value: StoredKey) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(value));
  },
  async load() {
    const stored = sessionStorage.getItem(SESSION_KEY);
    return stored ? (JSON.parse(stored) as StoredKey) : null;
  },
  async clear() {
    sessionStorage.removeItem(SESSION_KEY);
  },
};

configureVault({ backend: webCryptoBackend(), keyStore: sessionKeyStore });

export {
  activateKey,
  createVault,
  currentDataKey,
  decodeKey,
  decryptDeep,
  encodeKey,
  encryptDeep,
  isCiphertext,
  isUnlocked,
  lockVault,
  newDataKey,
  privateRecord,
  restoreKey,
  unlockWithPassphrase,
  unlockWithRecoveryKey,
  wrapForPassphrase,
  VaultLockedError,
  ENCRYPTED_FIELDS,
} from "@invapp/shared";
export type { PassphraseWrap, StoredVault, VaultMode, VaultRecord } from "@invapp/shared";
