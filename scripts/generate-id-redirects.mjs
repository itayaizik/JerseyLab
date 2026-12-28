// Writes one permanent redirect into vercel.json for every shirt, from the
// address it had before slugs (/shirt/<id>) to the one it has now.
//
// Those old pages used to be served in full with a canonical pointing at the
// slug. Google kept more than two hundred of them indexed anyway, next to the
// real page and competing with it. A redirect is not a hint.
//
// Vercel reads vercel.json before the build, so this cannot be a build step.
// Run it and commit the result after renaming shirts:
//   npm run redirects
//
// A new shirt does not need it: its id address was never published, and the
// build still writes a page there with the right canonical.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT, fetchShirts } from './lib/build-data.mjs';
import { shirtPath } from '../src/lib/shirtSlug.js';

const FILE = resolve(ROOT, 'vercel.json');
const ID_ADDRESS = /^\/shirt\/(?:[0-9a-f]{24}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/;

const shirts = await fetchShirts({ label: 'id-redirects' });
if (!shirts.length) {
  console.error('[id-redirects] no shirts came back, vercel.json left as it is');
  process.exit(1);
}

const config = JSON.parse(readFileSync(FILE, 'utf8'));
const kept = config.redirects.filter(r => !ID_ADDRESS.test(r.source));
const added = shirts
  .map(shirt => ({ source: `/shirt/${shirt.id}`, destination: encodeURI(shirtPath(shirt)), permanent: true }))
  .filter(r => ID_ADDRESS.test(r.source) && r.destination !== r.source)
  .sort((a, b) => a.source.localeCompare(b.source));

config.redirects = [...kept, ...added];
writeFileSync(FILE, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
console.log(`[id-redirects] ${added.length} of ${shirts.length} shirts, ${kept.length} other redirects kept`);
