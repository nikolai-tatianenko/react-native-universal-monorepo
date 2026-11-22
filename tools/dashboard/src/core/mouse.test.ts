import { PassThrough } from 'node:stream';
import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, it, vi } from 'vitest';
import { settle } from '../testing.ts';
import { createTerminalInput, splitMouse, type MouseInput } from './mouse.ts';

const report = (code: number, end = 'M') => `\u001b[<${String(code)};10;5${end}`;

describe('splitMouse', () => {
  it.each([
    [report(0), 'down'],
    [report(0, 'm'), 'up'],
    [report(32), 'drag'],
    [report(35), 'move'],
    [report(64), 'wheelUp'],
    [report(65), 'wheelDown'],
  ])('decodes %j as %s', (data, type) => {
    expect(splitMouse(data).events).toEqual([{ type, x: 9, y: 4 }]);
  });

  it.each([1, 2, 34, 66, 67, 128])('ignores button code %i', (code) => {
    expect(splitMouse(report(code))).toEqual({ events: [], keys: '', rest: '' });
  });

  it('keeps keys around reports and leaves arrows alone', () => {
    expect(splitMouse(`a${report(0)}\u001b[Ab`).keys).toBe('a\u001b[Ab');
  });

  it('holds an incomplete report', () => {
    expect(splitMouse('q\u001b[<0;1')).toEqual({ events: [], keys: 'q', rest: '\u001b[<0;1' });
  });

  it('does not hold a lone Escape', () => {
    expect(splitMouse('\u001b').keys).toBe('\u001b');
  });
});

describe('createTerminalInput', () => {
  function setup() {
    const tty = Object.assign(new PassThrough(), { isTTY: true, setRawMode: vi.fn() });
    const input = createTerminalInput(tty as unknown as NodeJS.ReadStream);
    const keys: string[] = [];
    const events: MouseInput[] = [];
    input.stdin.on('data', (data: Buffer | string) => keys.push(data.toString()));
    input.onMouse((event) => events.push(event));
    return { tty, input, keys, events };
  }

  it('joins a report split across chunks', async () => {
    const { tty, input, keys, events } = setup();
    tty.write('\u001b[<0;1');
    await settle();
    tty.write('0;5Mq');
    await settle();
    expect(events).toEqual([{ type: 'down', x: 9, y: 4 }]);
    expect(keys.join('')).toBe('q');
    input.close();
  });

  it('waits for the rest of a report however late it is', async () => {
    const { tty, input, keys, events } = setup();
    tty.write('\u001b[<0;1');
    await sleep(90);
    tty.write('0;5M');
    await settle();
    expect(events).toHaveLength(1);
    expect(keys).toEqual([]);
    input.close();
  });

  it('releases Alt+[ after a short wait', async () => {
    const { tty, input, keys } = setup();
    tty.write('\u001b[');
    await vi.waitFor(() => expect(keys.join('')).toBe('\u001b['));
    input.close();
  });
});
