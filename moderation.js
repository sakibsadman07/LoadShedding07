const leet = {'0':'o','1':'i','3':'e','4':'a','5':'s','7':'t','@':'a','$':'s','!':'i'};
const squash = s => s.replace(/(.)\1+/gu, '$1');
const words = ['fuck','fuk','fck','shit','bitch','slut','whore','rape','porn','nude','sex','boob','dick','pussy','chod','choda','khanki','চুদ','চোদ','মাগি','খানকি'].map(squash);
const exact = ['magi','bal','cum'];
const threats = ['killyou','killu','sendnude','rapeyou','মেরেফেলব'].map(squash);
const bad = new RegExp(`^(${words.join('|')})(s|er|ed|ing|i)?$`, 'u');

export function moderate(text) {
  const raw = text.normalize('NFKC').replace(/[\u200B-\u200F\uFEFF]/g, '').toLowerCase();
  if (/\S+@\S+\.\S+|https?:|www\.|\.com\b|(\p{Nd}[\s\-().]*){7,}/u.test(raw))
    return 'Sharing contact details or links is not allowed.';
  const tokens = raw.split(/\s+/)
    .map(t => t.replace(/[013457@$!]/g, c => leet[c]).replace(/[^\p{L}\p{M}]/gu, ''))
    .filter(Boolean);
  // join spaced-out letters: "f u c k"
  const joined = [];
  let run = '';
  for (const t of tokens) {
    if (t.length === 1) run += t;
    else { if (run) joined.push(run); joined.push(t); run = ''; }
  }
  if (run) joined.push(run);
  const all = squash(tokens.join(''));
  if (joined.some(t => bad.test(squash(t)) || exact.includes(t)) || threats.some(p => all.includes(p)))
    return 'Message blocked: keep it friendly.';
  return null;
}
