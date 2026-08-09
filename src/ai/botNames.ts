export const BOT_NAME_POOL = ['Pai', 'Néné', 'Picado', 'Tiago', 'CC', 'Só Ricardo', 'Marco', 'Saraiva', 'Jorge'];

/** Picks a random bot name from the fixed pool, excluding whatever's already in use (a human's
 * own name, or another bot already seated) case-insensitively. Falls back to the full pool if
 * every name is somehow already taken — can't happen with 4 seats and 9 names, but keeps this
 * total instead of throwing. Shared between local play (GameController) and the online room
 * server so both name bots the same way. */
export function pickBotName(usedNames: string[]): string {
  const usedLower = new Set(usedNames.map((n) => n.trim().toLocaleLowerCase()));
  const available = BOT_NAME_POOL.filter((n) => !usedLower.has(n.toLocaleLowerCase()));
  const pool = available.length > 0 ? available : BOT_NAME_POOL;
  return pool[Math.floor(Math.random() * pool.length)];
}
