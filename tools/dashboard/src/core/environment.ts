import { spawnSync } from 'node:child_process';
import { accessSync, constants, existsSync } from 'node:fs';
import { connect } from 'node:net';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import type { Requirement } from './catalog.ts';

/**
 * Environment for child tasks. Finds toolchains in their standard locations
 * without touching the user's shell profile.
 */
export function childEnvironment(
  base: NodeJS.ProcessEnv,
  home = homedir(),
  exists: (path: string) => boolean = existsSync,
): NodeJS.ProcessEnv {
  // Nx must print plain streamed output: the dashboard is the UI.
  const env: NodeJS.ProcessEnv = { ...base, NX_TUI: 'false' };
  // Output is piped and stripped anyway, and Node warns on every process that has both.
  delete env.FORCE_COLOR;
  delete env.NO_COLOR;
  // Ours is for Ink's renderer; every tool picks its own.
  delete env.NODE_ENV;

  const path = (base.PATH ?? '').split(delimiter).filter(Boolean);
  const cargo = join(home, '.cargo', 'bin');
  // Appended, so a toolchain the user put on PATH still wins.
  if (!path.includes(cargo) && exists(cargo)) path.push(cargo);
  env.PATH = path.join(delimiter);

  if (!base.ANDROID_HOME && !base.ANDROID_SDK_ROOT) {
    const sdk = [join(home, 'Library/Android/sdk'), join(home, 'Android/Sdk')].find((dir) =>
      exists(dir),
    );
    if (sdk) env.ANDROID_HOME = sdk;
  }
  return env;
}

function onPath(command: string, env: NodeJS.ProcessEnv): boolean {
  return (env.PATH ?? '').split(delimiter).some((dir) => {
    try {
      accessSync(join(dir, command), constants.X_OK);
      return true;
    } catch {
      return false;
    }
  });
}

/** `xcodebuild` alone proves nothing: macOS ships a shim of it. */
function hasXcode(env: NodeJS.ProcessEnv): boolean {
  const { status, stdout } = spawnSync('xcode-select', ['-p'], { env, encoding: 'utf8' });
  return status === 0 && !stdout.includes('CommandLineTools');
}

function hasElectronBinary(root: string): boolean {
  // node-linker=hoisted (ADR 0001) keeps it at the workspace root.
  const dir = join(root, 'node_modules/electron');
  return existsSync(join(dir, 'path.txt')) && existsSync(join(dir, 'dist'));
}

/** Whether a toolchain is present. Re-checked on every action, so fixes apply without a restart. */
export function hasRequirement(need: Requirement, root: string, env: NodeJS.ProcessEnv): boolean {
  switch (need) {
    case 'electron':
      return hasElectronBinary(root);
    case 'cargo':
      return onPath('cargo', env);
    case 'xcode':
      return process.platform === 'darwin' && onPath('pod', env) && hasXcode(env);
    case 'android': {
      const sdk = env.ANDROID_HOME ?? env.ANDROID_SDK_ROOT;
      return Boolean(sdk && existsSync(sdk));
    }
  }
}

/** True when something listens on the port, on IPv4 or IPv6 loopback. */
export async function isPortBusy(port: number): Promise<boolean> {
  const probe = (host: string) =>
    new Promise<boolean>((resolve) => {
      const socket = connect({ port, host });
      const done = (busy: boolean) => {
        socket.destroy();
        resolve(busy);
      };
      socket.setTimeout(500, () => done(false));
      socket.once('connect', () => done(true));
      socket.once('error', () => done(false));
    });
  return (await Promise.all([probe('127.0.0.1'), probe('::1')])).includes(true);
}
