'use strict';
// Prints the jobs for counting every month on Hugging Face, as a GitHub Actions matrix. Lichess's own copy ends in
// September 2025, and the Aix copy has later months.
// Big months are split in two so that a slow machine still finishes within GitHub's 6-hour limit.
const API = 'https://huggingface.co/api/datasets/Lichess/standard-chess-games/tree/main/data';
const NEWER = 'https://huggingface.co/api/datasets/thomasd1/aix-lichess-database/tree/main/low_compression';

async function list(path = '', api = API) {
  const files = [];
  for (let url = `${api}${path}`; url; ) {
    let response = await fetch(url);
    // Hugging Face refuses requests for a while when many come from one address.
    for (let wait = 30; response.status === 429 && wait <= 480; wait *= 2) {
      await new Promise(resolve => setTimeout(resolve, wait * 1000));
      response = await fetch(url);
    }
    if (!response.ok) throw new Error(`${response.status} from ${url}`);
    files.push(...await response.json());
    url = response.headers.get('link')?.match(/<([^>]+)>; rel="next"/)?.[1];
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

async function main() {
  // With a month and part, print that job's files instead.
  const [month, part, parts] = process.argv.slice(2);
  if (month) {
    const [year, number] = month.split('-');
    const files = await list(`/year=${year}/month=${number}`);
    for (const file of files.filter((_, i) => i % Number(parts) === Number(part))) console.log(file.path);
    return;
  }
  const skip = (process.env.SKIP ?? '').split(' ');
  let jobs = [];
  for (const year of await list()) {
    for (const folder of await list(year.path.slice(4))) {
      const files = await list(folder.path.slice(4));
      const count = files.reduce((sum, file) => sum + file.size, 0) > 40e9 ? 2 : 1;
      const name = folder.path.replace(/.*year=(\d+)\/month=(\d+)/, '$1-$2');
      for (let i = 0; i < count; i++) jobs.push({ month: name, part: i, parts: count });
    }
  }
  for (const file of await list('', NEWER)) {
    const month = file.path.match(/_(\d{4}-\d{2})_/)?.[1];
    if (month > '2025-09') jobs.push({ month, part: 0, parts: 1 });
  }
  jobs = jobs.filter(job => !skip.includes(job.month));
  if (jobs.length > 256) throw new Error(`${jobs.length} jobs, and GitHub allows 256`);
  console.log(JSON.stringify({ include: jobs }));
}

main().catch(error => { console.error(error); process.exit(1); });
