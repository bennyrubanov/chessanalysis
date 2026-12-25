import { randomUUID } from 'crypto';
import * as net from 'net';
import { analyzeFile } from './analyzeFile';

/**
 *
 * @param path
 * @returns
 */
export async function main(path: string) {
  // run analysis for the given path
  console.time('Total Execution Time');
  const fileResults = await analyzeFile(path);
  console.timeEnd('Total Execution Time');

  const now = new Date();
  const milliseconds = now.getMilliseconds();

  const analysisKey = `analysis_${now
    .toLocaleString()
    .replace(/\/|,|:|\s/g, '_')}_${milliseconds}_${randomUUID()}`;

  const client = net.createConnection({ port: 8000 });

  console.log('connected to queue server, sending results');

  // Send the task to the queue server
  client.write(JSON.stringify({ results: fileResults, analysisKey }));
  console.log('results sent');
  client.end();
}

// for use with zst_decompresser.js
if (require.main === module) {
  main(process.argv[2]);
}
