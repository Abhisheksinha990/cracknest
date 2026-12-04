// Reads the visual layout of a resume PDF: fonts, font sizes, alignment, columns,
// margins, line spacing and images. pdf-parse only gives plain text, so this uses
// the pdf.js build that ships inside pdf-parse to get each piece of text with its
// font and position on the page.
//
// Everything is measured from the file itself (no AI, no guessing), so the same
// PDF always gives the same result.
const pdfjs = require('pdf-parse/lib/pdf.js/v2.0.550/build/pdf.js');

const MAX_PAGES = 3;
const PT_PER_INCH = 72;
const BULLET_ONLY = /^[\s•●▪◦○■□➢➤►▶‣⁃∙·\-–—*•]*$/;

// Fonts every ATS and recruiter's PC renders reliably
const SAFE_FONTS = /^(arial|helvetica|calibri|cambria|times|times new roman|georgia|garamond|eb garamond|book antiqua|palatino|palatino linotype|verdana|tahoma|trebuchet|trebuchet ms|segoe ui|aptos|roboto|open sans|lato|source sans|source sans pro|source serif|noto sans|noto serif|inter|carlito|caladea|liberation sans|liberation serif|dejavu sans|dejavu serif|computer modern|latin modern|charter|bitstream charter|merriweather|montserrat|nunito|nunito sans|poppins|raleway|work sans|ibm plex sans|ibm plex serif|pt sans|pt serif|fira sans|helvetica neue|century gothic|corbel|candara|constantia|franklin gothic|gill sans|optima|avenir|avenir next|sf pro|sf pro text|tex gyre .*|nimbus .*)$/;
const DECORATIVE_FONTS = /(comic|script|handwrit|papyrus|impact|brush|chiller|jokerman|curlz|vivaldi|bradley|kristen|harrington|freestyle|mistral|magneto|ravie|snap itc|old english|blackadder|edwardian|lobster|pacifico|dancing|caveat|cursive)/;
const ICON_FONTS = /(awesome|wingding|webding|dingbat|icomoon|material ?icons|glyphicon|ionicons|symbol$|^symbol|zapf ?ding)/;
const MONO_FONTS = /(consolas|courier|mono|menlo|inconsolata|lucida console)/;

// "ABCDEF+TimesNewRomanPS-BoldMT" -> "Times New Roman"
function fontFamily(raw) {
  if (!raw) return 'Unknown';
  let name = String(raw).replace(/^[A-Z]{6}\+/, '');
  if (/^(CMR|CMBX|CMTI|CMSL|CMSS|CMCSC|CMTT|SFRM|SFBX|SFTI)\d*/i.test(name)) return 'Computer Modern';
  if (/^(CMSY|CMMI|CMEX|MSAM|MSBM)\d*/i.test(name)) return 'Math symbols';
  if (/^LM(Roman|Sans|Mono)/i.test(name)) return 'Latin Modern';
  name = name.split(/[-,]/)[0];
  name = name.replace(/(PSMT|PS|MT|Std|Pro|LT|Regular|Bold|Italic|Oblique|Light|Medium|Semibold|SemiBold|Black|Book|Roman)+$/g, '');
  name = name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').trim();
  return name || 'Unknown';
}

const round = (n, step = 0.5) => Math.round(n / step) * step;

function mostCommon(map) {
  let best = null, bestN = -1;
  for (const [k, n] of map) if (n > bestN) { best = k; bestN = n; }
  return best;
}

// Resolve a font id to its real name (pdf.js loads fonts asynchronously)
function realFontName(page, id) {
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(null), 800);
    try {
      page.commonObjs.get(id, obj => { clearTimeout(timer); resolve(obj && (obj.name || obj.loadedName) || null); });
    } catch {
      clearTimeout(timer); resolve(null);
    }
  });
}

// Group text pieces into visual lines, and split each line where there is a big
// horizontal gap (e.g. a right-aligned date, or the gap between two columns).
function buildLines(items) {
  const byRow = [];
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  for (const it of sorted) {
    const row = byRow.find(r => r.page === it.page && Math.abs(r.y - it.y) <= Math.max(2, it.size * 0.3));
    if (row) row.items.push(it); else byRow.push({ page: it.page, y: it.y, items: [it] });
  }
  return byRow.map(row => {
    const its = row.items.sort((a, b) => a.x - b.x);
    const size = mostCommon(its.reduce((m, i) => m.set(round(i.size), (m.get(round(i.size)) || 0) + i.chars), new Map()));
    const segments = [];
    for (const it of its) {
      const seg = segments[segments.length - 1];
      if (seg && it.x - seg.x1 < Math.max(18, size * 2.2)) {
        seg.x1 = Math.max(seg.x1, it.x + it.w); seg.text += it.str; seg.chars += it.chars;
      } else {
        segments.push({ x0: it.x, x1: it.x + it.w, text: it.str, chars: it.chars });
      }
    }
    return { page: row.page, y: row.y, size, segments, items: its, x0: segments[0].x0, x1: segments[segments.length - 1].x1, chars: its.reduce((s, i) => s + i.chars, 0) };
  }).filter(l => l.chars > 0);
}

// Is there a vertical gap in the middle of the page that no text crosses, with
// plenty of text on both sides? That is a two-column layout.
function detectColumns(lines, pageW) {
  const binW = 4;
  const bins = Math.ceil(pageW / binW);
  const cover = new Array(bins).fill(0);
  let total = 0;
  // Use the individual text pieces: lines from two columns sit at the same height
  // and would otherwise be merged across the gap between the columns
  for (const l of lines) {
    const hit = new Set();
    for (const it of l.items) {
      total += it.chars;
      for (let b = Math.floor(it.x / binW); b <= Math.min(bins - 1, Math.floor((it.x + it.w) / binW)); b++) hit.add(b);
    }
    hit.forEach(b => { cover[b] += 1; });
  }
  const from = Math.floor(pageW * 0.25 / binW), to = Math.ceil(pageW * 0.7 / binW);
  const crossLimit = Math.max(1, lines.length * 0.04); // a few full-width lines (name, headings) are fine
  let bestRun = 0, runStart = -1, best = null;
  for (let b = from; b <= to; b++) {
    if (cover[b] <= crossLimit) {
      if (runStart < 0) runStart = b;
      if (b - runStart + 1 > bestRun) { bestRun = b - runStart + 1; best = (runStart + b + 1) / 2 * binW; }
    } else runStart = -1;
  }
  if (bestRun * binW < 10 || best == null) return { twoColumn: false };
  // Sidebars often hold only ~10% of the text, so a small share on one side still counts,
  // as long as each side has several lines of its own
  let left = 0, right = 0, leftLines = 0, rightLines = 0;
  for (const l of lines) {
    let L = 0, R = 0;
    for (const it of l.items) {
      if (it.x + it.w <= best) L += it.chars; else if (it.x >= best) R += it.chars;
    }
    left += L; right += R;
    if (L) leftLines += 1;
    if (R) rightLines += 1;
  }
  const twoColumn = left > total * 0.06 && right > total * 0.06 && leftLines >= 4 && rightLines >= 4;
  return { twoColumn, splitAt: Math.round(best), leftShare: left / total, rightShare: right / total };
}

async function analyzeLayout(buffer) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), disableFontFace: true }).promise;
  const pageCount = doc.numPages;
  const imageOps = new Set([pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintJpegXObject, pdfjs.OPS.paintInlineImageXObject, pdfjs.OPS.paintImageMaskXObject].filter(Boolean));

  const items = [];
  let images = 0, links = [], pageW = 612, pageH = 792;
  const fontNames = new Map();

  for (let p = 1; p <= Math.min(pageCount, MAX_PAGES); p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport(1);
    if (p === 1) { pageW = vp.width; pageH = vp.height; }
    const ops = await page.getOperatorList();
    images += ops.fnArray.filter(f => imageOps.has(f)).length;
    const tc = await page.getTextContent();
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      if (!fontNames.has(it.fontName)) fontNames.set(it.fontName, fontFamily(await realFontName(page, it.fontName)));
      const size = Math.hypot(it.transform[0], it.transform[1]);
      if (size < 1) continue;
      items.push({
        page: p, x: it.transform[4], y: it.transform[5], w: it.width, size,
        str: it.str, chars: it.str.replace(/\s/g, '').length,
        family: fontNames.get(it.fontName), bulletOnly: BULLET_ONLY.test(it.str),
      });
    }
    try {
      const ann = await page.getAnnotations();
      links.push(...ann.filter(a => a.subtype === 'Link' && a.url).map(a => a.url));
    } catch { /* no annotations */ }
    page.cleanup();
  }
  doc.destroy();

  const textItems = items.filter(i => !i.bulletOnly);
  const totalChars = textItems.reduce((s, i) => s + i.chars, 0);
  if (totalChars < 100) return null; // too little real text (e.g. a scanned image)

  // ---- Fonts ----
  const famChars = new Map();
  for (const i of textItems) famChars.set(i.family, (famChars.get(i.family) || 0) + i.chars);
  const fonts = [...famChars.entries()]
    .map(([family, chars]) => ({ family, share: chars / totalChars }))
    .filter(f => f.share >= 0.02 && f.family !== 'Math symbols')
    .sort((a, b) => b.share - a.share);
  const classify = f => {
    const n = f.family.toLowerCase();
    if (ICON_FONTS.test(n)) return 'icon';
    if (DECORATIVE_FONTS.test(n)) return 'decorative';
    if (MONO_FONTS.test(n)) return 'mono';
    if (SAFE_FONTS.test(n)) return 'safe';
    return 'other';
  };
  fonts.forEach(f => { f.kind = classify(f); });
  // icon fonts used for tiny glyphs (phone/email icons) don't reach 2%, so look at all items
  const iconFontUsed = [...famChars.keys()].some(f => ICON_FONTS.test(f.toLowerCase()));

  // ---- Font sizes ----
  const sizeChars = new Map();
  for (const i of textItems) sizeChars.set(round(i.size), (sizeChars.get(round(i.size)) || 0) + i.chars);
  const bodySize = mostCommon(sizeChars);
  const sizesUsed = [...sizeChars.entries()].filter(([, c]) => c / totalChars >= 0.02).map(([s]) => s).sort((a, b) => b - a);
  const tinyChars = textItems.filter(i => i.size < 8.5).reduce((s, i) => s + i.chars, 0);
  const minSize = Math.min(...textItems.filter(i => sizeChars.get(round(i.size)) / totalChars >= 0.02).map(i => round(i.size)));

  // ---- Lines, margins, spacing ----
  const lines = buildLines(textItems);
  const p1 = lines.filter(l => l.page === 1);
  const x0s = lines.map(l => l.x0), x1s = lines.map(l => l.x1);
  const margins = {
    left: Math.min(...x0s) / PT_PER_INCH,
    right: (pageW - Math.max(...x1s)) / PT_PER_INCH,
    top: (pageH - Math.max(...p1.map(l => l.y + l.size))) / PT_PER_INCH,
    bottom: pageCount > 1 ? Math.min(...p1.map(l => l.y)) / PT_PER_INCH : null, // only meaningful on a full page
  };
  const usedHeight = (Math.max(...p1.map(l => l.y + l.size)) - Math.min(...p1.map(l => l.y))) / (pageH - 72);

  const bodyLines = p1.filter(l => Math.abs(l.size - bodySize) <= 0.6).sort((a, b) => b.y - a.y);
  const gaps = [];
  for (let i = 1; i < bodyLines.length; i++) {
    const g = bodyLines[i - 1].y - bodyLines[i].y;
    if (g > 0 && g < bodySize * 3) gaps.push(g / bodySize);
  }
  gaps.sort((a, b) => a - b);
  const lineSpacing = gaps.length ? gaps[Math.floor(gaps.length / 2)] : null;

  // ---- Columns ----
  const columns = detectColumns(p1, pageW);

  // ---- Alignment ----
  // Body lines should start at a few consistent left edges (margin, bullet indent, sub-indent)
  const body = lines.filter(l => l.size <= bodySize + 0.6 && l.chars >= 3);
  const startCounts = new Map();
  for (const l of body) startCounts.set(round(l.x0, 3), (startCounts.get(round(l.x0, 3)) || 0) + 1);
  const topStarts = [...startCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, columns.twoColumn ? 6 : 4).map(([x]) => x);
  const aligned = body.filter(l => topStarts.some(x => Math.abs(l.x0 - x) <= 3)).length;
  const alignedShare = body.length ? aligned / body.length : 1;

  const centerX = pageW / 2;
  const centered = body.filter(l => l.segments.length === 1 && (l.x1 - l.x0) < pageW * 0.75
    && Math.abs((l.x0 + l.x1) / 2 - centerX) < pageW * 0.03 && l.x0 - Math.min(...x0s) > 20);
  const centeredShare = body.length ? centered.length / body.length : 0;

  // Right-hand dates ("Jun 2024 – Aug 2024") should share one right edge
  const DATE = /(19|20)\d{2}|present|current/i;
  const dateSegs = lines.filter(l => l.segments.length > 1).map(l => l.segments[l.segments.length - 1])
    .filter(s => DATE.test(s.text) && s.x0 > pageW * 0.55);
  let datesAligned = null;
  if (dateSegs.length >= 2) {
    const right = new Map();
    for (const s of dateSegs) right.set(round(s.x1, 3), (right.get(round(s.x1, 3)) || 0) + 1);
    const mainRight = mostCommon(right);
    datesAligned = dateSegs.filter(s => Math.abs(s.x1 - mainRight) <= 4).length / dateSegs.length;
  }

  const linkedinLinked = links.some(u => /linkedin\.com/i.test(u));
  const githubLinked = links.some(u => /github\.com/i.test(u));

  return {
    pages: pageCount,
    pageSize: `${Math.round(pageW)}×${Math.round(pageH)}pt`,
    fonts: fonts.map(f => ({ family: f.family, share: Math.round(f.share * 100), kind: f.kind })),
    iconFontUsed,
    bodySize, minSize, sizesUsed,
    tinyShare: tinyChars / totalChars,
    margins: Object.fromEntries(Object.entries(margins).map(([k, v]) => [k, v == null ? null : Math.round(v * 100) / 100])),
    usedHeight: Math.round(usedHeight * 100) / 100,
    lineSpacing: lineSpacing && Math.round(lineSpacing * 100) / 100,
    twoColumn: columns.twoColumn,
    alignedShare: Math.round(alignedShare * 100) / 100,
    centeredShare: Math.round(centeredShare * 100) / 100,
    datesAligned: datesAligned == null ? null : Math.round(datesAligned * 100) / 100,
    dateCount: dateSegs.length,
    images,
    links: links.length, linkedinLinked, githubLinked,
  };
}

module.exports = { analyzeLayout, fontFamily };
