export const MIN_COLUMNS = 60;
export const MIN_ROWS = 20;
const MIN_LIST = 24;
const MIN_DETAIL = 34;
// Title, status, hint, buttons, spacer and tabs above the log.
const DETAIL_HEADER = 6;

export type Layout = ReturnType<typeof computeLayout>;

/** Every panel size, derived from the terminal size and the dragged divider. */
export function computeLayout(
  columns: number,
  rows: number,
  preferredList: number,
  expanded: boolean,
) {
  const listWidth = Math.max(MIN_LIST, Math.min(preferredList, columns - MIN_DETAIL - 1));
  const detailWidth = expanded ? columns : columns - listWidth - 1;
  const bodyHeight = Math.max(1, rows - 2);
  return {
    columns,
    rows,
    tooSmall: columns < MIN_COLUMNS || rows < MIN_ROWS,
    listWidth,
    detailWidth,
    bodyHeight,
    logWidth: Math.max(2, detailWidth - 2),
    logHeight: Math.max(1, bodyHeight - DETAIL_HEADER),
  };
}
