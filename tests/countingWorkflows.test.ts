import { readFileSync } from 'fs';
import { join } from 'path';

// A push that only changed documentation once restarted two months of counting (December 29, 2026).
describe('the long counting workflows', () => {
  test.each(['full-lichess.yml', 'newest-months.yml', 'merge-months.yml'])('%s starts only by hand', file => {
    const text = readFileSync(join(process.cwd(), '.github/workflows', file), 'utf8');
    const block = text.match(/^on:\n((?: .*\n|\n)+)/m)?.[1] ?? '';
    const triggers = [...block.matchAll(/^ {2}(\w+):/gm)].map(match => match[1]);
    expect(triggers).toEqual(['workflow_dispatch']);
  });
});
