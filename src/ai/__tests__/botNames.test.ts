import { BOT_NAME_POOL, pickBotName } from '../botNames';

describe('pickBotName', () => {
  it('never returns a name already in use, case-insensitively', () => {
    for (let i = 0; i < 50; i++) {
      const name = pickBotName(['pai', 'JORGE']);
      expect(name.toLocaleLowerCase()).not.toBe('pai');
      expect(name.toLocaleLowerCase()).not.toBe('jorge');
      expect(BOT_NAME_POOL).toContain(name);
    }
  });

  it('falls back to the full pool if every name is somehow already taken', () => {
    const name = pickBotName(BOT_NAME_POOL);
    expect(BOT_NAME_POOL).toContain(name);
  });

  it('never picks the same three names as duplicates when excluding as it goes', () => {
    const used = ['Tu'];
    const picks: string[] = [];
    for (let i = 0; i < 3; i++) {
      const name = pickBotName(used);
      picks.push(name);
      used.push(name);
    }
    expect(new Set(picks).size).toBe(3);
  });
});
