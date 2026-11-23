/** Extract every registry version, including transitive and optional packages. */
export function registryEntries(lock) {
  return Object.entries(lock.packages ?? {}).flatMap(([key, entry]) => {
    if (!entry.resolution?.integrity || entry.resolution?.tarball?.startsWith('file:')) return [];
    const match = /^(@[^/]+\/[^@]+|[^@]+)@([^()]+)(?:\(.*)?$/.exec(key);
    if (!match) throw new Error(`Cannot identify registry entry: ${key}`);
    return [{ name: match[1], version: match[2] }];
  });
}

export function checkDate(entry, times, now = Date.now(), minutes = 10080) {
  const published = times?.[entry.version];
  const timestamp = typeof published === 'string' ? Date.parse(published) : NaN;
  const status = !Number.isFinite(timestamp)
    ? 'unknown'
    : now - timestamp < minutes * 60000
      ? 'too-new'
      : 'ok';
  return { ...entry, published: published ?? null, status };
}
