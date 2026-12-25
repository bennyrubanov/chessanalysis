import * as fs from 'fs';
import * as path from 'path';
import * as lockfile from 'proper-lockfile';
import { analyzeFile } from './analyzeFile';

/**
 *
 * @param path
 * @returns
 */
export async function main(path: string) {
  console.time('Total Execution Time');
  const results = await analyzeFile(path);
  console.timeEnd('Total Execution Time');
  return results;
}

// for use with running index.ts with test sets and print to console
// if (require.main === module) {
//   main(`data/11.11.23 3 Game Test Set`).then((a) => {});
// }

// for use with running index.ts with test sets & writing to results.json
if (require.main === module) {
  main(`data/11.11.23 3 Game Test Set`).then(async (results) => {
    const now = new Date();
    const milliseconds = now.getMilliseconds();

    const analysisKey = `analysis_${now
      .toLocaleString()
      .replace(/\/|,|:|\s/g, '_')}_${milliseconds}`;
    const resultsPath = path.join(__dirname, 'results.json');

    let existingResults = {};
    if (fs.existsSync(resultsPath)) {
      const fileContent = fs.readFileSync(resultsPath, 'utf8');
      if (fileContent !== '') {
        existingResults = JSON.parse(fileContent);
      }
    }

    existingResults[analysisKey] = results;
    // Use lockfile to prevent concurrent writes
    const release = await lockfile.lock(resultsPath);
    try {
      fs.writeFileSync(resultsPath, JSON.stringify(existingResults, null, 2));
    } finally {
      release();
    }

    console.log(`Analysis ${analysisKey} written to ${resultsPath}.`);
  });
}
