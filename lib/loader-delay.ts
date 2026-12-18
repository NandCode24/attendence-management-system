/**
 * Ensures the meme loader stays visible for at least `ms` milliseconds
 * when run in parallel with server data fetching via Promise.all.
 */
export function minLoaderDelay(ms = 1000): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
