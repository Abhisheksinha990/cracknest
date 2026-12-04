// Deterministic ATS scoring engine.
// Mirrors how commercial scanners (keyword match rate + parse/format/impact checks) grade a resume.
// The same resume + target always produces the same score: no AI involved in the number.
//
// Score out of 100 = Keywords (30) + Impact (30) + Sections & Contact (12) + Format & Layout (28).
// Format & Layout = text checks (11: length, pages, bullet length, clean text, dates)
//                 + layout measured from the PDF by layout.js (17: fonts, sizes, alignment,
//                   columns, margins, spacing).
// Caps: a weak job-description match, or a layout that breaks ATS parsing (two columns,
// tiny text, decorative fonts), limits the overall score however good the rest is.
// Entry point: analyzeResume() at the bottom of this file.

const { SKILLS, SOFT_SKILLS, ROLE_BANKS, ACTION_VERBS, WEAK_PHRASES, CLICHES, SECTION_PATTERNS } = require('./skills');

const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const BULLET_RE = /^\s*([•●▪◦○■□➢➤►▶‣⁃∙·\-–—*]|o\s|\u2022|\uf0b7|\uf0a7|\uf076|\uf0d8)\s*/;
// Dates. No word boundary at the start on purpose: right-aligned dates often come out of the
// PDF glued to the previous word ("VIT Vellore2022 – 2026", "ZohoMay 2025").
const DATE_RE = /(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)\.?\s*'?\d{2,4}\b|\b\d{1,2}\/\d{4}\b|(?<!\d)(19|20)\d{2}\s*[-–—to]+\s*((19|20)\d{2}|present|current|now|ongoing)\b|\bpresent\b/i;

// ── Text helpers ───────────────────────────────────────────────────────────
// Clean up PDF text: fix ligatures/smart quotes, collapse spaces and blank lines
function normalizeText(raw) {
  return String(raw || '')
    .replace(/\uFB01/g, 'fi').replace(/\uFB02/g, 'fl').replace(/\uFB00/g, 'ff')
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .replace(/\r/g, '')
    .replace(/[ \t\u00A0]+/g, ' ')
    .split('\n').map(l => l.trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

const words = s => (s.match(/[A-Za-z0-9][A-Za-z0-9+#.'/-]*/g) || []);

// Cache of compiled regexes, so each skill alias is only compiled once
const compiled = new Map();
function aliasRegex(alias, ambiguous) {
  const key = alias + (ambiguous ? '|a' : '');
  if (compiled.has(key)) return compiled.get(key);
  const e = escapeRe(alias.toLowerCase());
  // Ambiguous tokens (C, R, Go) only count inside list-like context: "Python, C, SQL" / "Languages: Go"
  const re = ambiguous
    ? new RegExp(`(?:^|[,|/•:;(]\\s*)${e}(?=\\s*(?:[,|/•;)]|$))`, 'gm')
    : new RegExp(`(?<![a-z0-9+#])${e}(?![a-z0-9+#]|\\.[a-z])`, 'g');
  compiled.set(key, re);
  return re;
}

// How many times a skill (any of its aliases) appears in the text
function countSkill(lowerText, def) {
  const aliases = Array.isArray(def) ? def : def.aliases;
  const ambiguous = !Array.isArray(def) && def.ambiguous;
  let n = 0;
  for (const a of aliases) {
    const m = lowerText.match(aliasRegex(a, ambiguous));
    if (m) n += m.length;
  }
  return n;
}

// { skillName: count } for every skill found in the text
function extractSkills(text, dict = SKILLS) {
  const lower = text.toLowerCase();
  const found = {};
  for (const [name, def] of Object.entries(dict)) {
    const n = countSkill(lower, def);
    if (n) found[name] = n;
  }
  return found;
}

// ── Structure ──────────────────────────────────────────────────────────────
// Find headings like "Experience" or "Projects".
// owner[i] tells which section line i belongs to.
function detectSections(lines) {
  const sections = {};
  const owner = Array.from({ length: lines.length }, () => 'header');
  let current = 'header';
  lines.forEach((line, i) => {
    const clean = line.replace(/[:\-–—|•_=]+$/g, '').trim();
    const wc = clean.split(/\s+/).filter(Boolean).length;
    if (clean && wc <= 5 && clean.length <= 45) {
      for (const [key, re] of Object.entries(SECTION_PATTERNS)) {
        if (re.test(clean)) {
          current = key;
          sections[key] = sections[key] || { heading: clean, line: i };
          break;
        }
      }
    }
    owner[i] = current;
  });
  return { sections, owner };
}

// Look for email, phone, LinkedIn and GitHub
function detectContact(text) {
  const email = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  const phone = text.match(/(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3,5}\)?[\s-]?)?\d{3,5}[\s-]?\d{4,5}/g);
  const validPhone = (phone || []).find(p => {
    const d = p.replace(/\D/g, '');
    return d.length >= 10 && d.length <= 13 && !/^(19|20)\d{2}(19|20)\d{2}$/.test(d);
  });
  return {
    email: email ? email[0] : null,
    phone: validPhone || null,
    linkedin: /linkedin\.com\/in\/|linkedin\s*[:|]/i.test(text) || /\blinkedin\b/i.test(text),
    github: /github\.com\/[A-Za-z0-9-]+/i.test(text) || /\bgithub\b/i.test(text),
    portfolio: /\b(portfolio|https?:\/\/(?!.*(linkedin|github))[^\s]+|[a-z0-9-]+\.(dev|me|io|vercel\.app|netlify\.app)\b)/i.test(text),
  };
}

// Collect bullet points (joining lines that wrap onto the next line)
function extractBullets(lines, owner) {
  const bullets = [];
  let cur = null;
  lines.forEach((line, i) => {
    if (!line) { cur = null; return; }
    const isBullet = BULLET_RE.test(line);
    if (isBullet) {
      const text = line.replace(BULLET_RE, '').trim();
      if (!text) return; // bullet glyph on its own line; the text follows
      cur = { text, section: owner[i] };
      bullets.push(cur);
    } else if (cur && (/^[a-z(]/.test(line) || /[,\-–&]$|\b(and|with|to|of|for|the|in|using)$/i.test(cur.text))) {
      cur.text += ' ' + line; // wrapped continuation of the previous bullet
    } else {
      cur = null;
    }
  });
  // Lone glyph lines: pdf-parse sometimes emits "•" then the text on the next line
  lines.forEach((line, i) => {
    if (/^[•●▪◦■➢►\-–*]$/.test(line) && lines[i + 1] && !BULLET_RE.test(lines[i + 1])) {
      bullets.push({ text: lines[i + 1], section: owner[i + 1] });
    }
  });

  if (bullets.length >= 3) return { bullets, detected: true };
  // No bullet glyphs: treat sentence-like lines in experience/projects as statements
  const fallback = lines
    .map((l, i) => ({ text: l, section: owner[i] }))
    .filter(b => ['experience', 'projects', 'achievements'].includes(b.section) && words(b.text).length >= 6 && !SECTION_PATTERNS[b.section].test(b.text))
    // Skip role/project title lines: "Intern, Zeta — Jun 2024 – Aug 2024", "CrackNest (React, Node.js)"
    .filter(b => !DATE_RE.test(b.text) && !(words(b.text).length <= 10 && (/\)\s*$/.test(b.text) || /\s[|–—]\s/.test(b.text))));
  return { bullets: fallback, detected: false };
}

// Does the bullet start with a strong verb like "Built", "Led", "Optimized"?
function startsWithActionVerb(text) {
  const first = (text.match(/^[^A-Za-z]*([A-Za-z-]+)/) || [])[1];
  if (!first) return false;
  const w = first.toLowerCase();
  const forms = [w, w + 'ed', w + 'd', w.replace(/y$/, 'ied'), w.replace(/ing$/, 'ed'), w.replace(/ing$/, 'ed').replace(/eed$/, 'ed'), w.replace(/es$/, 'ed'), w.replace(/s$/, 'ed'), w.replace(/s$/, 'd')];
  if (w === 'led' || w === 'lead' || w === 'leading') return true;
  if (w === 'built' || w === 'build' || w === 'building' || w === 'wrote' || w === 'write' || w === 'ran' || w === 'run' || w === 'won' || w === 'cut') return true;
  return forms.some(f => ACTION_VERBS.has(f));
}

// Does the bullet contain a real number/metric? (dates and versions like "HTML5" don't count)
function isQuantified(text) {
  const stripped = text
    .replace(DATE_RE, ' ')
    .replace(/\b(19|20)\d{2}\b/g, ' ')
    .replace(/\b(ES|HTML|CSS|Python|Java|Web|IPv|OAuth|Vue|Angular|Bootstrap|Swift|Web)\s?\d+(\.\d+)?\b/gi, ' ')
    .replace(/\b(s3|ec2|k8s|i18n|a11y|mp3|mp4|h1|h2|b2b|b2c|p2p|3d|2d|1:1)\b/gi, ' ');
  return /[\d]/.test(stripped) || /\b(doubled|tripled|halved|hundreds|thousands|millions|dozens)\b/i.test(stripped);
}

// ── Scoring ────────────────────────────────────────────────────────────────
// Find the skill bank for a role title; the last bank is the generic fallback
function pickRoleBank(role) {
  return ROLE_BANKS.find(b => b.match.test(role || '')) || ROLE_BANKS[ROLE_BANKS.length - 1];
}

// Keywords (30 pts): how many skills from the job description (or the role bank) the resume has
function scoreKeywords({ text, lower, owner, lines, jobDescription, targetRole }) {
  const resumeSkills = extractSkills(text);
  const resumeSoft = extractSkills(text, SOFT_SKILLS);

  // Where do matched skills appear? Skills listed only in the "Skills" section are weaker evidence.
  const outsideSkillsText = lines.filter((_, i) => owner[i] !== 'skills').join('\n');
  const outsideSkills = extractSkills(outsideSkillsText);

  const jd = (jobDescription || '').trim();
  const jdWordCount = words(jd).length;
  let mode = 'role';
  let targets = [];
  let softTargets = [];
  const bank = pickRoleBank(targetRole);

  if (jdWordCount >= 25) {
    const jdSkills = extractSkills(jd);
    const jdLower = jd.toLowerCase();
    targets = Object.entries(jdSkills).map(([name, jdCount]) => {
      const def = SKILLS[name];
      const aliases = Array.isArray(def) ? def : def.aliases;
      // "required / must have / strong" near the skill = must-have
      const mustHave = aliases.some(a => new RegExp(`(required|must|mandatory|strong|proficien|expert|solid)[^.\\n]{0,80}(?<![a-z0-9+#])${escapeRe(a)}(?![a-z0-9+#])`, 'i').test(jdLower));
      return { name, jdCount, weight: jdCount >= 2 || mustHave ? 2 : 1 };
    });
    softTargets = Object.keys(extractSkills(jd, SOFT_SKILLS));
    if (targets.length >= 3) mode = 'jd';
  }
  if (mode === 'role') {
    targets = [...bank.core.map(n => ({ name: n, weight: 2 })), ...bank.extra.map(n => ({ name: n, weight: 1 }))];
    softTargets = ['Communication', 'Teamwork', 'Problem Solving', 'Leadership'];
  }

  const matched = [];
  const missing = [];
  let total = 0, got = 0;
  for (const t of targets) {
    total += t.weight;
    const count = resumeSkills[t.name] || 0;
    if (count) {
      got += t.weight;
      matched.push({ ...t, count, inContext: !!outsideSkills[t.name] });
    } else {
      missing.push(t);
    }
  }
  missing.sort((a, b) => b.weight - a.weight || (b.jdCount || 0) - (a.jdCount || 0));
  matched.sort((a, b) => b.weight - a.weight || b.count - a.count);

  const ratio = total ? got / total : 0;
  // A JD match of ~80% is what recruiters treat as "strong"; role banks are broader, so 75% earns full marks.
  const fullAt = mode === 'jd' ? 0.8 : 0.75;
  const hardPts = Math.min(1, ratio / fullAt) * 23;

  const softMatched = softTargets.filter(s => resumeSoft[s]);
  const softPts = softTargets.length ? Math.min(1, softMatched.length / Math.min(3, softTargets.length)) * 3 : 3;

  // Job-title match: does the resume mention the target title (or its key noun)?
  const role = (targetRole || bank.label).toLowerCase().replace(/[^a-z0-9+#/ ]/g, ' ').trim();
  const roleWords = role.split(/\s+/).filter(w => w.length > 2 && !['and', 'the', 'for', 'senior', 'junior', 'intern', 'trainee', 'associate', 'lead'].includes(w));
  const titleHit = role && (lower.includes(role) || (roleWords.length && roleWords.filter(w => lower.includes(w)).length >= Math.ceil(roleWords.length * 0.67)));
  const titlePts = titleHit ? 4 : 0;

  const pts = hardPts + softPts + titlePts;
  const checks = [
    {
      id: 'hard-skills', label: mode === 'jd' ? 'Hard skills from the job description' : `Hard skills for ${bank.label} roles`,
      points: hardPts, max: 23,
      status: ratio >= fullAt ? 'pass' : ratio >= fullAt * 0.6 ? 'warn' : 'fail',
      detail: `${matched.length} of ${targets.length} keywords found (${Math.round(ratio * 100)}% weighted match).`,
      fix: missing.length ? `Add the ones you genuinely have, in your Skills section and inside a project/experience bullet: ${missing.slice(0, 6).map(m => m.name).join(', ')}.` : null,
    },
    {
      id: 'soft-skills', label: 'Soft skills', points: softPts, max: 3,
      status: softPts >= 3 ? 'pass' : softPts >= 1.5 ? 'warn' : 'fail',
      detail: softTargets.length ? `${softMatched.length} of ${softTargets.length} found${softMatched.length ? ': ' + softMatched.join(', ') : ''}.` : 'The job description lists no soft skills.',
      fix: softPts < 3 ? `Show (don't just list) ${softTargets.filter(s => !resumeSoft[s]).slice(0, 3).join(', ')} through a bullet, e.g. "Collaborated with 4 teammates to…".` : null,
    },
    {
      id: 'job-title', label: 'Job title match', points: titlePts, max: 4,
      status: titleHit ? 'pass' : 'fail',
      detail: titleHit ? `Your resume mentions "${targetRole || bank.label}".` : `"${targetRole || bank.label}" does not appear in your resume.`,
      fix: titleHit ? null : `Recruiters search by title. Put "${targetRole || bank.label}" in your headline or summary.`,
    },
  ];

  return {
    pts, max: 30, checks,
    keywords: {
      mode, roleLabel: bank.label,
      matchRate: Math.round(ratio * 100),
      matched: matched.map(m => ({ name: m.name, count: m.count, weight: m.weight, inContext: m.inContext })),
      missing: missing.map(m => ({ name: m.name, weight: m.weight, jdCount: m.jdCount })),
      softMatched, softMissing: softTargets.filter(s => !resumeSoft[s]),
    },
    resumeSkills: Object.keys(resumeSkills),
  };
}

// Sections (12 pts): contact details and the standard sections an ATS looks for.
// These are basics nearly every resume has, so they carry less weight than content and layout.
function scoreSections({ sections, contact, isTech }) {
  const has = k => !!sections[k];
  const hasExp = has('experience');
  const hasProj = has('projects');
  const checks = [
    { id: 'email', label: 'Email address', max: 2, points: contact.email ? 2 : 0, status: contact.email ? 'pass' : 'fail',
      detail: contact.email ? contact.email : 'No email address found.', fix: contact.email ? null : 'Add a professional email at the top of your resume.' },
    { id: 'phone', label: 'Phone number', max: 2, points: contact.phone ? 2 : 0, status: contact.phone ? 'pass' : 'fail',
      detail: contact.phone ? 'Phone number found.' : 'No phone number found.', fix: contact.phone ? null : 'Add a phone number with country code (e.g. +91 98765 43210).' },
    { id: 'linkedin', label: 'LinkedIn profile', max: 1.5, points: contact.linkedin ? 1.5 : 0, status: contact.linkedin ? 'pass' : 'warn',
      detail: contact.linkedin ? 'LinkedIn found.' : 'No LinkedIn URL found.', fix: contact.linkedin ? null : 'Add your linkedin.com/in/… URL; most recruiters check it.' },
    { id: 'portfolio', label: isTech ? 'GitHub / portfolio link' : 'Portfolio / website', max: 1,
      points: (contact.github || contact.portfolio || !isTech) ? 1 : 0, status: (contact.github || contact.portfolio) ? 'pass' : isTech ? 'warn' : 'pass',
      detail: contact.github ? 'GitHub found.' : contact.portfolio ? 'Portfolio link found.' : 'No GitHub or portfolio link.',
      fix: (contact.github || contact.portfolio || !isTech) ? null : 'Link your GitHub so reviewers can verify your projects.' },
    { id: 'sec-education', label: 'Education section', max: 1.5, points: has('education') ? 1.5 : 0, status: has('education') ? 'pass' : 'fail',
      detail: has('education') ? `Found "${sections.education.heading}".` : 'No section titled "Education".', fix: has('education') ? null : 'Add an "Education" heading. ATS parsers look for standard titles.' },
    { id: 'sec-experience', label: 'Experience / internships section', max: 1.5, points: hasExp ? 1.5 : hasProj ? 1 : 0, status: hasExp ? 'pass' : hasProj ? 'warn' : 'fail',
      detail: hasExp ? `Found "${sections.experience.heading}".` : hasProj ? 'No experience section; projects carry the weight (fine for freshers).' : 'No experience or internship section.',
      fix: hasExp ? null : 'Add internships, freelance or open-source work under "Experience" if you have any.' },
    { id: 'sec-projects', label: 'Projects section', max: 1, points: hasProj ? 1 : hasExp ? 0.5 : 0, status: hasProj ? 'pass' : hasExp ? 'warn' : 'fail',
      detail: hasProj ? `Found "${sections.projects.heading}".` : 'No "Projects" section.', fix: hasProj ? null : 'Add 2–3 projects with the stack used and the result.' },
    { id: 'sec-skills', label: 'Skills section', max: 1.5, points: has('skills') ? 1.5 : 0, status: has('skills') ? 'pass' : 'fail',
      detail: has('skills') ? `Found "${sections.skills.heading}".` : 'No section titled "Skills".', fix: has('skills') ? null : 'Add a "Technical Skills" section grouped by Languages / Frameworks / Tools.' },
  ];
  return { pts: checks.reduce((s, c) => s + c.points, 0), max: 12, checks };
}

// Impact (30 pts): numbers in bullets, action verbs, no weak phrases or clichés
function scoreImpact({ bullets, bulletsDetected, text, keywordResult }) {
  const n = bullets.length;
  const quantified = bullets.filter(b => isQuantified(b.text));
  const action = bullets.filter(b => startsWithActionVerb(b.text));
  const lower = text.toLowerCase();
  const weak = WEAK_PHRASES.filter(p => lower.includes(p));
  const cliches = CLICHES.filter(p => new RegExp(`(?<![a-z])${escapeRe(p)}(?![a-z])`).test(lower));
  const pronouns = (text.match(/(^|[^A-Za-z])(I|me|my|myself)(?=[^A-Za-z]|$)/g) || []).length;

  const avgWords = n ? bullets.reduce((s, b) => s + words(b.text).length, 0) / n : 0;
  const volume = Math.min(1, n / 8); // a couple of perfect bullets should not earn full marks
  const qRatio = n ? quantified.length / n : 0;
  const aRatio = n ? action.length / n : 0;
  const qPts = Math.min(1, qRatio / 0.4) * 12 * volume;
  const aPts = Math.min(1, aRatio / 0.7) * 9 * volume;
  const weakPts = weak.length === 0 ? 4 : weak.length <= 2 ? 2 : 0;

  const matched = keywordResult.keywords.matched;
  const backed = matched.filter(m => m.inContext).length;
  const backedRatio = matched.length ? backed / matched.length : 0;
  const backedPts = Math.min(1, backedRatio / 0.5) * 3;

  const stylePts = Math.max(0, 2 - (pronouns > 2 ? 1 : 0) - (cliches.length > 1 ? 1 : 0));

  const weakestBullets = bullets
    .map(b => ({ ...b, q: isQuantified(b.text), a: startsWithActionVerb(b.text), weak: WEAK_PHRASES.some(p => b.text.toLowerCase().includes(p)) }))
    .filter(b => !b.q || !b.a || b.weak)
    .sort((x, y) => (Number(x.q) + Number(x.a) - Number(x.weak)) - (Number(y.q) + Number(y.a) - Number(y.weak)))
    .slice(0, 4).map(b => b.text.slice(0, 300));

  const checks = [
    { id: 'quantified', label: 'Quantified achievements', max: 12, points: qPts,
      status: qRatio >= 0.4 && n >= 4 ? 'pass' : qRatio >= 0.2 ? 'warn' : 'fail',
      detail: n ? `${quantified.length} of ${n} bullet points include a number or metric (aim for 40%+).` : 'No bullet points detected.',
      fix: qRatio >= 0.4 ? null : 'Add measurable results: users, % faster, time saved, accuracy, rank, dataset size, etc.' },
    { id: 'action-verbs', label: 'Strong action verbs', max: 9, points: aPts,
      status: aRatio >= 0.7 && n >= 4 ? 'pass' : aRatio >= 0.4 ? 'warn' : 'fail',
      detail: n ? `${action.length} of ${n} bullets start with an action verb (aim for 70%+).` : 'No bullet points detected.',
      fix: aRatio >= 0.7 ? null : 'Start each bullet with a verb like Built, Designed, Reduced, Automated, Led.' },
    { id: 'bullets', label: 'Bullet-point structure', max: 0, points: 0,
      // PDF text extraction often drops bullet glyphs, so judge by statement count and length, not the "•" itself
      status: n >= 6 && avgWords <= 35 ? 'pass' : n >= 3 ? 'warn' : 'fail',
      detail: n ? `${n} achievement statements found in experience/projects${bulletsDetected ? '' : ' (bullet symbols not preserved in PDF text; lines analysed instead)'}.` : 'No bullet points detected.',
      fix: n >= 6 && avgWords <= 35 ? null : 'Describe each project/role in 2–4 short bullet points instead of paragraphs.' },
    { id: 'weak-phrases', label: 'Weak / passive phrases', max: 4, points: weakPts,
      status: weak.length === 0 ? 'pass' : weak.length <= 2 ? 'warn' : 'fail',
      detail: weak.length ? `Found: ${weak.map(w => `"${w}"`).join(', ')}.` : 'No weak phrases found.',
      fix: weak.length ? 'Replace "responsible for / worked on / helped" with what you actually did and its result.' : null },
    { id: 'skills-in-context', label: 'Skills backed by experience', max: 3, points: backedPts,
      status: backedRatio >= 0.5 ? 'pass' : backedRatio >= 0.25 ? 'warn' : 'fail',
      detail: matched.length ? `${backed} of ${matched.length} matched skills also appear in a project or experience entry.` : 'No matched skills to check.',
      fix: backedRatio >= 0.5 ? null : 'Mention the tech stack inside project bullets, not only in the Skills list.' },
    { id: 'tone', label: 'Professional tone', max: 2, points: stylePts,
      status: stylePts === 2 ? 'pass' : 'warn',
      detail: [pronouns > 2 ? `${pronouns} first-person pronouns (I/me/my)` : null, cliches.length ? `clichés: ${cliches.join(', ')}` : null].filter(Boolean).join('; ') || 'No pronoun overuse or clichés.',
      fix: stylePts === 2 ? null : 'Drop "I/my" and generic buzzwords; let results show those qualities.' },
  ];
  return {
    pts: qPts + aPts + weakPts + backedPts + stylePts, max: 30, checks,
    stats: { bullets: n, quantified: quantified.length, actionVerbs: action.length, weakPhrases: weak, cliches, pronouns },
    weakestBullets,
  };
}

// Format, text side (11 pts): length, page count, bullet length, clean text, dates
function scoreFormat({ text, pages, bullets, sections, owner, lines }) {
  const wc = words(text).length;
  const lengthPts = wc >= 350 && wc <= 900 ? 3 : (wc >= 250 && wc <= 1100) ? 2 : wc >= 150 ? 1 : 0;
  const pagePts = !pages || pages <= 2 ? 2 : pages === 3 ? 1 : 0;
  const longBullets = bullets.filter(b => words(b.text).length > 40).length;
  const avgLen = bullets.length ? Math.round(bullets.reduce((s, b) => s + words(b.text).length, 0) / bullets.length) : 0;
  const bulletPts = !bullets.length ? 0 : longBullets === 0 && avgLen <= 32 ? 2 : longBullets <= 2 ? 1 : 0.5;
  const junk = (text.match(/\(cid:\d+\)|[\uFFFD\uE000-\uF8FF]/g) || []).length;
  const wordsPerPage = pages ? wc / pages : wc;
  const parseOk = junk < 5 && wordsPerPage >= 120;
  const parsePts = parseOk ? 2 : junk < 20 ? 1 : 0;
  const datedSections = ['experience', 'education'].filter(k => sections[k]);
  const datesFound = datedSections.filter(k => lines.some((l, i) => owner[i] === k && DATE_RE.test(l)));
  const datePts = !datedSections.length ? 1 : datesFound.length === datedSections.length ? 2 : 1;

  const checks = [
    { id: 'length', label: 'Resume length', max: 3, points: lengthPts,
      status: lengthPts === 3 ? 'pass' : lengthPts >= 2 ? 'warn' : 'fail',
      detail: `${wc} words${pages ? ` on ${pages} page${pages > 1 ? 's' : ''}` : ''} (ideal: 350–900 words).`,
      fix: lengthPts === 3 ? null : wc < 350 ? 'Too thin. Add detail on projects, internships and measurable results.' : 'Too long. Cut older or less relevant content.' },
    { id: 'pages', label: 'Page count', max: 2, points: pagePts, status: pagePts === 2 ? 'pass' : 'fail',
      detail: pages ? `${pages} page${pages > 1 ? 's' : ''}.` : 'Unknown.', fix: pagePts === 2 ? null : 'Keep it to 1 page as a fresher, 2 at most with experience.' },
    { id: 'bullet-length', label: 'Concise bullet points', max: 2, points: bulletPts,
      status: bulletPts === 2 ? 'pass' : bulletPts === 1 ? 'warn' : 'fail',
      detail: bullets.length ? `Average ${avgLen} words per bullet; ${longBullets} over 40 words.` : 'No bullets to measure.',
      fix: bulletPts === 2 ? null : 'Keep bullets to 1–2 lines (about 15–30 words).' },
    { id: 'parse', label: 'ATS readability (text extraction)', max: 2, points: parsePts,
      status: parsePts === 2 ? 'pass' : parsePts === 1 ? 'warn' : 'fail',
      detail: parseOk ? 'Text extracted cleanly.' : junk >= 5 ? `${junk} unreadable characters. Icons, special fonts or text-in-images may confuse ATS.` : 'Very little text per page. Is content inside images or text boxes?',
      fix: parsePts === 2 ? null : 'Use a simple single-column template with standard fonts; avoid icons for contact info and text inside images.' },
    { id: 'dates', label: 'Dates on education & experience', max: 2, points: datePts,
      status: datePts === 2 ? 'pass' : 'warn',
      detail: datedSections.length ? `Dates found in ${datesFound.length} of ${datedSections.length} dated sections.` : 'No dated sections detected.',
      fix: datePts === 2 ? null : 'Add start–end dates (e.g. "Jun 2024 – Aug 2024") to every role and degree.' },
  ];
  return { pts: lengthPts + pagePts + bulletPts + parsePts + datePts, max: 11, checks, stats: { words: wc, pages: pages || null, avgBulletWords: avgLen } };
}

// Layout (17 pts): measured from the PDF itself (see layout.js): fonts, sizes,
// alignment, columns, margins and spacing. layout is null when it couldn't be read.
const inch = n => `${n.toFixed(2).replace(/0$/, '')}"`;
function scoreLayout(layout, contact) {
  if (!layout) {
    const unknown = (id, label, max) => ({ id, label, max, points: max / 2, status: 'warn',
      detail: 'Could not read the layout of this PDF.', fix: 'Export your resume straight from Word, Google Docs or Overleaf as a PDF (not a scan or "print to image").' });
    return { pts: 8.5, max: 17, critical: [], checks: [unknown('layout', 'Fonts, alignment and margins', 17)] };
  }
  const critical = []; // problems that make ATS parsing unreliable
  const fonts = layout.fonts.filter(f => f.kind !== 'icon');
  const body = fonts[0];

  // 1. Number of fonts
  const nFonts = fonts.length;
  const fontCountPts = nFonts <= 2 ? 3 : nFonts === 3 ? 1.5 : 0;

  // 2. Font choice
  const decorative = fonts.filter(f => f.kind === 'decorative');
  const monoBody = body && body.kind === 'mono' && body.share >= 30;
  let choicePts = 3;
  const choiceNotes = [];
  if (decorative.length) { choicePts = 0; choiceNotes.push(`decorative font${decorative.length > 1 ? 's' : ''}: ${decorative.map(f => f.family).join(', ')}`); critical.push('decorative fonts'); }
  if (monoBody) { choicePts = Math.min(choicePts, 1); choiceNotes.push(`body text in a code font (${body.family})`); }
  if (body && body.kind === 'other' && !decorative.length) { choicePts = Math.min(choicePts, 2); choiceNotes.push(`"${body.family}" is not a standard font; check it shows correctly on other computers`); }
  if (layout.iconFontUsed) { choicePts = Math.max(0, choicePts - 1); choiceNotes.push('icon font used (phone/email icons are invisible to ATS)'); }

  // 3. Font size
  const bs = layout.bodySize;
  let sizePts = bs >= 10 && bs <= 12 ? 3 : (bs >= 9.5 && bs <= 13) ? 2 : bs >= 9 ? 1 : 0;
  const sizeNotes = [`body text ${bs}pt`];
  if (bs < 9) critical.push('tiny body text');
  if (layout.tinyShare > 0.1 && bs >= 8.5) { sizePts -= 1; sizeNotes.push(`${Math.round(layout.tinyShare * 100)}% of text is under 8.5pt`); }
  if (layout.sizesUsed.length > 4) { sizePts -= 1; sizeNotes.push(`${layout.sizesUsed.length} different sizes (${layout.sizesUsed.join(', ')}pt)`); }
  sizePts = Math.max(0, sizePts);

  // 4. Alignment
  const a = layout.alignedShare;
  let alignPts = a >= 0.9 ? 3 : a >= 0.8 ? 2 : a >= 0.7 ? 1 : 0;
  const alignNotes = [`${Math.round(a * 100)}% of lines start on a consistent left edge`];
  if (layout.centeredShare > 0.25) { alignPts -= 1.5; alignNotes.push(`${Math.round(layout.centeredShare * 100)}% of body lines are centred`); }
  if (layout.datesAligned != null && layout.datesAligned < 0.8) { alignPts -= 1; alignNotes.push(`dates don't line up on the right (${Math.round(layout.datesAligned * 100)}% aligned)`); }
  else if (layout.datesAligned != null) alignNotes.push(`${layout.dateCount} dates right-aligned`);
  alignPts = Math.max(0, alignPts);

  // 5. Columns
  const colPts = layout.twoColumn ? 0 : 2;
  if (layout.twoColumn) critical.push('two-column layout');

  // 6. Margins
  const m = layout.margins;
  const sides = [m.left, m.right, m.top].filter(v => v != null);
  const minM = Math.min(...sides), maxM = Math.max(m.left, m.right);
  let marginPts = 2;
  const marginNotes = [`left ${inch(m.left)}, right ${inch(m.right)}, top ${inch(m.top)}`];
  if (minM < 0.4) { marginPts = 0; marginNotes.push('too tight: text runs close to the edge'); }
  else if (minM < 0.5) { marginPts = 1; marginNotes.push('a little tight'); }
  if (maxM > 1.25) { marginPts = Math.min(marginPts, 1); marginNotes.push('very wide margins waste space'); }
  if (Math.abs(m.left - m.right) > 0.4 && !layout.twoColumn) { marginPts = Math.min(marginPts, 1); marginNotes.push('left and right margins are uneven'); }

  // 7. Spacing and page fill
  let spacePts = 1;
  const spaceNotes = [];
  if (layout.lineSpacing != null) {
    spaceNotes.push(`line spacing ${layout.lineSpacing}×`);
    if (layout.lineSpacing < 1.0) { spacePts = 0; spaceNotes.push('lines are cramped'); }
    else if (layout.lineSpacing > 1.9) { spacePts = 0.5; spaceNotes.push('lines are spread far apart'); }
  }
  if (layout.pages === 1 && layout.usedHeight < 0.55) { spacePts = Math.min(spacePts, 0.5); spaceNotes.push(`only ${Math.round(layout.usedHeight * 100)}% of the page is used`); }

  const st = (pts, max) => pts >= max ? 'pass' : pts >= max / 2 ? 'warn' : 'fail';
  const checks = [
    { id: 'font-count', label: 'Number of fonts', max: 3, points: fontCountPts, status: st(fontCountPts, 3),
      detail: `${nFonts} font${nFonts === 1 ? '' : 's'}: ${fonts.map(f => `${f.family} (${f.share}%)`).join(', ')}.`,
      fix: fontCountPts === 3 ? null : 'Use one font for everything (two at most, e.g. one for headings). Mixed fonts look unplanned.' },
    { id: 'font-choice', label: 'Font choice', max: 3, points: choicePts, status: st(choicePts, 3),
      detail: choiceNotes.length ? `${choiceNotes.join('; ')}.` : `${body ? body.family : 'Standard font'} is clean and ATS-safe.`,
      fix: choicePts === 3 ? null : 'Use a plain font such as Calibri, Arial, Garamond, Cambria or Times New Roman, and write contact details as text instead of icons.' },
    { id: 'font-size', label: 'Font size', max: 3, points: sizePts, status: st(sizePts, 3),
      detail: `${sizeNotes.join('; ')}.`,
      fix: sizePts === 3 ? null : 'Body text at 10–12pt, headings 12–14pt, your name 16–22pt. Avoid going below 9pt to fit more in.' },
    { id: 'alignment', label: 'Alignment', max: 3, points: alignPts, status: st(alignPts, 3),
      detail: `${alignNotes.join('; ')}.`,
      fix: alignPts === 3 ? null : 'Left-align all body text and bullets at the same indent, and put every date at the same right edge (use a right tab stop).' },
    { id: 'columns', label: 'Single-column layout', max: 2, points: colPts, status: layout.twoColumn ? 'fail' : 'pass',
      detail: layout.twoColumn ? 'Two-column or sidebar layout detected. Many ATS read straight across the page and mix lines from both columns.' : 'Single column: ATS will read it in the right order.',
      fix: layout.twoColumn ? 'Move the sidebar content (skills, contact) into normal sections in one column.' : null },
    { id: 'margins', label: 'Margins', max: 2, points: marginPts, status: st(marginPts, 2),
      detail: `${marginNotes.join('; ')}.`,
      fix: marginPts === 2 ? null : 'Keep margins between 0.5" and 1" on every side, the same on left and right.' },
    { id: 'spacing', label: 'Spacing and page fill', max: 1, points: spacePts, status: st(spacePts, 1),
      detail: spaceNotes.length ? `${spaceNotes.join('; ')}.` : 'Spacing looks even.',
      fix: spacePts === 1 ? null : 'Use 1.0–1.15 line spacing with a little space before each section heading.' },
    { id: 'images', label: 'Photos and graphics', max: 0, points: 0, status: layout.images ? 'warn' : 'pass',
      detail: layout.images ? `${layout.images} image${layout.images > 1 ? 's' : ''} found. ATS can't read images, so any text or skill bars inside them are lost.` : 'No images.',
      fix: layout.images ? 'Remove photos, logos and skill bars, or make sure nothing important is only inside an image.' : null },
  ];
  if (contact.linkedin || contact.github) {
    const ok = (!contact.linkedin || layout.linkedinLinked) && (!contact.github || layout.githubLinked);
    checks.push({ id: 'links', label: 'Clickable links', max: 0, points: 0, status: ok ? 'pass' : 'warn',
      detail: ok ? 'LinkedIn/GitHub links are clickable.' : 'Your LinkedIn/GitHub is written but not clickable in the PDF.',
      fix: ok ? null : 'Turn the URLs into hyperlinks before exporting, so recruiters can open them in one click.' });
  }
  return { pts: fontCountPts + choicePts + sizePts + alignPts + colPts + marginPts + spacePts, max: 17, checks, critical };
}

// Main entry: runs all the scorers and combines them into one report
function analyzeResume({ text: rawText, pages, layout = null, jobDescription = '', targetRole = '' }) {
  const text = normalizeText(rawText);
  const lower = text.toLowerCase();
  const lines = text.split('\n');
  const { sections, owner } = detectSections(lines);
  const contact = detectContact(text);
  const { bullets, detected } = extractBullets(lines, owner);
  const bank = pickRoleBank(targetRole);
  const isTech = !['product', 'design'].includes(bank.id) || /develop|engineer|program/i.test(targetRole);

  const kw = scoreKeywords({ text, lower, owner, lines, jobDescription, targetRole });
  const sec = scoreSections({ sections, contact, isTech });
  const imp = scoreImpact({ bullets, bulletsDetected: detected, text, keywordResult: kw });
  const fmt = scoreFormat({ text, pages, bullets, sections, owner, lines });
  const lay = scoreLayout(layout, contact);

  const categories = [
    { id: 'keywords', label: 'Keyword Match', score: kw.pts, max: kw.max, checks: kw.checks },
    { id: 'impact', label: 'Impact & Content', score: imp.pts, max: imp.max, checks: imp.checks },
    { id: 'sections', label: 'Sections & Contact', score: sec.pts, max: sec.max, checks: sec.checks },
    { id: 'format', label: 'Format & Layout', score: fmt.pts + lay.pts, max: fmt.max + lay.max, checks: [...lay.checks, ...fmt.checks] },
  ].map(c => ({
    ...c,
    score: Math.round(c.score),
    checks: c.checks.map(ch => ({ ...ch, points: Math.round(ch.points * 10) / 10 })),
  }));

  let score = Math.max(0, Math.min(100, Math.round(categories.reduce((s, c) => s + c.score, 0))));
  // Against a real job description, a low keyword match decides the outcome no matter how
  // polished the resume is: recruiters filter on match rate first.
  const rate = kw.keywords.matchRate;
  const cap = kw.keywords.mode === 'jd' ? (rate < 40 ? 55 : rate < 60 ? 69 : rate < 75 ? 79 : 100) : 100;
  if (score > cap) {
    categories[0].checks.push({
      id: 'match-cap', label: 'Job match limits your score', points: 0, max: 0, status: 'fail',
      detail: `Your overall score is capped at ${cap} because only ${rate}% of this job's keywords match (raw score was ${score}).`,
      fix: 'Raise the keyword match above 75% for this job to remove the cap.',
    });
    score = cap;
  }
  // A layout that breaks ATS parsing (columns, tiny text, decorative fonts) holds the score
  // back even when the content is strong: the ATS may never see that content correctly.
  const layoutCap = lay.critical.length >= 2 ? 64 : lay.critical.length === 1 ? 74 : 100;
  if (score > layoutCap) {
    categories[3].checks.unshift({
      id: 'layout-cap', label: 'Layout limits your score', points: 0, max: 0, status: 'fail',
      detail: `Your overall score is capped at ${layoutCap} because of: ${lay.critical.join(', ')} (raw score was ${score}).`,
      fix: 'Fix these layout problems and the cap is removed.',
    });
    score = layoutCap;
  }
  const grade = score >= 80 ? 'Excellent' : score >= 65 ? 'Good' : score >= 50 ? 'Needs Work' : 'Poor';

  return {
    score, grade, categories,
    keywords: kw.keywords,
    detectedSkills: kw.resumeSkills,
    sectionsFound: Object.keys(sections),
    contact,
    stats: { ...imp.stats, ...fmt.stats },
    layout,
    weakestBullets: imp.weakestBullets,
    engineVersion: '3.0',
  };
}

module.exports = { analyzeResume, normalizeText, pickRoleBank };
