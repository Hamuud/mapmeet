// Writes the files that get pasted into Supabase:
//
//   npm run emails
//
// One .html per email, next to this folder, plus subjects.json. Supabase
// doesn't read them from the repository: a change only goes live once it is
// saved under Authentication → Emails in the dashboard.
import { writeFileSync } from 'node:fs';

import { emails } from './emails.mjs';

const out = new URL('../', import.meta.url);

for (const { slug, body } of emails) writeFileSync(new URL(`${slug}.html`, out), body);
writeFileSync(
  new URL('subjects.json', out),
  `${JSON.stringify(Object.fromEntries(emails.map((e) => [e.slug, e.subject])), null, 2)}\n`,
);
console.log(`${emails.length} emails written`);
