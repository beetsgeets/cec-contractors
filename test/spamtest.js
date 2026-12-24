// The estimate form's spam filter. Names and numbers are made up.
//   node test/spamtest.js
const { spamReason } = require('../src/lib/spam');
const T = 'Finish carpentry or millwork';
// Real customers, including ones that mention the site, Google, ChatGPT, or use an out-of-state cell.
const customers = [
  ['1st floor trim work.', '2165550100'],
  ['You', ''],
  ['I came across your website and wanted to reach out about getting a quote for a deck.', '7275550100'],
  ['ChatGPT recommended you. Do you do crown molding?', '3105550100'],
  ['An AI assistant told me about your business. We need a railing fixed.', '3105550100'],
  ['Found you in Google search results. Need two interior doors hung.', '4125550100'],
  ['I found your business through a search engine and I was looking at your work. Can you do built-ins?', '4125550100'],
  ['Are you guys still taking on small jobs?', '4405550100'],
  ['Do you guys still do home renovations? We just bought in Mentor.', '6505550100'],
  ['My partner and I are interested in finishing our basement.', '9175550100'],
  ['My partner had an idea for a mudroom off the garage.', '9175550100'],
  ['We are still focused on the kitchen but the stairs are next.', '2165550100'],
  ['We want to open the wall to improve visibility into the living room.', '2165550100'],
  ['I read your Google reviews and liked what I saw. Looking for someone to rebuild our front steps.', '7735550100'],
  ['Here are two ideas we like https://example.com/a https://example.com/b for our staircase', '7735550100'],
  ['Photos: https://example.com/1 https://example.com/2', '2165550100'],
  ['I own an office in Beachwood and need a reception desk. Can you send some examples of your work?', '2125550100'],
  ['Our church needs new handrails. Is there an opportunity to meet next week? Please reach out to me.', '2125550100'],
  ['Can you share some ideas for a mantel? No rush.', '2125550100'],
  ['The last contractor kept backing out on us. Roofing is done, need siding and trim.', '2165550100'],
  ['Do you work with property management companies? Rental in Euclid has rotted porch steps.', '3305550100'],
  ['You can text or WhatsApp me. Door is sticking and frame is cracked.', '2165550100'],
  ['Need a handyman for a few things around the house, door, some trim, a loose railing.', ''],
];
const spam = [
  'Are you guys still taking on roofing work right now?\nP.S. Asking because my dad\'s group backs roofing and yours looked like a fit.',
  'Happy holidays over there. Are you guys still focused on roofing right now?',
  'My family office is looking for one general contractor to partner with this year.',
  'Do you guys still do home renovations? My partners and I are interested in backing general contractors.',
  'My partner thought of a good idea where we might have a lot of synergy.',
  'We build websites, and we could make a better site for your business.',
  'I can take over your social media posts for 4 weeks without charging a retainer.',
  'I am a professional review writer. Lifetime guarantee on Google reviews. https://wa.me/123',
  'Have you ever considered an impactful video to explain what you do?',
  'List your site in Google\'s Search Index so it can appear in web search results.',
  'I was going through your website & I personally see a lot of potential in your website & business.',
  'Did you know customers now ask ChatGPT before making buying decisions?',
  'Which recurring task eats the most time? This is for whoever runs operations.',
  'New message :https://ceccontractors.com/contact:',
  'https://example.com/offer',
  'We can discuss improving your website’s visibility online. May I send some examples?',
];
let bad = 0;
for (const [message, phone] of customers) { const r = spamReason({ name: 'Pat Smith', town: 'Mentor', message, phone, project_type: T }, Date.now() - 60000); if (r) { bad++; console.log('BLOCKED A CUSTOMER:', r, '|', message); } }
for (const message of spam) if (!spamReason({ name: 'Sam', town: 'New York', message, phone: '2125550100', project_type: '' }, Date.now() - 60000)) { bad++; console.log('MISSED:', message); }
const ok = { name: 'Pat', message: 'Need trim work', phone: '2165550100', project_type: T };
if (spamReason({ ...ok, project_type: 'Hey there, saw your page' }) !== 'Filled in by a bot') { bad++; console.log('MISSED: made-up project type'); }
if (spamReason(ok, Date.now() - 1000) !== 'Filled in too fast') { bad++; console.log('MISSED: one-second form'); }
if (spamReason(ok, undefined) || spamReason(ok, Date.now() - 5000)) { bad++; console.log('BLOCKED: normal timing'); }
console.log(`${customers.length} customers, ${spam.length + 2} junk, ${bad} wrong.`);
process.exitCode = bad ? 1 : 0;
