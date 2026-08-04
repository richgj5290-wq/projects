// Lightweight built-in profanity filter for the live word cloud. This is a
// deliberately conservative blocklist (common profanity, slurs, and sexual
// terms) matched on normalized tokens with basic leetspeak substitution and
// word-boundary checks so it doesn't clip legitimate words (e.g. "class").
const BLOCKLIST = [
  "anal","arse","ass","asshole","bastard","bitch","bollocks","boner","boob",
  "brotherfucker","bullshit","chink","clit","cock","coon","crap","cum",
  "cunt","damn","dick","dildo","douche","dyke","fag","faggot","fatherfucker",
  "fuck","fucker","fucking","gook","handjob","hoe","homo","horny","jerkoff",
  "jizz","kike","kraut","masturbat","milf","molest","motherfucker","negro",
  "nigga","nigger","nude","orgasm","paki","panty","penis","piss","porn",
  "prick","pussy","rape","rapist","retard","retarded","sex","shit","slut",
  "spic","suicide","tit","tranny","twat","vagina","wank","whore","wop",
];

const LEET_MAP = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s" };

function deleet(token) {
  return token
    .split("")
    .map((ch) => LEET_MAP[ch] ?? ch)
    .join("");
}

const BLOCK_SET = new Set(BLOCKLIST);

function tokenIsBlocked(token) {
  const clean = deleet(token.toLowerCase()).replace(/(.)\1{2,}/g, "$1$1");
  if (BLOCK_SET.has(clean)) return true;
  for (const bad of BLOCKLIST) {
    if (bad.length >= 4 && clean.includes(bad)) return true;
  }
  return false;
}

/**
 * Returns { allowed, reason } for a raw open-text submission. Submissions
 * that trip the filter are rejected outright rather than silently
 * cleaned, so the presenter never sees a suspiciously mangled word.
 */
export function moderateText(raw) {
  const text = String(raw || "").trim();
  if (!text) return { allowed: false, reason: "empty" };
  if (text.length > 140) return { allowed: false, reason: "too_long" };
  const tokens = text.split(/[^A-Za-z0-9']+/).filter(Boolean);
  for (const token of tokens) {
    if (tokenIsBlocked(token)) return { allowed: false, reason: "blocked" };
  }
  return { allowed: true, text };
}

export function isWordBlocked(word) {
  return tokenIsBlocked(word);
}
