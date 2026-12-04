// "Download PDF" for a report on the page.
// Opens the browser's print dialog showing only the element with class "print-area",
// in the light theme, so the user can pick "Save as PDF".
//
// Usage: printReport('CrackNest Interview Report - TCS', { before, after })
//   before/after: optional callbacks, e.g. to expand collapsed sections for the PDF

export function printReport(fileName, { before, after } = {}) {
  const area = document.querySelector('.print-area');
  if (!area) return;
  const html = document.documentElement;
  const wasDark = html.classList.contains('dark');
  const oldTitle = document.title;

  before?.();

  // Hide everything that isn't the report or one of its parents
  const hidden = [];
  for (let node = area; node && node !== document.body; node = node.parentElement) {
    for (const sibling of node.parentElement.children) {
      if (sibling !== node && !sibling.classList.contains('print-hide')) {
        sibling.classList.add('print-hide');
        hidden.push(sibling);
      }
    }
  }

  // Open every collapsed <details> (e.g. sample answers) so they appear in the PDF
  const opened = [...area.querySelectorAll('details:not([open])')];
  opened.forEach(d => { d.open = true; });

  // Light theme prints better (and saves ink); the page title becomes the PDF file name
  html.classList.add('light');
  html.classList.remove('dark');
  document.title = fileName;

  function restore() {
    hidden.forEach(el => el.classList.remove('print-hide'));
    opened.forEach(d => { d.open = false; });
    if (wasDark) { html.classList.remove('light'); html.classList.add('dark'); }
    document.title = oldTitle;
    window.removeEventListener('afterprint', restore);
    after?.();
  }
  window.addEventListener('afterprint', restore);

  // Give React a moment to apply `before` (e.g. expanding sections) before printing
  setTimeout(() => window.print(), 150);
}
