import assert from 'node:assert';
import fs from 'node:fs';
import { analyzeDocumentText, parseNavigationRequest, navigationContext, localExpertContext } from '../lib/localExpertContext.js';

// DOCUMENTS: no text -> honest NO_DOCUMENT_TEXT, never claims a file was read.
let doc = analyzeDocumentText('סכם את המסמך שלי');
assert.strictEqual(doc.available, false);
assert.ok(doc.context.includes('NO_DOCUMENT_TEXT'));

// DOCUMENTS: user-supplied long text is analyzed locally with source stats.
const longText = '# חוזה שכירות\nהצדדים מסכימים לשכר חודשי של 5,000 ₪ החל מ-01/02/2027. ' +
  'השוכר ישלם בכל חודש מראש. '.repeat(12) + 'החוזה יסתיים בתאריך 31/01/2028.';
doc = analyzeDocumentText('נתח את המסמך הבא: ' + longText);
assert.strictEqual(doc.available, true);
assert.ok(doc.words > 40);
assert.deepStrictEqual(doc.headings, ['חוזה שכירות']);
assert.ok(doc.dates.includes('01/02/2027'));
assert.ok(doc.amounts.some((a) => a.includes('5,000')));
assert.ok(doc.context.includes('DOCUMENTS_DATA'));

// NAVIGATION: origin + destination -> public links, no ETA/traffic claim.
let nav = parseNavigationRequest('מסלול מרמת גן אל נתב"ג');
assert.strictEqual(nav.available, true);
assert.ok(nav.destination.includes('נתב'));
assert.ok(nav.links.googleDriving.includes('google.com/maps/dir'));
assert.ok(nav.links.googleTransit.includes('travelmode=transit'));
assert.ok(nav.links.waze.includes('waze.com/ul'));
assert.ok(nav.links.openStreetMap.includes('openstreetmap.org'));
assert.ok(navigationContext('מסלול מרמת גן אל נתב"ג').includes('no live traffic'));

// NAVIGATION: destination only, and no destination at all.
nav = parseNavigationRequest('איך מגיעים לירושלים');
assert.strictEqual(nav.available, true);
assert.ok(nav.destination.includes('ירושלים'));
assert.ok(navigationContext('ניווט').includes('NO_DESTINATION'));

// Wiring: agents.js uses the local context and no longer declares the
// specialists unimplemented.
const agents = fs.readFileSync(new URL('../api/agents.js', import.meta.url), 'utf8');
assert.ok(agents.includes('localExpertContext'));
assert.ok(!agents.includes('יכולת הניווט טרם מומשה'));
assert.ok(!agents.includes('הצע רק מה יהיה נדרש כדי לממש'));
assert.strictEqual(localExpertContext('TASKS', 'x'), '');

console.log('local expert context ok');
