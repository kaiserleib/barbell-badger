import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const code = 'export const roll = (): number => Math.random();\n';

async function ruleIds(filePath: string): Promise<string[]> {
  const eslint = new ESLint();
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((m) => m.ruleId ?? '');
}

describe('Math.random lint rule', () => {
  it.each(['src/lift/x.ts', 'src/lift/deep/x.ts'])('fires in %s', async (f) => {
    expect(await ruleIds(f)).toContain('no-restricted-properties');
  });

  // Presentation may roll its own dice (Brick's line picking).
  it.each(['src/coach/x.ts', 'src/content/x.ts', 'src/scenes/x.ts', 'src/gfx/x.ts'])(
    'passes in %s',
    async (f) => {
      expect(await ruleIds(f)).toEqual([]);
    },
  );
});
