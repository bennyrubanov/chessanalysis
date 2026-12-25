import { Chess } from './cjsmin/chess';
import { gameChunks } from './fileReader';

export * from '../engine/utils';

export function orderObject(unordered) {
  return Object.keys(unordered)
    .sort()
    .reduce((obj, key) => {
      obj[key] = unordered[key];
      return obj;
    }, {});
}

export async function* getHistoriesFromFilePath(path: string) {
  const chess = new Chess();
  const gamesGenerator = gameChunks(path);
  for await (const game of gamesGenerator) {
    chess.loadPgn(game.moves);
    yield chess.history();
  }
}
