/** Browser storage that never throws. Where it is blocked, the page remembers only until it is reloaded. */
function memory(open: () => Storage) {
  const instead = new Map<string, string>();
  const attempt = <T>(action: (storage: Storage) => T, fallback: () => T) => {
    try {
      return action(open());
    } catch (error) {
      console.info("This browser does not let the page keep anything after a reload.", error);
      return fallback();
    }
  };
  return {
    get: (key: string) => attempt((storage) => storage.getItem(key), () => instead.get(key) ?? null) ?? undefined,
    set: (key: string, value: string) => attempt((storage) => storage.setItem(key, value), () => void instead.set(key, value)),
    remove: (key: string) => attempt((storage) => storage.removeItem(key), () => void instead.delete(key)),
  };
}

/** Kept until the browser is cleared. */
export const longMemory = memory(() => localStorage);
/** Kept while this tab is open. */
export const tabMemory = memory(() => sessionStorage);
