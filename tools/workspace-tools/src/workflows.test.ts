import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse, parseDocument, type Scalar } from 'yaml';

interface Step {
  id?: string;
  name?: string;
  uses?: string;
  run?: string;
  if?: string;
  env?: Record<string, string>;
  with?: Record<string, unknown>;
}

interface Job {
  if?: string;
  needs?: string | string[];
  'runs-on'?: string;
  strategy?: { matrix?: unknown };
  environment?: string | { name: string; url?: string };
  outputs?: Record<string, string>;
  permissions?: Record<string, string>;
  steps: Step[];
}

interface Workflow {
  on: Record<string, { inputs?: Record<string, { type?: string; default?: unknown }> } | null>;
  permissions: Record<string, string>;
  env?: Record<string, string>;
  jobs: Record<string, Job>;
}

// Compared whole: `!=` for `==`, or one more `||`, would undo a rule and still "contain" it.
const ON_DEFAULT = "github.ref == format('refs/heads/{0}', github.event.repository.default_branch)";
const OFF_DEFAULT = ON_DEFAULT.replace('==', '!=');

const dir = new URL('../../../.github/workflows/', import.meta.url);
const files = readdirSync(dir).filter((file) => /\.ya?ml$/.test(file));
const read = (file: string) => readFileSync(new URL(file, dir), 'utf8');
const load = (file: string) => parse(read(file)) as Workflow;

/** A job that holds a write permission, an environment (its secrets) or any secret. */
function canWrite(job: Job): boolean {
  return (
    Object.values(job.permissions ?? {}).includes('write') ||
    job.environment !== undefined ||
    JSON.stringify(job).includes('secrets.')
  );
}

/** `pnpm install` without `--ignore-scripts` runs every dependency's install scripts. */
const runsInstallScripts = (run = '') =>
  /\bpnpm (install|i)\b/.test(run) && !run.includes('--ignore-scripts');

/** `owner/repo[/path]@<40 hex> # vX.Y.Z`: a tag can be moved, a commit cannot. */
const PINNED = /^[\w.-]+\/[\w.-]+(\/[\w./-]+)?@[0-9a-f]{40}$/;

function job(workflow: Workflow, id: string): Job {
  const found = workflow.jobs[id];
  if (!found) throw new Error(`No job ${id}`);
  return found;
}

function step(from: Job, name: string): Step {
  const found = from.steps.find((candidate) => candidate.name === name);
  if (!found) throw new Error(`No step ${name}`);
  return found;
}

function bash(script: string | undefined, env: Record<string, string>) {
  const args = ['-eo', 'pipefail', '-c', script ?? 'exit 99'];
  return spawnSync('bash', args, { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' });
}

describe.each(files)('%s', (file) => {
  const workflow = load(file);

  it('runs only when started by hand', () => {
    expect(Object.keys(workflow.on)).toEqual(['workflow_dispatch']);
  });

  it('is read-only unless a job says otherwise', () => {
    expect(workflow.permissions).toEqual({ contents: 'read' });
  });

  it('keeps secrets out of workflow-wide env', () => {
    expect(JSON.stringify(workflow.env ?? {})).not.toContain('secrets.');
  });

  it('pins every action to a full commit SHA, with its version, in jobs that can write', () => {
    for (const [id, job] of Object.entries(workflow.jobs)) {
      if (canWrite(job)) expectPinned(file, id);
    }
  });

  // Write access includes `id-token: write` (OIDC). Install steps also never hold a secret.
  it('never runs install scripts with write access or a secret', () => {
    for (const [id, job] of Object.entries(workflow.jobs)) {
      const writes = Object.values(job.permissions ?? {}).includes('write');
      for (const s of job.steps.filter(({ run }) => runsInstallScripts(run))) {
        expect(writes, `${id} runs install scripts`).toBe(false);
        expect(JSON.stringify(s.env ?? {}), id).not.toContain('secrets.');
        expect(JSON.stringify(s.env ?? {}), id).not.toContain('github.token');
      }
    }
  });

  it('never pastes an expression into a shell script', () => {
    for (const { steps } of Object.values(workflow.jobs)) {
      for (const { run } of steps) expect(run ?? '').not.toContain('${{');
    }
  });
});

function expectPinned(file: string, id: string) {
  const document = parseDocument(read(file));
  job(load(file), id).steps.forEach(({ uses }, index) => {
    if (uses === undefined) return;
    const node = document.getIn(['jobs', id, 'steps', index, 'uses'], true) as Scalar;
    expect(uses, `${id}: ${uses}`).toMatch(PINNED);
    expect(node.comment?.trim(), `${id}: ${uses}`).toMatch(/^v\d+\.\d+\.\d+$/);
  });
}

/** The guard is needed because `==` in Actions expressions ignores case. */
function expectBranchGuard(guard: Step) {
  const run = (ref: string) => bash(guard.run, { GITHUB_REF: ref, DEFAULT_BRANCH: 'main' }).status;
  expect(guard.env).toEqual({ DEFAULT_BRANCH: '${{ github.event.repository.default_branch }}' });
  expect(run('refs/heads/main')).toBe(0);
  for (const ref of ['refs/heads/Main', 'refs/heads/feature', 'refs/tags/main']) {
    expect(run(ref), ref).not.toBe(0);
  }
}

describe('ci.yml', () => {
  const workflow = load('ci.yml');
  const check = job(workflow, 'check');
  const publish = job(workflow, 'publish');

  it('takes the write token from an environment, on the default branch only', () => {
    expect(check.environment).toBe(
      `\${{ inputs.write-cache && ${ON_DEFAULT} && 'nx-cache-write' || '' }}`,
    );
    expect(step(check, 'Run gates and render report').env).toMatchObject({
      NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN: `\${{ inputs.write-cache && ${ON_DEFAULT} && secrets.NX_CACHE_WRITE_TOKEN || secrets.NX_CACHE_READ_TOKEN }}`,
    });
  });

  it('refuses cache writes from another branch before anything runs', () => {
    expect(check.steps[0]?.if).toBe('inputs.write-cache');
    expectBranchGuard(check.steps[0] ?? {});
  });

  it('hands the cache token to the step that runs Nx and no other', () => {
    const holders = check.steps.filter((s) => JSON.stringify(s).includes('secrets.'));
    expect(holders.map((s) => s.name)).toEqual(['Run gates and render report']);
    expect(JSON.stringify(publish)).not.toContain('secrets.');
  });

  it('publishes only a full run, with code from the default branch', () => {
    expect(publish.if).toBe(
      "${{ always() && needs.check.result != 'cancelled' && inputs.gates == 'all' && (inputs.publish-status || inputs.pr-number != '') }}",
    );
    expect(publish.steps.find((s) => s.uses?.startsWith('actions/checkout@'))?.with).toEqual({
      ref: '${{ github.event.repository.default_branch }}',
      'persist-credentials': false,
    });
    expect(publish.steps.map((s) => s.run ?? '')).toContain(
      'pnpm install --frozen-lockfile --ignore-scripts',
    );
  });

  it('shares no cache with the code under test and never unpacks its artifact', () => {
    for (const { uses, with: options } of publish.steps) {
      expect(uses ?? '').not.toMatch(/actions\/(cache|download-artifact)/);
      expect(options ?? {}).not.toHaveProperty('cache');
    }
  });

  it('takes the artifact id from the upload of this very check', () => {
    expect(check.outputs).toEqual({ 'artifact-id': '${{ steps.report.outputs.artifact-id }}' });
    expect(check.steps.find((s) => s.id === 'report')?.with?.name).toBe('qualitygate-report');
    expect(step(publish, 'Fetch the result as data').env).toMatchObject({
      ARTIFACT_ID: '${{ needs.check.outputs.artifact-id }}',
    });
  });

  it.each([
    // What a re-run leaves when check died before its upload: only the last attempt's artifact.
    ['no id, though an earlier artifact is listed', '', '1'],
    ['an id that is a path', '7/../../9', '1'],
    ['an artifact of another run', '7', '2'],
  ])('refuses %s', (_, id, owner) => {
    const root = mkdtempSync(join(tmpdir(), 'artifact-'));
    try {
      writeFileSync(
        join(root, 'gh'),
        '#!/bin/sh\necho "$*" >> "$CALLS"\ncase "$*" in *workflow_run*) echo "$OWNER";; *"/zip"*) printf zip;; *) echo 7;; esac\n',
        { mode: 0o755 },
      );
      const calls = join(root, 'calls');
      const result = bash(step(publish, 'Fetch the result as data').run, {
        PATH: `${root}:${process.env.PATH ?? ''}`,
        CALLS: calls,
        OWNER: owner,
        ARTIFACT_ID: id,
        RUNNER_TEMP: root,
        GITHUB_REPOSITORY: 'owner/repo',
        GITHUB_RUN_ID: '1',
      });
      expect(result.status).not.toBe(0);
      expect(existsSync(calls) ? readFileSync(calls, 'utf8') : '').not.toContain('/zip');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('reads one file from a hostile artifact and writes none of its paths', () => {
    const root = mkdtempSync(join(tmpdir(), 'artifact-'));
    try {
      const zip = join(root, 'crafted.zip');
      const python = spawnSync('python3', [
        '-I',
        '-c',
        [
          'import sys, zipfile',
          'z = zipfile.ZipFile(sys.argv[1], "w")',
          'z.writestr(".qualitygate-ci/result.json", "{\\"ok\\":true}")',
          'z.writestr("a/../../../escaped", "owned")',
          'z.writestr("../escaped", "owned")',
          'z.close()',
        ].join('\n'),
        zip,
      ]);
      expect(python.status).toBe(0);

      // Stands in for the GitHub CLI: an id for the listing, the crafted zip for the download.
      writeFileSync(
        join(root, 'gh'),
        '#!/bin/sh\ncase "$*" in *"/zip"*) cat "$CRAFTED";; *workflow_run*) echo 1;; *) echo 7;; esac\n',
        { mode: 0o755 },
      );
      const temp = mkdtempSync(join(root, 'temp-'));
      const result = bash(step(publish, 'Fetch the result as data').run, {
        PATH: `${root}:${process.env.PATH ?? ''}`,
        CRAFTED: zip,
        ARTIFACT_ID: '7',
        RUNNER_TEMP: temp,
        GITHUB_REPOSITORY: 'owner/repo',
        GITHUB_RUN_ID: '1',
      });

      expect(result.status, result.stderr).toBe(0);
      expect(readFileSync(join(temp, 'result.json'), 'utf8')).toBe('{"ok":true}');
      expect(readdirSync(temp).sort()).toEqual(['report.zip', 'result.json']);
      expect(existsSync(join(root, 'escaped'))).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

/** Runs the "Choose system packages" step for a `gates` input and returns its outputs. */
function systemPackages(script: string | undefined, gates: string) {
  const root = mkdtempSync(join(tmpdir(), 'needs-'));
  try {
    const output = join(root, 'output');
    writeFileSync(output, '');
    const result = bash(script, { GATES: gates, GITHUB_OUTPUT: output });
    const outputs: Record<string, string> = {};
    for (const line of readFileSync(output, 'utf8').split('\n').filter(Boolean)) {
      const at = line.indexOf('=');
      outputs[line.slice(0, at)] = line.slice(at + 1);
    }
    return { status: result.status, outputs };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const WEBKIT =
  'libayatana-appindicator3-dev librsvg2-dev libssl-dev libwebkit2gtk-4.1-dev libxdo-dev';

describe('ci.yml system packages', () => {
  const check = job(load('ci.yml'), 'check');
  const needs = step(check, 'Choose system packages');
  const choose = (gates: string) => systemPackages(needs.run, gates);

  it.each([
    ['all', `clang-format ${WEBKIT} xvfb`, 'true', 'true'],
    ['', `clang-format ${WEBKIT} xvfb`, 'true', 'true'],
    ['typecheck', '', 'false', 'false'],
    ['lint,typecheck,build', '', 'false', 'false'],
    ['format', 'clang-format', 'false', 'false'],
    ['lint-native', WEBKIT, 'true', 'false'],
    ['tests', WEBKIT, 'true', 'false'],
    ['e2e', 'xvfb', 'false', 'true'],
    [' Tests , e2e,tests ', `${WEBKIT} xvfb`, 'true', 'true'],
  ])('gates=%j installs only what they use', (gates, packages, rust, e2e) => {
    expect(choose(gates)).toEqual({ status: 0, outputs: { packages, rust, e2e } });
  });

  it('knows every gate in .qualitygate.yml and refuses others', () => {
    const config = parse(
      readFileSync(new URL('../../../.qualitygate.yml', import.meta.url), 'utf8'),
    ) as {
      gates: { id: string }[];
    };
    for (const { id } of config.gates) expect(choose(id).status, id).toBe(0);
    for (const bad of ['nope', 'lint;id', 'e2e,unknown'])
      expect(choose(bad).status, bad).not.toBe(0);
  });

  it('takes the gates as data and runs before anything is installed', () => {
    expect(needs.env).toEqual({ GATES: '${{ inputs.gates }}' });
    const firstInstall = check.steps.findIndex((s) => s.name === 'Install Linux packages (cached)');
    expect(check.steps.indexOf(needs)).toBeLessThan(firstInstall);
  });

  it('caches apt packages with an action pinned by commit', () => {
    const apt = step(check, 'Install Linux packages (cached)');
    expect(apt.uses).toMatch(/^awalsh128\/cache-apt-pkgs-action@[0-9a-f]{40}$/);
    expect(apt.if).toBe("steps.needs.outputs.packages != ''");
    expect(apt.with).toMatchObject({ packages: '${{ steps.needs.outputs.packages }}' });
    for (const { run } of check.steps) expect(run ?? '').not.toMatch(/apt-get install/);
  });

  it('skips Rust, Chromium and the display when the gates do not need them', () => {
    const rustCache = check.steps.find((s) => s.uses?.startsWith('Swatinem/rust-cache@'));
    expect(rustCache?.if).toBe("steps.needs.outputs.rust == 'true'");
    expect(step(check, 'Install Playwright Chromium').if).toBe("steps.needs.outputs.e2e == 'true'");
    expect(step(check, 'Run gates and render report').env).toMatchObject({
      NEEDS_DISPLAY: '${{ steps.needs.outputs.e2e }}',
    });
  });

  it.each([
    ['true', 'xvfb-run -a pnpm exec qualitygate run'],
    ['false', 'pnpm exec qualitygate run'],
  ])('wraps the gates in Xvfb only for E2E (NEEDS_DISPLAY=%s)', (display, expected) => {
    const root = mkdtempSync(join(tmpdir(), 'display-'));
    try {
      // Stand-ins that record how they were called and succeed.
      for (const tool of ['xvfb-run', 'pnpm']) {
        writeFileSync(join(root, tool), `#!/bin/sh\necho "${tool} $*" >> "$CALLS"\n`, {
          mode: 0o755,
        });
      }
      const calls = join(root, 'calls');
      const work = mkdtempSync(join(root, 'work-'));
      const run = step(check, 'Run gates and render report').run;
      const result = spawnSync('bash', ['-eo', 'pipefail', '-c', run ?? 'exit 99'], {
        cwd: work,
        env: {
          PATH: `${root}:${process.env.PATH ?? ''}`,
          CALLS: calls,
          GATES: 'all',
          NEEDS_DISPLAY: display,
        },
        encoding: 'utf8',
      });
      expect(result.status, result.stderr).toBe(0);
      expect(readFileSync(calls, 'utf8').split('\n')[0]).toBe(`${expected} --json --no-live`);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('desktop.yml', () => {
  const workflow = load('desktop.yml');
  const plan = job(workflow, 'plan');
  const build = job(workflow, 'build');

  function matrix(macos: string, windows: string) {
    const root = mkdtempSync(join(tmpdir(), 'matrix-'));
    try {
      const output = join(root, 'output');
      const result = bash(step(plan, 'Build the matrix').run, {
        MACOS: macos,
        WINDOWS: windows,
        GITHUB_OUTPUT: output,
      });
      expect(result.status, result.stderr).toBe(0);
      const line = readFileSync(output, 'utf8').trim();
      expect(line.startsWith('matrix=')).toBe(true);
      return JSON.parse(line.slice('matrix='.length)) as {
        include: { name: string; runner: string; 'tauri-bundles': string }[];
      };
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }

  it('builds on Linux by default; macOS and Windows only when asked', () => {
    expect(workflow.on.workflow_dispatch?.inputs).toEqual({
      macos: expect.objectContaining({ type: 'boolean', default: false }) as unknown,
      windows: expect.objectContaining({ type: 'boolean', default: false }) as unknown,
    });
    expect(step(plan, 'Build the matrix').env).toEqual({
      MACOS: '${{ inputs.macos }}',
      WINDOWS: '${{ inputs.windows }}',
    });
    const names = (macos: string, windows: string) =>
      matrix(macos, windows).include.map((entry) => entry.name);
    expect(names('false', 'false')).toEqual(['linux']);
    expect(names('true', 'false')).toEqual(['linux', 'macos']);
    expect(names('false', 'true')).toEqual(['linux', 'windows']);
    expect(names('true', 'true')).toEqual(['linux', 'macos', 'windows']);
  });

  it('runs each entry on its runner with its Tauri bundles', () => {
    expect(matrix('true', 'true').include).toEqual([
      { name: 'linux', runner: 'ubuntu-latest', 'tauri-bundles': 'appimage,deb' },
      { name: 'macos', runner: 'macos-15', 'tauri-bundles': 'dmg' },
      { name: 'windows', runner: 'windows-latest', 'tauri-bundles': 'nsis' },
    ]);
    expect(build.needs).toBe('plan');
    expect(build['runs-on']).toBe('${{ matrix.runner }}');
    expect(build.strategy?.matrix).toBe('${{ fromJSON(needs.plan.outputs.matrix) }}');
    expect(step(build, 'Tauri bundles').env).toMatchObject({
      BUNDLES: '${{ matrix.tauri-bundles }}',
    });
  });

  it('builds through the Nx targets used locally', () => {
    expect(step(build, 'Electron installer').run).toBe(
      'pnpm exec nx run desktop-electron:dist --output-style=static',
    );
    expect(step(build, 'Tauri bundles').run).toBe(
      'pnpm exec nx run desktop-tauri:app:build --output-style=static -- --bundles "$BUNDLES"',
    );
  });

  it('signs nothing: no secrets, no write access, no signing settings', () => {
    const text = JSON.stringify(workflow);
    expect(text).not.toContain('secrets.');
    expect(text).not.toMatch(/CSC_LINK|CSC_KEY_PASSWORD|APPLE_|TAURI_SIGNING|WIN_CSC/);
    for (const { permissions } of Object.values(workflow.jobs)) expect(permissions).toBeUndefined();
    const checkout = build.steps.find((s) => s.uses?.startsWith('actions/checkout@'));
    expect(checkout?.with).toEqual({ 'persist-credentials': false });
    expect(step(build, 'Electron installer').env).toEqual({ CSC_IDENTITY_AUTO_DISCOVERY: 'false' });
  });

  it('caches apt packages with an action pinned by commit, on Linux only', () => {
    const apt = step(build, 'Install Linux packages (cached)');
    expect(apt.uses).toMatch(/^awalsh128\/cache-apt-pkgs-action@[0-9a-f]{40}$/);
    expect(apt.if).toBe("runner.os == 'Linux'");
  });

  it('uploads every installer and fails when one is missing', () => {
    const uploads = build.steps.filter((s) => s.uses?.startsWith('actions/upload-artifact@'));
    expect(uploads.map((s) => s.with?.name)).toEqual([
      'electron-${{ matrix.name }}',
      'tauri-${{ matrix.name }}',
    ]);
    for (const upload of uploads) expect(upload.with?.['if-no-files-found']).toBe('error');
    const paths = uploads.map((s) => String(s.with?.path)).join('\n');
    for (const kind of ['*.AppImage', '*.dmg', '*.exe', 'deb/*.deb', 'nsis/*.exe', 'dmg/*.dmg']) {
      expect(paths).toContain(kind);
    }
  });
});

describe('release.yml', () => {
  const workflow = load('release.yml');
  const dryRun = job(workflow, 'dry-run');
  const build = job(workflow, 'build');
  const release = job(workflow, 'release');
  const nxRelease = step(release, 'nx release');

  it('gives a dry run neither secrets nor write access', () => {
    expect(dryRun.if).toBe('inputs.dry-run');
    expect(dryRun.permissions).toBeUndefined();
    expect(dryRun.environment).toBeUndefined();
    expect(JSON.stringify(dryRun)).not.toContain('secrets.');
    expect(step(dryRun, 'nx release (dry run)').run).toContain('--dry-run');
    const checkout = dryRun.steps.find((s) => s.uses?.startsWith('actions/checkout@'));
    expect(checkout?.with).toMatchObject({ 'persist-credentials': false });
  });

  it('builds what it publishes in a job without secrets or write access', () => {
    expect(build.if).toBe(`\${{ !inputs.dry-run && ${ON_DEFAULT} }}`);
    expect(build.permissions).toBeUndefined();
    expect(build.environment).toBeUndefined();
    expect(JSON.stringify(build)).not.toContain('secrets.');
    expect(JSON.stringify(build)).not.toContain('github.token');
    const checkout = build.steps.find((s) => s.uses?.startsWith('actions/checkout@'));
    expect(checkout?.with).toMatchObject({ 'persist-credentials': false });
    expect(build.steps.map((s) => s.run ?? '')).toContain('pnpm install --frozen-lockfile');
    expect(step(build, 'Build the packages').run).toBe(
      'pnpm exec nx run-many -t build -p tokens ui --output-style=static',
    );
    const upload = build.steps.find((s) => s.uses?.startsWith('actions/upload-artifact@'));
    expect(upload?.with).toMatchObject({ name: 'release-dist', 'if-no-files-found': 'error' });
  });

  it('publishes with credentials but without install scripts', () => {
    expect(release.needs).toBe('build');
    expect(release.steps.map((s) => s.run ?? '')).toContain(
      'pnpm install --frozen-lockfile --ignore-scripts',
    );
    for (const { run } of release.steps) expect(runsInstallScripts(run), run).toBe(false);
    const download = release.steps.find((s) => s.uses?.startsWith('actions/download-artifact@'));
    expect(download?.with).toEqual({ name: 'release-dist', path: 'packages' });
  });

  it('releases from the default branch, through the release environment', () => {
    expect(release.if).toBe(`\${{ !inputs.dry-run && ${ON_DEFAULT} }}`);
    expect(release.environment).toBe('release');
    expectBranchGuard(release.steps[0] ?? {});
    expectBranchGuard(build.steps[0] ?? {});
    for (const { with: options } of [...build.steps, ...release.steps])
      expect(options ?? {}).not.toHaveProperty('cache');
  });

  // npm rejects provenance from a private repository, after Nx has already tagged. To turn it
  // on once the repository is public, add `id-token: write` and NPM_CONFIG_PROVENANCE together.
  it('asks for no OIDC token and no provenance while the repository is private', () => {
    expect(release.permissions).toEqual({ contents: 'write' });
    expect(nxRelease.env).toEqual({
      SPECIFIER: '${{ inputs.specifier }}',
      GITHUB_TOKEN: '${{ secrets.GITHUB_TOKEN }}',
      NODE_AUTH_TOKEN: '${{ secrets.NPM_TOKEN }}',
    });
    expect(read('release.yml')).not.toMatch(/^\s*NPM_CONFIG_PROVENANCE:/m);
  });

  // build's output is what gets published, so it is pinned like the jobs that write.
  it.each(['dry-run', 'build', 'release'])('%s pins every action to a commit SHA', (id) => {
    expectPinned('release.yml', id);
  });

  it('says why it refuses another branch', () => {
    expect(job(workflow, 'refused').if).toBe(`\${{ !inputs.dry-run && ${OFF_DEFAULT} }}`);
  });

  it.each(['dry-run', 'build', 'release'])('%s validates the version before checkout', (id) => {
    const { steps } = job(workflow, id);
    const validate = step(job(workflow, id), 'Validate the version');
    expect(steps.indexOf(validate)).toBeLessThan(steps.findIndex((s) => s.uses !== undefined));
    const check = (SPECIFIER: string) => bash(validate.run, { SPECIFIER }).status;
    for (const good of ['', 'patch', 'minor', '1.2.3', '2.0.0-rc.1']) expect(check(good)).toBe(0);
    for (const bad of ['patch; id', '$(id)', '1.2.3 --otp=1', '--registry=x', 'patch\nid']) {
      expect(check(bad), bad).not.toBe(0);
    }
  });
});

describe('pages.yml', () => {
  const workflow = load('pages.yml');
  const build = job(workflow, 'build');
  const deploy = job(workflow, 'deploy');

  it('builds the web app and Storybook read-only, without secrets or a dependency cache', () => {
    expect(build.if).toBe(`\${{ ${ON_DEFAULT} }}`);
    expect(build.permissions).toBeUndefined();
    expect(build.environment).toBeUndefined();
    expect(JSON.stringify(build)).not.toContain('secrets.');
    expect(JSON.stringify(build)).not.toContain('github.token');
    const checkout = build.steps.find((s) => s.uses?.startsWith('actions/checkout@'));
    expect(checkout?.with).toMatchObject({ 'persist-credentials': false });
    for (const { with: options } of build.steps) expect(options ?? {}).not.toHaveProperty('cache');
    expect(step(build, 'Build Storybook').run).toBe(
      'pnpm exec nx run storybook:build-storybook --output-style=static',
    );
    expect(step(build, 'Build the web app').run).toBe(
      'pnpm exec nx run web-vite:build --output-style=static',
    );
    // The app at the site root, Storybook under /storybook/.
    const assemble = step(build, 'Assemble the site').run ?? '';
    expect(assemble).toContain('cp -R apps/web/vite/dist/. _site/');
    expect(assemble).toContain('cp -R apps/web/storybook/storybook-static/. _site/storybook/');
    const upload = build.steps.find((s) => s.uses?.startsWith('actions/upload-pages-artifact@'));
    expect(upload?.with).toEqual({ path: '_site' });
  });

  it('deploys from the default branch only, with Pages rights and nothing else', () => {
    expect(deploy.needs).toBe('build');
    expect(deploy.if).toBe(`\${{ ${ON_DEFAULT} }}`);
    expect(deploy.permissions).toEqual({ pages: 'write', 'id-token': 'write' });
    expect(deploy.environment).toMatchObject({ name: 'github-pages' });
    expect(deploy.steps.some(({ run }) => /\bpnpm\b/.test(run ?? ''))).toBe(false);
    expect(deploy.steps.some(({ uses }) => uses?.startsWith('actions/checkout@'))).toBe(false);
    expectBranchGuard(build.steps[0] ?? {});
    expectBranchGuard(deploy.steps[0] ?? {});
    expect(job(workflow, 'refused').if).toBe(`\${{ ${OFF_DEFAULT} }}`);
  });

  // build's output is what gets published, so it is pinned like the job that writes.
  it.each(['build', 'deploy'])('%s pins every action to a commit SHA', (id) => {
    expectPinned('pages.yml', id);
  });
});

describe('nx release', () => {
  const root = new URL('../../../', import.meta.url);
  const nx = JSON.parse(readFileSync(new URL('nx.json', root), 'utf8')) as {
    release: {
      projects: string[];
      version: Record<string, unknown>;
      changelog: Record<string, unknown>;
    };
  };

  // Without it the changelog step finds no previous tag and the dry run exits 1.
  it('can make the first release: no previous tag is needed for the changelog', () => {
    expect(nx.release.changelog.automaticFromRef).toBe(true);
  });

  it('builds nothing itself, so no build runs next to the publish credentials', () => {
    expect(nx.release.version).not.toHaveProperty('preVersionCommand');
  });

  it.each(['tokens', 'tailwind-config', 'ui', 'storybook-addon-canvas'])(
    '%s runs no lifecycle script when packed or published',
    (project) => {
      expect(nx.release.projects).toContain(project);
      const manifest = JSON.parse(
        readFileSync(new URL(`packages/${project}/package.json`, root), 'utf8'),
      ) as { scripts?: Record<string, string> };
      const lifecycle = /^(pre|post)?(install|prepare|pack|publish|publishOnly)$/;
      expect(Object.keys(manifest.scripts ?? {}).filter((name) => lifecycle.test(name))).toEqual(
        [],
      );
    },
  );
});
