import { stripVTControlCharacters } from 'node:util';
import stringWidth from 'string-width';

// eslint-disable-next-line no-control-regex -- removing control characters is the point
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g;
// xcodebuild prints lines tens of thousands of characters long.
const MAX_LINE = 1000;

/** Makes one line of task output safe to draw inside a terminal layout. */
export function cleanLine(line: string): string {
  const text = stripVTControlCharacters(line).replace(/\t/g, '  ').replace(CONTROL, '').trimEnd();
  return text.length > MAX_LINE ? `${text.slice(0, MAX_LINE)}…` : text;
}

/** Splits a stream into lines. A carriage return (progress bars) also ends a line. */
export function createLineSplitter(onLine: (line: string) => void) {
  let rest = '';
  return {
    push(chunk: string) {
      const parts = (rest + chunk).split(/\r\n|\n|\r/);
      rest = parts.pop() ?? '';
      for (const part of parts) onLine(cleanLine(part));
    },
    end() {
      if (rest) onLine(cleanLine(rest));
      rest = '';
    },
  };
}

/** First local http(s) URL in a line of output. */
export function findLocalUrl(line: string): string | undefined {
  return /https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\]):\d+(?:\/[\w./-]*)?/.exec(line)?.[0];
}

const graphemes = new Intl.Segmenter();
const ASCII = /^[ -~]*$/;

/** Hard-wraps by terminal cells, so one screen row is always one element. */
export function wrapLines(lines: readonly string[], width: number): string[] {
  const size = Math.max(1, width);
  const chunk = new RegExp(`.{1,${String(size)}}`, 'g');
  return lines.flatMap((line) => {
    // Nearly every line is ASCII, where a character is a cell.
    if (ASCII.test(line)) return line.length <= size ? [line] : (line.match(chunk) ?? [line]);

    const rows: string[] = [];
    let row = '';
    let used = 0;
    for (const { segment } of graphemes.segment(line)) {
      const cells = stringWidth(segment);
      if (row && used + cells > size) {
        rows.push(row);
        row = '';
        used = 0;
      }
      row += segment;
      used += cells;
    }
    rows.push(row);
    return rows;
  });
}
