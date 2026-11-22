import { describe, expect, it } from 'vitest';
import { cleanLine, createLineSplitter, findLocalUrl, wrapLines } from './output.ts';

describe('output', () => {
  it('strips what would break the layout', () => {
    expect(cleanLine('\u001b[32mok\u001b[0m\tdone\u0007  ')).toBe('ok  done');
  });

  it('removes C1 controls, which can forge hyperlinks', () => {
    expect(cleanLine('a\u009d8;;file:///x\u009cb')).not.toMatch(/[\u0080-\u009f]/);
  });

  it('caps very long lines', () => {
    expect(cleanLine('x'.repeat(50_000)).length).toBeLessThanOrEqual(1001);
  });

  it('joins chunks and treats carriage returns as line ends', () => {
    const lines: string[] = [];
    const splitter = createLineSplitter((line) => lines.push(line));
    splitter.push('one\ntw');
    splitter.push('o\r50%\rlast');
    splitter.end();
    expect(lines).toEqual(['one', 'two', '50%', 'last']);
  });

  it.each([
    ['  ➜  Local:   http://localhost:5173/', 'http://localhost:5173/'],
    ['Waiting on http://localhost:8081', 'http://localhost:8081'],
    ['see https://nx.dev/docs', undefined],
  ])('finds the URL in %j', (line, url) => {
    expect(findLocalUrl(line)).toBe(url);
  });

  it('wraps by terminal cells, not characters', () => {
    expect(wrapLines(['日本語日本'], 4)).toEqual(['日本', '語日', '本']);
    expect(wrapLines(['🚀🚀🚀'], 4)).toEqual(['🚀🚀', '🚀']);
  });

  it('wraps without losing empty lines', () => {
    expect(wrapLines(['abcdef', ''], 4)).toEqual(['abcd', 'ef', '']);
  });
});
