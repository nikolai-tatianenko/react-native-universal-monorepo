// Shortcuts follow the physical key, so they also work on a Russian layout.
const RUSSIAN = new Map(
  Object.entries({
    й: 'q',
    к: 'r',
    ч: 'x',
    и: 'b',
    И: 'B',
    Ы: 'S',
    щ: 'o',
    д: 'l',
    Д: 'L',
    ь: 'm',
    е: 't',
    о: 'j',
    л: 'k',
    н: 'y',
    т: 'n',
    х: '[',
    ъ: ']',
    ',': '?',
  }),
);

export const toShortcut = (input: string) => RUSSIAN.get(input) ?? input;
