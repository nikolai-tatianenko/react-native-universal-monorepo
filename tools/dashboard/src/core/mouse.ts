import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';

export interface MouseInput {
  type: 'down' | 'up' | 'move' | 'drag' | 'wheelUp' | 'wheelDown';
  /** Zero-based column. */
  x: number;
  /** Zero-based row. */
  y: number;
}

// Button, drag and hover reporting, in SGR coordinates (no 223-column limit).
export const MOUSE_ON = '\u001b[?1000h\u001b[?1002h\u001b[?1003h\u001b[?1006h';
export const MOUSE_OFF = '\u001b[?1006l\u001b[?1003l\u001b[?1002l\u001b[?1000l';

// eslint-disable-next-line no-control-regex -- terminal reports start with ESC
const REPORT = /\u001b\[<(\d+);(\d+);(\d+)([Mm])/g;
// eslint-disable-next-line no-control-regex -- terminal reports start with ESC
const PARTIAL = /\u001b\[(?:<[\d;]*)?$/;

function decode(code: number, x: number, y: number, released: boolean): MouseInput | undefined {
  // 128 and up are the extra buttons (Back, Forward).
  if (code & 128) return undefined;
  const button = code & 3;
  if (code & 64) {
    // 66 and 67 are horizontal wheel movements.
    if (button > 1) return undefined;
    return { type: button === 0 ? 'wheelUp' : 'wheelDown', x, y };
  }
  if (code & 32) {
    if (button === 3) return { type: 'move', x, y };
    return button === 0 ? { type: 'drag', x, y } : undefined;
  }
  if (button !== 0) return undefined;
  return { type: released ? 'up' : 'down', x, y };
}

/** Separates mouse reports from keyboard input. `rest` is an incomplete report. */
export function splitMouse(data: string) {
  const events: MouseInput[] = [];
  const keys = data.replace(REPORT, (_, code: string, column: string, row: string, end: string) => {
    const event = decode(Number(code), Number(column) - 1, Number(row) - 1, end === 'm');
    if (event) events.push(event);
    return '';
  });
  const rest = PARTIAL.exec(keys)?.[0] ?? '';
  return { events, keys: keys.slice(0, keys.length - rest.length), rest };
}

export type MouseSource = (listener: (event: MouseInput) => void) => () => void;

/**
 * Ink 8 drops mouse reports before `useInput`, so they are taken off stdin here.
 * Ink reads keyboard input from the returned `stdin`.
 */
export function createTerminalInput(source: NodeJS.ReadStream) {
  const emitter = new EventEmitter();
  const stdin = Object.assign(new PassThrough(), {
    isTTY: source.isTTY,
    setRawMode(mode: boolean) {
      source.setRawMode(mode);
      return stdin;
    },
    ref() {
      source.ref();
      return stdin;
    },
    unref() {
      source.unref();
      return stdin;
    },
  });

  let pending = '';
  let flush: NodeJS.Timeout | undefined;
  const onData = (data: string | Buffer) => {
    clearTimeout(flush);
    const { events, keys, rest } = splitMouse(pending + data.toString());
    pending = rest;
    for (const event of events) emitter.emit('mouse', event);
    if (keys) stdin.write(keys);
    // The rest of a report can be late (SSH, a busy machine), so only a bare ESC[ times out.
    if (rest && !rest.includes('<')) {
      flush = setTimeout(() => {
        // Not a mouse report after all (Alt+[).
        stdin.write(pending);
        pending = '';
      }, 50);
    }
  };
  source.setEncoding('utf8');
  source.on('data', onData);

  const onMouse: MouseSource = (listener) => {
    emitter.on('mouse', listener);
    return () => {
      emitter.off('mouse', listener);
    };
  };

  return {
    stdin: stdin as unknown as NodeJS.ReadStream,
    onMouse,
    close() {
      clearTimeout(flush);
      source.off('data', onData);
      source.pause();
      stdin.end();
    },
  };
}
