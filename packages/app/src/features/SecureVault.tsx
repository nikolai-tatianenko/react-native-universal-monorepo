import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getPlatform,
  isSecureError,
  type SecureApi,
  type SecureCapabilities,
} from '@universal-ds/platform';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  HStack,
  Switch,
  Text,
  VStack,
} from '@universal-ds/ui';

/** Key alias the demo creates; recreated on every "Create key". */
export const DEMO_ALIAS = 'uds-demo';
/** The message the demo signs. */
export const DEMO_PAYLOAD = 'hello, universal world';

/** Every user-visible string of the card, kept together so a translation layer can replace it. */
export const SECURE_VAULT_STRINGS = {
  title: 'Secure vault',
  description:
    'A device-bound P-256 key signs a message; anyone can verify it with the public key.',
  create: 'Create key',
  sign: 'Sign',
  verify: 'Verify',
  requireBiometry: 'Require biometry',
  signPrompt: 'Sign the demo message',
  hardware: 'Hardware-backed',
  biometry: 'Biometry',
  publicKey: 'Public key',
  signature: 'Signature',
  yes: 'yes',
  no: 'no',
  valid: 'valid',
  invalid: 'invalid',
} as const;

/** Which step is running. */
export type SecureVaultStep = 'create' | 'sign' | 'verify';

/** Everything {@link SecureVaultView} renders. */
export interface SecureVaultState {
  /** What the runtime offers; undefined until loaded. */
  capabilities?: SecureCapabilities;
  /** Public key of the demo key (base64url X9.62), once created. */
  publicKey?: string;
  /** Whether the created key lives in secure hardware. */
  hardwareBacked?: boolean;
  /** Signature of {@link DEMO_PAYLOAD} (base64url r||s), once signed. */
  signature?: string;
  /** Result of the last verify. */
  verified?: boolean;
  /** Step in progress, if any. */
  busy?: SecureVaultStep;
  /** Last failure, as "code: message". */
  error?: string;
  /** Whether the next key needs Face ID / Touch ID / fingerprint for every signature. */
  requireBiometry?: boolean;
}

/** What {@link useSecureVault} returns: state plus the three actions. */
export interface SecureVaultController extends SecureVaultState {
  /** Replaces the demo key with a fresh one. */
  createKey: () => Promise<void>;
  /** Signs {@link DEMO_PAYLOAD} with the demo key. */
  sign: () => Promise<void>;
  /** Verifies the signature against the public key. */
  verify: () => Promise<void>;
  /** Chooses whether the next created key is bound to biometry. */
  setRequireBiometry: (value: boolean) => void;
}

function describeError(error: unknown): string {
  if (isSecureError(error)) return `${error.code}: ${error.message}`;
  return error instanceof Error ? error.message : String(error);
}

/**
 * Business logic of the Secure vault card: create a key, sign, verify, over
 * the platform bridge's secure API (Secure Enclave, Keystore, WebCrypto, ...).
 *
 * @param secure - The secure API; defaults to the current platform bridge's.
 */
export function useSecureVault(secure?: SecureApi): SecureVaultController {
  const [api] = useState<SecureApi>(() => secure ?? getPlatform().secure);
  const [state, setState] = useState<SecureVaultState>({});
  const mounted = useRef(true);

  const update = useCallback((next: Partial<SecureVaultState>) => {
    if (mounted.current) setState((previous) => ({ ...previous, ...next }));
  }, []);

  useEffect(() => {
    mounted.current = true;
    api.getCapabilities().then(
      (capabilities) => update({ capabilities }),
      (error: unknown) => update({ error: describeError(error) }),
    );
    return () => {
      mounted.current = false;
    };
  }, [api, update]);

  const run = useCallback(
    async (step: SecureVaultStep, body: () => Promise<Partial<SecureVaultState>>) => {
      update({ busy: step, error: undefined });
      try {
        update({ ...(await body()), busy: undefined });
      } catch (error) {
        update({ busy: undefined, error: describeError(error) });
      }
    },
    [update],
  );

  return {
    ...state,
    createKey: () =>
      run('create', async () => {
        await api.deleteKey(DEMO_ALIAS);
        const key = await api.createSigningKey(DEMO_ALIAS, {
          requireBiometry: state.requireBiometry ?? false,
        });
        return {
          publicKey: key.publicKey,
          hardwareBacked: key.hardwareBacked,
          signature: undefined,
          verified: undefined,
        };
      }),
    sign: () =>
      run('sign', async () => ({
        signature: await api.sign(DEMO_ALIAS, DEMO_PAYLOAD, {
          prompt: SECURE_VAULT_STRINGS.signPrompt,
        }),
        verified: undefined,
      })),
    verify: () =>
      run('verify', async () => {
        if (!state.publicKey || !state.signature) return {};
        return { verified: await api.verify(state.publicKey, DEMO_PAYLOAD, state.signature) };
      }),
    setRequireBiometry: (requireBiometry) => update({ requireBiometry }),
  };
}

/** Shortens a long base64url value to its head and tail. */
export function truncateMiddle(value: string, keep = 10): string {
  return value.length <= keep * 2 + 1 ? value : `${value.slice(0, keep)}…${value.slice(-keep)}`;
}

function Row({ label, value, testID }: { label: string; value: string; testID: string }) {
  return (
    <HStack justify="between" gap={4}>
      <Text variant="muted">{label}</Text>
      <Text variant="small" className="shrink text-right" numberOfLines={1} testID={testID}>
        {value}
      </Text>
    </HStack>
  );
}

/** Props of {@link SecureVaultView}: the state plus press handlers. */
export interface SecureVaultViewProps extends SecureVaultState {
  /** Called by "Create key". */
  onCreate: () => void;
  /** Called by "Sign"; disabled until a key exists. */
  onSign: () => void;
  /** Called by "Verify"; disabled until a signature exists. */
  onVerify: () => void;
  /** Called by the "Require biometry" switch; disabled when the runtime has no biometry. */
  onRequireBiometryChange: (value: boolean) => void;
}

/** Presentation of the Secure vault card. Stateless; see {@link SecureVault}. */
export function SecureVaultView({
  capabilities,
  publicKey,
  hardwareBacked,
  signature,
  verified,
  busy,
  error,
  requireBiometry,
  onCreate,
  onSign,
  onVerify,
  onRequireBiometryChange,
}: SecureVaultViewProps) {
  const t = SECURE_VAULT_STRINGS;
  const hardware = hardwareBacked ?? capabilities?.hardwareBacked;
  return (
    <Card testID="secure-vault">
      <CardHeader>
        <CardTitle>{t.title}</CardTitle>
        <CardDescription>{t.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <VStack gap={4}>
          <VStack gap={2}>
            <Row
              label={t.hardware}
              value={hardware === undefined ? '…' : hardware ? t.yes : t.no}
              testID="secure-hardware"
            />
            <Row
              label={t.biometry}
              value={capabilities?.biometry ?? '…'}
              testID="secure-biometry"
            />
            {publicKey ? (
              <Row
                label={t.publicKey}
                value={truncateMiddle(publicKey)}
                testID="secure-public-key"
              />
            ) : null}
            {signature ? (
              <Row
                label={t.signature}
                value={truncateMiddle(signature)}
                testID="secure-signature"
              />
            ) : null}
          </VStack>

          <HStack justify="between" align="center" gap={4}>
            <Text nativeID="secure-require-biometry-label">{t.requireBiometry}</Text>
            <Switch
              testID="secure-require-biometry"
              aria-labelledby="secure-require-biometry-label"
              accessibilityLabel={t.requireBiometry}
              checked={requireBiometry ?? false}
              disabled={!capabilities || capabilities.biometry === 'none'}
              onCheckedChange={onRequireBiometryChange}
            />
          </HStack>

          <HStack gap={2} wrap>
            <Button testID="secure-create" loading={busy === 'create'} onPress={onCreate}>
              {t.create}
            </Button>
            <Button
              testID="secure-sign"
              variant="secondary"
              disabled={!publicKey}
              loading={busy === 'sign'}
              onPress={onSign}
            >
              {t.sign}
            </Button>
            <Button
              testID="secure-verify"
              variant="outline"
              disabled={!signature}
              loading={busy === 'verify'}
              onPress={onVerify}
            >
              {t.verify}
            </Button>
          </HStack>

          {verified === undefined ? null : (
            <HStack gap={2} aria-live="polite">
              <Badge testID="secure-result" variant={verified ? 'success' : 'danger'}>
                {verified ? t.valid : t.invalid}
              </Badge>
            </HStack>
          )}
          {error ? (
            <Text variant="muted" role="alert" testID="secure-error">
              {error}
            </Text>
          ) : null}
        </VStack>
      </CardContent>
    </Card>
  );
}

/** Props of {@link SecureVault}. */
export interface SecureVaultProps {
  /** Override the secure API (tests, Storybook); defaults to the platform bridge. */
  secure?: SecureApi;
}

/** The Secure vault card of the Device Lab, wired to the platform bridge. */
export function SecureVault({ secure }: SecureVaultProps) {
  const vault = useSecureVault(secure);
  return (
    <SecureVaultView
      {...vault}
      onCreate={() => void vault.createKey()}
      onSign={() => void vault.sign()}
      onVerify={() => void vault.verify()}
      onRequireBiometryChange={vault.setRequireBiometry}
    />
  );
}
