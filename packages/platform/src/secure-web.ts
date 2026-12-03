/**
 * Web implementation of the @universal-ds/native-secure contract (browsers,
 * Next.js, extensions; also the fallback for webviews without a host bridge).
 *
 * - Signing keys: WebCrypto ECDSA P-256 pairs generated with
 *   `extractable: false`, persisted as `CryptoKey` objects in IndexedDB
 *   (structured clone keeps them non-extractable; script cannot read the
 *   private key bytes).
 * - Vault: one non-extractable AES-256-GCM key in IndexedDB encrypting each
 *   value, bound to its vault key as additional authenticated data.
 *
 * Honest limits (CONTRACT.md §4): the browser decides where key material
 * lives, so `hardwareBacked` is always false, and there is no biometry, so
 * `requireBiometry` rejects `biometry_unavailable`.
 */
import {
  P256_POINT_LENGTH,
  P256_SIGNATURE_LENGTH,
  SecureError,
  toBase64Url,
  utf8,
  verify,
  type Capabilities,
  type SecureApi,
  type SigningKey,
} from '@universal-ds/native-secure/portable';
import { secureCall } from './secure-common';

/** Object stores used by the web secure API. */
export type SecureStoreName = 'keys' | 'vault' | 'meta';

/**
 * Persistence behind the web secure API. Values are stored by structured
 * clone, so `CryptoKey` objects survive without ever being exported.
 */
export interface SecureWebStore {
  /** The stored value, or undefined. */
  get(store: SecureStoreName, id: string): Promise<unknown>;
  /** Inserts `value`; resolves false (writing nothing) when `id` already exists. */
  add(store: SecureStoreName, id: string, value: unknown): Promise<boolean>;
  /** Inserts or replaces `value`. */
  put(store: SecureStoreName, id: string, value: unknown): Promise<void>;
  /** Removes `id`; resolves false when it was not stored. */
  delete(store: SecureStoreName, id: string): Promise<boolean>;
}

const DB_NAME = 'uds-secure';
const DB_VERSION = 1;
const STORES: readonly SecureStoreName[] = ['keys', 'vault', 'meta'];
const VAULT_KEY_ID = 'vault-key';
const ECDSA_P256 = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const ECDSA_SHA256 = { name: 'ECDSA', hash: 'SHA-256' } as const;

/**
 * {@link SecureWebStore} over IndexedDB. The database opens lazily on first
 * use, so creating the store is SSR-safe.
 *
 * @param factory - The IndexedDB factory (`indexedDB` in browsers).
 * @param name - Database name; override only in tests.
 */
export function createIndexedDbSecureStore(
  factory: IDBFactory,
  name: string = DB_NAME,
): SecureWebStore {
  let db: Promise<IDBDatabase> | undefined;

  function open(): Promise<IDBDatabase> {
    db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(name, DB_VERSION);
      request.onupgradeneeded = () => {
        for (const store of STORES) {
          if (!request.result.objectStoreNames.contains(store)) {
            request.result.createObjectStore(store);
          }
        }
      };
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        reject(request.error ?? new Error('IndexedDB open failed.'));
      };
    });
    return db;
  }

  /** Runs `body` in one transaction and resolves with what it `set` once committed. */
  async function transact<T>(
    store: SecureStoreName,
    mode: IDBTransactionMode,
    body: (objects: IDBObjectStore, set: (value: T) => void) => void,
  ): Promise<T> {
    const database = await open();
    return new Promise<T>((resolve, reject) => {
      const tx = database.transaction(store, mode);
      let result: T | undefined;
      tx.oncomplete = () => {
        resolve(result as T);
      };
      tx.onabort = () => {
        reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
      };
      body(tx.objectStore(store), (value) => {
        result = value;
      });
    });
  }

  return {
    get: (store, id) =>
      transact<unknown>(store, 'readonly', (objects, set) => {
        const request = objects.get(id);
        request.onsuccess = () => {
          set(request.result);
        };
      }),
    add: (store, id, value) =>
      transact<boolean>(store, 'readwrite', (objects, set) => {
        const request = objects.add(value, id);
        request.onsuccess = () => {
          set(true);
        };
        request.onerror = (event) => {
          if (request.error?.name !== 'ConstraintError') return;
          // An existing id is an answer, not a failure: keep the transaction alive.
          event.preventDefault();
          event.stopPropagation();
          set(false);
        };
      }),
    put: (store, id, value) =>
      transact<undefined>(store, 'readwrite', (objects, set) => {
        objects.put(value, id);
        set(undefined);
      }),
    delete: (store, id) =>
      transact<boolean>(store, 'readwrite', (objects, set) => {
        const lookup = objects.getKey(id);
        lookup.onsuccess = () => {
          if (lookup.result === undefined) {
            set(false);
            return;
          }
          objects.delete(id);
          set(true);
        };
      }),
  };
}

/**
 * In-memory {@link SecureWebStore}: nothing survives a reload. For tests and
 * for hosts without IndexedDB that still want a working session.
 */
export function createMemorySecureStore(): SecureWebStore {
  const stores = new Map<SecureStoreName, Map<string, unknown>>(
    STORES.map((store) => [store, new Map<string, unknown>()]),
  );
  const of = (store: SecureStoreName): Map<string, unknown> => {
    const map = stores.get(store);
    if (!map) throw new Error(`Unknown store ${store}.`);
    return map;
  };
  return {
    get: (store, id) => Promise.resolve(of(store).get(id)),
    add(store, id, value) {
      if (of(store).has(id)) return Promise.resolve(false);
      of(store).set(id, value);
      return Promise.resolve(true);
    },
    put(store, id, value) {
      of(store).set(id, value);
      return Promise.resolve();
    },
    delete: (store, id) => Promise.resolve(of(store).delete(id)),
  };
}

/** What `keys` holds per alias. */
interface KeyRecord {
  privateKey: CryptoKey;
  /** Contract public key (base64url X9.62), cached so reading it never touches the private key. */
  publicKey: string;
}

/** What `vault` holds per key. */
interface VaultRecord {
  iv: Uint8Array;
  data: Uint8Array;
}

function isKeyRecord(value: unknown): value is KeyRecord {
  const record = value as Partial<KeyRecord> | undefined;
  return typeof record?.publicKey === 'string' && typeof record.privateKey === 'object';
}

function isVaultRecord(value: unknown): value is VaultRecord {
  const record = value as Partial<VaultRecord> | undefined;
  return record?.iv instanceof Uint8Array && record.data instanceof Uint8Array;
}

/** Copies into a fresh ArrayBuffer-backed view, the BufferSource WebCrypto typings expect. */
function bytes(view: Uint8Array): Uint8Array<ArrayBuffer> {
  return new Uint8Array(view);
}

/** Options for {@link createWebSecure}. */
export interface WebSecureOptions {
  /** Persistence; defaults to IndexedDB (`uds-secure` database), opened on first use. */
  store?: SecureWebStore;
  /** WebCrypto; defaults to `globalThis.crypto`. */
  crypto?: Crypto;
}

/**
 * The secure API on the web platform. Construction does no I/O; calls reject
 * `unsupported` when WebCrypto (secure contexts only) or IndexedDB is missing.
 *
 * @param options - Overrides for tests.
 */
export function createWebSecure(options: WebSecureOptions = {}): SecureApi {
  let store = options.store;

  function runtime(): { subtle: SubtleCrypto; webCrypto: Crypto; store: SecureWebStore } {
    // The DOM typings promise both, but insecure contexts and old engines lack them.
    const globalCrypto = globalThis.crypto as Crypto | undefined;
    const webCrypto = options.crypto ?? globalCrypto;
    const subtle = webCrypto?.subtle;
    if (!webCrypto || !subtle) {
      throw new SecureError('unsupported', 'WebCrypto is unavailable (not a secure context?).');
    }
    if (!store) {
      if (typeof indexedDB === 'undefined') {
        throw new SecureError('unsupported', 'IndexedDB is unavailable.');
      }
      store = createIndexedDbSecureStore(indexedDB);
    }
    return { subtle, webCrypto, store };
  }

  function noBiometry(): SecureError {
    return new SecureError('biometry_unavailable', 'The web platform offers no biometry.');
  }

  async function vaultKey(create: boolean): Promise<CryptoKey | null> {
    const { subtle, store: db } = runtime();
    const existing = await db.get('meta', VAULT_KEY_ID);
    if (existing !== undefined || !create) return (existing as CryptoKey | undefined) ?? null;
    const key = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);
    // Another tab may have won the race: then use its key.
    if (await db.add('meta', VAULT_KEY_ID, key)) return key;
    return ((await db.get('meta', VAULT_KEY_ID)) as CryptoKey | undefined) ?? null;
  }

  const vaultAad = (key: string) => bytes(utf8(`uds-secure:vault:${key}`));

  return {
    getCapabilities: (): Promise<Capabilities> =>
      Promise.resolve({ platform: 'web', hardwareBacked: false, biometry: 'none' }),

    createSigningKey: (alias, opts) =>
      secureCall(['alias', alias], async (): Promise<SigningKey> => {
        if (opts?.requireBiometry) throw noBiometry();
        const { subtle, store: db } = runtime();
        if ((await db.get('keys', alias)) !== undefined) {
          throw new SecureError('key_exists', `Key "${alias}" already exists.`);
        }
        const pair = await subtle.generateKey(ECDSA_P256, false, ['sign', 'verify']);
        const point = new Uint8Array(await subtle.exportKey('raw', pair.publicKey));
        if (point.length !== P256_POINT_LENGTH) {
          throw new SecureError('internal', 'WebCrypto returned a malformed public key.');
        }
        const record: KeyRecord = { privateKey: pair.privateKey, publicKey: toBase64Url(point) };
        if (!(await db.add('keys', alias, record))) {
          throw new SecureError('key_exists', `Key "${alias}" already exists.`);
        }
        return { alias, publicKey: record.publicKey, hardwareBacked: false };
      }),

    getPublicKey: (alias) =>
      secureCall(['alias', alias], async () => {
        const record = await runtime().store.get('keys', alias);
        return isKeyRecord(record) ? record.publicKey : null;
      }),

    sign: (alias, payload) =>
      secureCall(['alias', alias], async () => {
        const { subtle, store: db } = runtime();
        const record = await db.get('keys', alias);
        if (record === undefined) throw new SecureError('not_found', `No key "${alias}".`);
        if (!isKeyRecord(record)) throw new SecureError('internal', `Key "${alias}" is corrupt.`);
        // WebCrypto ECDSA already emits IEEE P1363 r||s.
        const signature = new Uint8Array(
          await subtle.sign(ECDSA_SHA256, record.privateKey, bytes(utf8(payload))),
        );
        if (signature.length !== P256_SIGNATURE_LENGTH) {
          throw new SecureError('internal', 'WebCrypto returned a malformed signature.');
        }
        return toBase64Url(signature);
      }),

    deleteKey: (alias) => secureCall(['alias', alias], () => runtime().store.delete('keys', alias)),

    vault: {
      set: (key, value, opts) =>
        secureCall(['key', key], async () => {
          if (opts?.requireBiometry) throw noBiometry();
          const { subtle, webCrypto, store: db } = runtime();
          const aes = await vaultKey(true);
          if (!aes) throw new SecureError('internal', 'Vault key could not be created.');
          const iv = webCrypto.getRandomValues(new Uint8Array(12));
          const data = await subtle.encrypt(
            { name: 'AES-GCM', iv, additionalData: vaultAad(key) },
            aes,
            bytes(utf8(value)),
          );
          const record: VaultRecord = { iv, data: new Uint8Array(data) };
          await db.put('vault', key, record);
        }),

      get: (key) =>
        secureCall(['key', key], async () => {
          const { subtle, store: db } = runtime();
          const record = await db.get('vault', key);
          if (record === undefined) return null;
          const aes = await vaultKey(false);
          if (!aes || !isVaultRecord(record)) {
            throw new SecureError('internal', `Vault entry "${key}" cannot be decrypted.`);
          }
          const plain = await subtle.decrypt(
            { name: 'AES-GCM', iv: bytes(record.iv), additionalData: vaultAad(key) },
            aes,
            bytes(record.data),
          );
          return new TextDecoder().decode(plain);
        }),

      delete: (key) => secureCall(['key', key], () => runtime().store.delete('vault', key)),
    },

    verify,
  };
}
