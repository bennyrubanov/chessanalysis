import { FileReaderGame } from './types';

// This function is designed to yield a game object with metadata and moves
// from an array of strings, where each string represents either game metadata or moves.
export async function* gameChunks(games: string[]): AsyncGenerator<FileReaderGame> {

  for (const gameData of games) {
    // Split the gameData into lines
    const lines = gameData.split(/\r?\n/).map(line => line.trim());
    let metadata: string[] = [];
    let moves: string = '';

    // Iterate over each line to separate metadata from moves
    for (const line of lines) {
      if (line.startsWith('1.')) {
        // This line contains the moves; assume all subsequent lines are part of the moves
        moves = lines.slice(lines.indexOf(line)).join('\n');
        break;
      } else if (line.startsWith('[')) {
        // This line is part of the metadata
        metadata.push(line);
      }
    }

    // Check if both metadata and moves are present before yielding
    if (metadata.length > 0 && moves.trim() !== '') {
      // console.log('metadata: ', metadata)
      // console.log('moves: ', moves)
      yield {
        metadata,
        moves,
      };
    }
  }
}