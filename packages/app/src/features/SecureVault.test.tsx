import { webcrypto } from 'node:crypto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  SecureError,
  createMemorySecureStore,
  createWebSecure,
  type SecureApi,
} from '@universal-ds/platform';
import {
  DEMO_ALIAS,
  DEMO_PAYLOAD,
  SecureVault,
  SecureVaultView,
  truncateMiddle,
} from './SecureVault';

/** The real web implementation (WebCrypto), kept in memory instead of IndexedDB. */
function webSecure(): SecureApi {
  return createWebSecure({ store: createMemorySecureStore(), crypto: webcrypto as Crypto });
}

const noop = () => undefined;

describe('truncateMiddle', () => {
  it('keeps short values and shortens long ones to head…tail', () => {
    expect(truncateMiddle('abc')).toBe('abc');
    expect(truncateMiddle('a'.repeat(10) + 'XYZ' + 'b'.repeat(10))).toBe(
      `${'a'.repeat(10)}…${'b'.repeat(10)}`,
    );
  });
});

describe('SecureVaultView', () => {
  it('disables Sign and Verify until there is a key and a signature', () => {
    render(<SecureVaultView onCreate={noop} onSign={noop} onVerify={noop} />);
    expect(screen.getByRole('button', { name: 'Create key' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Sign' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: 'Verify' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('shows capabilities, the result and errors', () => {
    render(
      <SecureVaultView
        capabilities={{ platform: 'ios', hardwareBacked: true, biometry: 'faceId' }}
        publicKey={'B'.repeat(87)}
        signature={'s'.repeat(86)}
        verified={false}
        error="auth_failed: nope"
        onCreate={noop}
        onSign={noop}
        onVerify={noop}
      />,
    );
    expect(screen.getByTestId('secure-hardware')).toHaveTextContent('yes');
    expect(screen.getByTestId('secure-biometry')).toHaveTextContent('faceId');
    expect(screen.getByTestId('secure-public-key')).toHaveTextContent('BBBBBBBBBB…BBBBBBBBBB');
    expect(screen.getByTestId('secure-result')).toHaveTextContent('invalid');
    expect(screen.getByRole('alert')).toHaveTextContent('auth_failed: nope');
  });
});

describe('SecureVault', () => {
  it('creates a key, signs and verifies with the web implementation', async () => {
    render(<SecureVault secure={webSecure()} />);
    expect(await screen.findByText('none')).toBeInTheDocument();
    expect(screen.getByTestId('secure-hardware')).toHaveTextContent('no');

    fireEvent.click(screen.getByRole('button', { name: 'Create key' }));
    await screen.findByTestId('secure-public-key');
    fireEvent.click(screen.getByRole('button', { name: 'Sign' }));
    await screen.findByTestId('secure-signature');
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByTestId('secure-result')).toHaveTextContent('valid');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('replaces the demo key on every create and signs the demo payload', async () => {
    const secure = webSecure();
    const deleteKey = vi.spyOn(secure, 'deleteKey');
    const sign = vi.spyOn(secure, 'sign');
    render(<SecureVault secure={secure} />);

    fireEvent.click(screen.getByRole('button', { name: 'Create key' }));
    const first = (await screen.findByTestId('secure-public-key')).textContent;
    fireEvent.click(screen.getByRole('button', { name: 'Create key' }));
    await waitFor(() => {
      expect(screen.getByTestId('secure-public-key').textContent).not.toBe(first);
    });
    expect(deleteKey).toHaveBeenCalledWith(DEMO_ALIAS);

    fireEvent.click(screen.getByRole('button', { name: 'Sign' }));
    await screen.findByTestId('secure-signature');
    expect(sign).toHaveBeenCalledWith(DEMO_ALIAS, DEMO_PAYLOAD);
  });

  it('shows the contract error code when the runtime cannot sign', async () => {
    const secure = webSecure();
    vi.spyOn(secure, 'createSigningKey').mockRejectedValue(
      new SecureError('unsupported', 'module not linked'),
    );
    render(<SecureVault secure={secure} />);
    fireEvent.click(screen.getByRole('button', { name: 'Create key' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('unsupported: module not linked');
  });
});
