// Flags sales pitches sent through the estimate form. Flagged requests are still
// saved (under "Probably spam" in the admin) but aren't emailed.
//
// Two levels, so a real customer doesn't get caught:
//   PITCH — wording only a salesperson uses. One is enough.
//   HINTS — wording a customer could also use ("came across your website").
//           It takes two, and they're ignored when the person has an Ohio phone
//           number or talks about their own place or a job they want done.
// People who say Google or ChatGPT sent them are customers. Don't flag that.
const PITCH = [
  // search ranking and websites
  /\bseo\b/i,
  /\bsearch engine (?:optimi[sz]ation|rankings?|visibility|marketing)\b/i,
  /\b(google|search) (rank|ranking|rankings)\b/i,
  /\bsearch index\b/i,
  /\bsearch visibility\b/i,
  /\brank(?:ing|ings)? (?:not only )?(?:on|in|at) (?:the )?(?:top|first page|page one|google)/i,
  /\b(?:first|1st) page (?:of|on) google\b/i,
  /\btop (?:of )?google\b/i,
  /\bbacklinks?\b/i,
  /\blink building\b/i,
  /\bguest post/i,
  /\bweb ?design(?:er|ers)?\b/i,
  /\bwebsite (?:design|redesign|development|developer)\b/i,
  /\bredesign (?:your|the) (?:web)?site\b/i,
  /\bwe (?:build|design|create|make|develop) (?:\w+ ){0,2}(?:websites|web ?sites|apps)\b/i,
  /\bbetter (?:web)?site for your (?:business|company)\b/i,
  /\b(?:design|technical|seo)[- ]related issues\b/i,
  /\b(?:boost|increase|improve|improving|grow|strengthen|strengthening) (?:your|its|their) (?:web ?site['’]?s? |business['’]?s? )?(?:traffic|visibility|rankings?)\b/i,
  /\bonline (?:visibility|presence)\b/i,
  /\bwebsite traffic\b/i,
  // marketing, social media, video
  /\bdigital marketing\b/i,
  /\bonline marketing\b/i,
  /\bmarketing (?:services|agency|team|expert|specialist)\b/i,
  /\blead generation\b/i,
  /\b(?:generate|quality|qualified) (?:more )?(?:qualified )?leads\b/i,
  /\bsocial media (?:management|marketing|manager|posts?|growth|accounts?)\b/i,
  /\binstagram (?:presence|growth|report|followers)\b/i,
  /\b(?:instagram|facebook|tiktok|targeted|real) followers\b/i,
  /\bcustomers now ask\b/i,
  /\bppc\b/i,
  /\bgoogle ads (?:management|campaign|expert)\b/i,
  /\b(?:explainer|animated|promo|promotional|engaging|impactful) video\b/i,
  // fake reviews and accounts for sale
  /\breview writer\b/i,
  /\b(?:buy|sell|guarantee on|provide) (?:google |facebook |trustpilot |bbb )+reviews\b/i,
  /\b(?:wa\.me|t\.me)\//i,
  /\baccs ?market\b|\baccbulk\b/i,
  /\b(?:bulk|verified|aged) accounts\b/i,
  // people wanting to buy into the business
  /\bfamily office (?:is|are|has been) (?:looking|interested)\b/i,
  /\b(?:backs|backing) (?!out|up|off)(?:\w+ ){0,2}(?:contractors?|roofing|roofers|trades|companies|businesses)\b/i,
  /\bpartners? (?:and I are interested in (?:backing|investing|acquiring)|thought of a good idea where)\b/i,
  /\byou (?:guys )?still focused on\b/i,
  /\bsynerg/i,
  // loans, software, staffing
  /\b(?:mobile )?app development\b/i,
  /\bvirtual assistants?\b/i,
  /\boutsourc(?:e|ing)\b/i,
  /\bai (?:agents|receptionists?|automations?)\b/i,
  /\bwhoever (?:runs|handles|manages|is in charge)\b/i,
  /\bbusiness (?:loan|funding|financing|line of credit)\b/i,
  /\bmerchant cash\b/i,
  /\bworking capital\b/i,
  /\b(?:crypto|bitcoin|forex)\b/i,
  /\bunsubscribe\b/i,
  /\breply (?:with )?["“']?(?:stop|remove|no)["”']?\b/i,
];

const HINTS = [
  /\b(?:visited|reviewed|going through|went through|looking at|look at|came across|checked out) (?:your|ceccontractors\.com)/i,
  /\bceccontractors\.com\b/i,
  /\breach(?:ing)? out\b/i,
  /\b(?:lot of |good |great )potential\b/i,
  /\bopportunit(?:y|ies)\b/i,
  /\bwe help (?:businesses|companies|contractors)\b/i,
  /\bhelp(?:s|ed)? (?:\w+ )?businesses\b/i,
  /\byour business\b/i,
  /\b(?:send|share|show) (?:you )?(?:some |a few |over )?(?:examples|samples|ideas|details|how it works|previous)\b/i,
  /\bwithout charging\b|\bno (?:upfront|obligation)\b|\bfree (?:report|audit|trial|consultation|demo)\b/i,
  /\b(?:whatsapp|telegram)\b/i,
  /\bif you(?:'|’)?re (?:interested|open to|curious)\b/i,
];

const NON_LATIN = /[Ѐ-ӿ֐-ۿ฀-๿぀-ヿ㐀-鿿가-힯]/;
const OHIO = /^(?:216|220|234|283|326|330|380|419|436|440|513|567|614|740|937)/;
const OWN_PLACE = /\b(?:my|our) (?:\w+ ){0,2}(?:house|home|kitchen|bath|bathroom|basement|attic|deck|porch|patio|stairs?|stairway|staircase|steps|railings?|church|office|restaurant|store|shop|building|condo|garage|living room|dining room|bedroom|property|trim|doors?|windows?|cabinets?)\b/i;
const JOB = /\b(?:quote|estimate|bid|install(?:ed|ing|ation)?|repair(?:s|ed|ing)?|replac(?:e|ed|ing)|remodel(?:ing)?|renovat(?:e|ing)|addition|crown molding|mantel|pergola|built-?ins?|handrail|baseboards?)\b/i;
const PROJECT_TYPES = ['Finish carpentry or millwork', 'Stairs or railings', 'Kitchen or interior remodel', 'Addition or conversion', 'Porch, deck, or patio', 'Historic restoration', 'Commercial or church', 'Repair', 'Something else'];
const TOO_FAST_MS = 3000;

// form: what was sent. openedAt: when the person opened the contact page (ms), if known.
function spamReason(form, openedAt, now = Date.now()) {
  const message = (form.message || '').trim();
  const text = [form.name, form.town, message].filter(Boolean).join('\n');
  if (!text.trim()) return null;
  // "Kind of project" is a list; a person can't send anything that isn't on it.
  if (form.project_type && !PROJECT_TYPES.includes(form.project_type)) return 'Filled in by a bot';
  if (openedAt && now - openedAt < TOO_FAST_MS) return 'Filled in too fast';
  if (/^new message\s*:/i.test(message) || /^(?:https?:\/\/|www\.)\S+$/i.test(message)) return 'Just a link';
  if (PITCH.some(re => re.test(text))) return 'Sales pitch';
  // Greets the website itself ("Hello ceccontractors.com,") — customers greet people.
  if (/^\s*(?:hello|hi|hey|dear|greetings)[\s,]+(?:team )?(?:at )?(?:https?:\/\/)?(?:www\.)?ceccontractors\.com/i.test(message)) return 'Addressed to the website';
  if (NON_LATIN.test(text)) return 'Foreign-language message';
  if (OHIO.test(String(form.phone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')) || OWN_PLACE.test(message) || JOB.test(message)) return null;
  const links = message.match(/https?:\/\/|www\.[a-z0-9-]+\./gi) || [];
  if (links.length >= 2) return 'Several links';
  if (HINTS.filter(re => re.test(message)).length >= 2) return 'Sounds like a sales pitch';
  return null;
}

module.exports = { spamReason, PROJECT_TYPES };
