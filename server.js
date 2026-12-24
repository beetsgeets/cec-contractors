const cfg = require('./src/config');
const { seed, reorderSeededPhotos, backfillSlugAliases } = require('./seed/seed');

// First start on an empty database: load the initial jobs and photos.
try {
  const r = seed();
  if (r.seeded) console.log(`Seeded ${r.jobs} jobs, ${r.photos} photos.`);
  const m = reorderSeededPhotos();
  if (m.applied) console.log(`Photo order updated on ${m.jobs} jobs.`);
  const a = backfillSlugAliases();
  if (a.applied) console.log(`Kept ${a.added} old job addresses working.`);
  // One-time each time the filter gets stricter: run open requests through it.
  const { q } = require('./src/db');
  if (q.meta.get('lead_spam_v2') !== '1') {
    const { spamReason } = require('./src/lib/spam');
    let flagged = 0;
    for (const l of q.leads.unarchived()) { const why = spamReason(l); if (why) { q.leads.setSpam(l.id, true, why); flagged++; } }
    q.meta.set('lead_spam_v2', '1');
    if (flagged) console.log(`Moved ${flagged} earlier request(s) to Probably spam.`);
  }
  // One-time: tell Bing about the small jobs page.
  if (q.meta.get('announced_small_jobs') !== '1') {
    require('./src/lib/indexnow').queue(['/small-jobs', '/services', '/']);
    q.meta.set('announced_small_jobs', '1');
  }
} catch (e) {
  console.error('Seeding failed:', e);
}

const app = require('./src/app');
app.listen(cfg.PORT, () => {
  console.log(`CEC Contractors site listening on http://localhost:${cfg.PORT}  (data: ${cfg.DATA_DIR})`);
});
