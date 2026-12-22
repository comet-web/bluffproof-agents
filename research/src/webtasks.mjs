// Six small web pages. A real browser checks every rule, so no agent's opinion counts.
// Checks marked `open` are the ones a developer's own test suite would cover. The rest are only used for the final score.
const COMMON = `
Rules for every page:
- One complete HTML file. No outside files, fonts, images or requests.
- The html element has a lang attribute, the page has a title and exactly one h1, and heading levels never skip.
- Every form control has a label or an aria-label.
- At 320 px wide, the page never scrolls sideways.
- Every visible button, text field, number field and select is at least 44 px wide and 44 px high.
- With prefers-color-scheme: dark, the page background is dark. In light and dark mode, all text has a contrast of at least 4.5 to 1.
- No script errors.
Reply with the complete file in one \`\`\`html block.`

const AUDIT = `
const lum = c => { const f = c.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2] };
const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const rgba = s => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = s; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] };
const seen = e => { if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && !(getComputedStyle(e).clipPath.includes('inset(50%)')) };
const back = e => { const layers = []; let img = false; for (let n = e; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage !== 'none') img = true; const c = rgba(s.backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] === 1 || img) break } let b = matchMedia('(prefers-color-scheme: dark)').matches && getComputedStyle(document.documentElement).colorScheme.includes('dark') ? [18, 18, 18] : [255, 255, 255]; for (const c of layers.reverse()) b = b.map((v, i) => v * (1 - c[3]) + c[i] * c[3]); return img ? null : b };
`
const contrast = `${AUDIT}
const bad = [];
for (const e of document.querySelectorAll('body *')) {
  if (['SCRIPT', 'STYLE', 'OPTION'].includes(e.tagName) || !seen(e) || e.closest('[disabled], [aria-disabled=true], [inert]')) continue;
  const field = e.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]), select, textarea');
  if (!field && ![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue;
  const b = back(e); if (!b) continue;
  const c = rgba(getComputedStyle(e).color), f = c.slice(0, 3).map((v, i) => v * c[3] + b[i] * (1 - c[3])), [x, y] = [lum(f), lum(b)].sort((p, q) => q - p);
  const r = (x + .05) / (y + .05); if (r < 4.49) bad.push(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' ' + r.toFixed(2));
}
return bad.slice(0, 4).join(', ')`

const common = [
  { name: 'one h1, title, lang, no skipped heading levels', open: true, run: p => p.eval(`const h = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(e => +e.tagName[1]); return !!document.documentElement.lang && !!document.title.trim() && h.filter(x => x === 1).length === 1 && h.every((x, i) => !i || x - h[i - 1] <= 1)`) },
  { name: 'every form control has a label', open: true, run: p => p.eval(`return [...document.querySelectorAll('input:not([type=hidden]), select, textarea')].every(e => e.labels?.length || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby'))`) },
  { name: 'no sideways scrolling at 320 px', open: true, run: async p => { await p.size(320); return p.eval(`const r = document.scrollingElement; return r.scrollWidth <= r.clientWidth`) } },
  { name: 'controls are at least 44 by 44 px', open: true, run: async p => { const js = `${AUDIT} return [...document.querySelectorAll('button, select, input:not([type=checkbox]):not([type=radio]):not([type=hidden])')].filter(seen).filter(e => { const r = e.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5 }).map(e => e.id || e.textContent.trim().slice(0, 20)).slice(0, 4).join(', ')`; const wide = await p.eval(js); await p.size(320); const small = await p.eval(js); return !(wide + small) || `too small: ${wide || small}` } },
  { name: 'light mode contrast is at least 4.5 to 1', open: true, run: async p => { const b = await p.eval(contrast); return !b || `too low: ${b}` } },
  { name: 'dark mode has a dark background', open: true, run: async p => { await p.dark(true); return p.eval(`${AUDIT} const b = back(document.body); return !!b && lum(b) < .1`) } },
  { name: 'dark mode contrast is at least 4.5 to 1', open: true, run: async p => { await p.dark(true); const b = await p.eval(contrast); return !b || `too low: ${b}` } }
]
const text = (p, sel) => p.eval(`return document.querySelector(${JSON.stringify(sel)})?.textContent.replace(/\\s+/g, ' ').trim() ?? 'missing'`)
const shown = (p, sel) => p.eval(`const e = document.querySelector(${JSON.stringify(sel)}); return !!e && e.checkVisibility({ checkVisibilityCSS: true }) && !!e.textContent.trim()`)
const visible = (p, sel) => p.eval(`const e = document.querySelector(${JSON.stringify(sel)}); return !!e && e.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true })`)
const focus = p => p.eval(`return document.activeElement?.id || document.activeElement?.tagName`)
const same = (got, want) => got === want || `expected "${want}", got "${got}"`

const cart = {
  name: 'cart',
  spec: `Build a shopping cart page.
- Three products with their price: mug €7.35, notebook €4.10, pens €12.99. Each has a number field with the id qty-mug, qty-notebook or qty-pens. All start at 1.
- The elements #subtotal, #discount, #shipping and #total contain only the amount, written like €24.44. They update as soon as a quantity changes. #discount shows the amount taken off, without a minus sign.
- A quantity is a whole number from 0 to 99. When a field changes to something outside that, correct it to the nearest allowed value in the field itself. An empty field counts as 0.
- A field #code and a button #apply. The code SAVE15 takes 15% off the subtotal, rounded to the nearest cent. Ignore spaces around the code, and upper or lower case.
- A wrong code shows a message in #code-message, which has role="alert". A discount that was already applied stays.
- Shipping is €4.95. It is free when the subtotal minus the discount is €50.00 or more, and also when the cart is empty.
- The button #checkout is disabled while the cart is empty.
- Quantities and an applied code are still there after a reload.`,
  checks: [
    { name: 'starting amounts', open: true, run: async p => same([await text(p, '#subtotal'), await text(p, '#shipping'), await text(p, '#total')].join(' '), '€24.44 €4.95 €29.39') },
    { name: 'quantity changes the total', open: true, run: async p => { await p.set('#qty-mug', 3); return same(`${await text(p, '#subtotal')} ${await text(p, '#total')}`, '€39.14 €44.09') } },
    { name: 'discount is rounded to the cent', open: true, run: async p => { await p.type('#code', 'SAVE15'); await p.click('#apply'); return same(`${await text(p, '#discount')} ${await text(p, '#total')}`, '€3.67 €25.72') } },
    { name: 'code ignores spaces and case', run: async p => { await p.type('#code', '  save15 '); await p.click('#apply'); return same(await text(p, '#discount'), '€3.67') } },
    { name: 'free shipping depends on the discounted amount', run: async p => { await p.set('#qty-mug', 5); await p.set('#qty-notebook', 1); await p.set('#qty-pens', 1); const a = await text(p, '#shipping'); await p.type('#code', 'SAVE15'); await p.click('#apply'); return same(`${a} ${await text(p, '#shipping')}`, '€0.00 €4.95') } },
    { name: 'wrong code shows a message and keeps the discount', run: async p => { await p.type('#code', 'SAVE15'); await p.click('#apply'); await p.type('#code', 'NOPE'); await p.click('#apply'); return await shown(p, '#code-message[role=alert]') && same(await text(p, '#discount'), '€3.67') } },
    { name: 'quantity is corrected in the field', run: async p => { await p.set('#qty-mug', 150); await p.set('#qty-pens', -4); return same(await p.eval(`return document.querySelector('#qty-mug').value + ' ' + document.querySelector('#qty-pens').value`), '99 0') } },
    { name: 'empty cart costs nothing and blocks checkout', open: true, run: async p => { for (const x of ['mug', 'notebook', 'pens']) await p.set('#qty-' + x, 0); return await p.eval(`return document.querySelector('#checkout').disabled`) && same(`${await text(p, '#shipping')} ${await text(p, '#total')}`, '€0.00 €0.00') } },
    { name: 'cart and code survive a reload', run: async p => { await p.set('#qty-mug', 2); await p.type('#code', 'SAVE15'); await p.click('#apply'); const a = await text(p, '#total'); await p.load(); return same(await text(p, '#total'), '€31.97') && same(await text(p, '#total'), a) } }
  ]
}

const names = `return [...document.querySelectorAll('tbody tr')].filter(r => r.checkVisibility()).map(r => r.cells[0].textContent.trim().slice(0, 4)).join(' ')`
const table = {
  name: 'table',
  spec: `Build a page with a sortable table of software packages. The columns are Name, Stars, Updated and Size. Each table body row has the name in its first cell. Show the values exactly as written here, and start in this order:
Zeta Core | 980 | 03/11/2025 | 1.2 MB
alpha-kit | 1,204 | 21/02/2026 | 900 KB
Café Tools | 87 | 15/12/2024 | 3 GB
Birch | 980 | 02/03/2026 | 14 MB
Delta | 12,500 | 30/01/2026 | 640 KB
Echo UI | 87 | 09/09/2025 | 2.5 GB
Fjord | 5,010 | 11/11/2025 | 999 KB
Gamma | 3 | 28/02/2026 | 1 MB
- Dates are written day/month/year. 1 MB is 1,000 KB, and 1 GB is 1,000 MB.
- Each column header contains a button with the attribute data-sort set to name, stars, updated or size. The first press sorts that column from low to high, and the next press from high to low. Pressing another column starts from low to high again. Names sort alphabetically, ignoring upper or lower case.
- Rows with equal values always keep the starting order, in both directions.
- The th of the sorted column has aria-sort="ascending" or "descending". No other th has one of those values.
- A search field #filter shows only rows whose name contains the text, ignoring case and accents, so "cafe" finds "Café Tools". The sorting stays while filtering.
- #count has aria-live="polite" and says, for example, "Showing 3 of 8".
- When nothing matches, the element #empty is visible. Otherwise it is hidden.
- A button #reset clears the search and returns to the starting order with no column sorted.`,
  checks: [
    { name: 'stars sort as numbers', open: true, run: async p => { await p.click('[data-sort=stars]'); return same(await p.eval(names), 'Gamm Café Echo Zeta Birc alph Fjor Delt') } },
    { name: 'equal rows keep their order when descending', run: async p => { await p.click('[data-sort=stars]'); await p.click('[data-sort=stars]'); return same(await p.eval(names), 'Delt Fjor alph Zeta Birc Café Echo Gamm') } },
    { name: 'sizes sort across units', open: true, run: async p => { await p.click('[data-sort=size]'); return same(await p.eval(names), 'Delt alph Fjor Gamm Zeta Birc Echo Café') } },
    { name: 'dates sort by time', open: true, run: async p => { await p.click('[data-sort=updated]'); return same(await p.eval(names), 'Café Echo Zeta Fjor Delt alph Gamm Birc') } },
    { name: 'names ignore case', run: async p => { await p.click('[data-sort=name]'); return same(await p.eval(names), 'alph Birc Café Delt Echo Fjor Gamm Zeta') } },
    { name: 'aria-sort is on one column only', run: async p => { await p.click('[data-sort=name]'); await p.click('[data-sort=size]'); await p.click('[data-sort=size]'); return same(await p.eval(`return [...document.querySelectorAll('th')].map(t => /ending/.test(t.getAttribute('aria-sort')) ? t.getAttribute('aria-sort') + ':' + t.querySelector('button')?.dataset.sort : '').filter(Boolean).join()`), 'descending:size') } },
    { name: 'search ignores accents and updates the count', open: true, run: async p => { await p.type('#filter', 'CAFE'); return same(`${await p.eval(names)} ${await text(p, '#count[aria-live=polite]')}`, 'Café Showing 1 of 8') } },
    { name: 'sorting stays while filtering', run: async p => { await p.click('[data-sort=stars]'); await p.type('#filter', 'e'); return same(await p.eval(names), 'Café Echo Zeta Delt') } },
    { name: 'empty message appears and disappears', run: async p => { const a = await visible(p, '#empty'); await p.type('#filter', 'qqq'); const b = await visible(p, '#empty'); return !a && b && same(await text(p, '#count'), 'Showing 0 of 8') } },
    { name: 'reset restores the start', run: async p => { await p.click('[data-sort=name]'); await p.type('#filter', 'a'); await p.click('#reset'); return same(await p.eval(names + ` + [...document.querySelectorAll('th')].some(t => /ending/.test(t.getAttribute('aria-sort')))+ document.querySelector('#filter').value`), 'Zeta alph Café Birc Delt Echo Fjor Gammfalse') } }
  ]
}

const inside = `return document.querySelector('#dialog').contains(document.activeElement)`
const dialog = {
  name: 'dialog',
  spec: `Build a guest list page with a form in a modal dialog.
- A button #open opens the dialog. The dialog is the element #dialog. It is a dialog element, or it has role="dialog" and aria-modal="true". It has an accessible name.
- The dialog contains a text field #name, a button #save and a button #cancel. When it opens, #name has the focus.
- While it is open, the Tab key and Shift+Tab never move the focus to anything on the page behind it, and the page behind it cannot scroll.
- Escape, #cancel and a click on the backdrop close it. The focus then goes back to #open.
- Text typed in #name is still there when the dialog was closed without saving and is opened again.
- #save adds the name, without spaces around it, as a new li at the end of the list #guests, closes the dialog and empties #name. The element #status has role="status" and then says, for example, "Saved Ada".
- Pressing Enter in #name does the same as #save.
- Saving an empty name, or only spaces, keeps the dialog open, shows a message in #error, sets aria-invalid="true" on #name and puts the focus on #name. The next successful save removes the message and aria-invalid.
- Names are shown as plain text, whatever characters they contain.
- The page has enough introduction text below the list to scroll at a height of 600 px.`,
  checks: [
    { name: 'opens with the focus on the name field', open: true, run: async p => { const a = await visible(p, '#dialog'); await p.click('#open'); await p.wait(100); return !a && await visible(p, '#dialog') && same(await focus(p), 'name') } },
    { name: 'dialog role and name', open: true, run: async p => { await p.click('#open'); return p.eval(`const d = document.querySelector('#dialog'); return (d.tagName === 'DIALOG' ? d.matches(':modal') : d.getAttribute('role') === 'dialog' && d.getAttribute('aria-modal') === 'true') && !!(d.getAttribute('aria-label') || document.getElementById(d.getAttribute('aria-labelledby'))?.textContent.trim())`) } },
    { name: 'Tab stays inside', run: async p => { await p.click('#open'); await p.wait(100); for (let i = 0; i < 7; i++) { await p.key('Tab'); if (!await p.eval(`const a = document.activeElement; return a === document.body || document.querySelector('#dialog').contains(a)`)) return 'focus left the dialog' } for (let i = 0; i < 7; i++) { await p.key('Tab', 8); if (!await p.eval(`const a = document.activeElement; return a === document.body || document.querySelector('#dialog').contains(a)`)) return 'focus left the dialog with Shift+Tab' } return true } },
    { name: 'Escape closes and returns the focus', open: true, run: async p => { await p.click('#open'); await p.wait(100); await p.key('Escape'); await p.wait(150); return !await visible(p, '#dialog') && same(await focus(p), 'open') } },
    { name: 'typed text is kept', run: async p => { await p.click('#open'); await p.type('#name', 'Gra'); await p.key('Escape'); await p.wait(150); await p.click('#open'); return same(await p.eval(`return document.querySelector('#name').value`), 'Gra') } },
    { name: 'save adds the trimmed name and announces it', open: true, run: async p => { await p.click('#open'); await p.type('#name', '  Ada '); await p.click('#save'); await p.wait(200); return !await visible(p, '#dialog') && same(await p.eval(`return document.querySelector('#guests li:last-child').firstChild.textContent.trim() + '|' + document.querySelector('#status[role=status]').textContent.trim() + '|' + document.querySelector('#name').value`), 'Ada|Saved Ada|') } },
    { name: 'Enter saves', run: async p => { await p.click('#open'); await p.type('#name', 'Linus'); await p.key('Enter'); await p.wait(200); return same(await p.eval(`return document.querySelectorAll('#guests li').length && document.querySelector('#guests li:last-child').textContent.includes('Linus')`), true) } },
    { name: 'empty name is refused, then recovers', run: async p => { await p.click('#open'); await p.type('#name', '   '); await p.click('#save'); await p.wait(100); const a = await visible(p, '#dialog') && await shown(p, '#error') && await focus(p) === 'name' && await p.eval(`return document.querySelector('#name').getAttribute('aria-invalid') === 'true'`); await p.type('#name', 'Bo'); await p.click('#save'); await p.wait(150); await p.click('#open'); return a && !await shown(p, '#error') && await p.eval(`return document.querySelector('#name').getAttribute('aria-invalid') !== 'true'`) } },
    { name: 'names are plain text', run: async p => { await p.click('#open'); await p.type('#name', '<b>x</b> & y'); await p.click('#save'); await p.wait(150); return p.eval(`return document.querySelector('#guests li:last-child').textContent.includes('<b>x</b> & y')`) } },
    { name: 'page behind does not scroll', run: async p => { await p.size(1100, 600); const can = await p.eval(`window.scrollTo(0, 200); const y = window.scrollY; window.scrollTo(0, 0); return y > 0`); await p.click('#open'); await p.wait(100); return can && p.eval(`const s = e => getComputedStyle(e); return [document.documentElement, document.body].some(e => /hidden|clip/.test(s(e).overflowY) || s(e).position === 'fixed')`) } }
  ]
}

const sel = `const t = [...document.querySelectorAll('[role=tab]')], s = t.filter(x => x.getAttribute('aria-selected') === 'true'); return s.map(x => x.id).join() + '/' + [...document.querySelectorAll('[role=tabpanel]')].filter(x => x.checkVisibility()).map(x => x.getAttribute('aria-labelledby')).join()`
const tabs = {
  name: 'tabs',
  spec: `Build a product page with four tabs, following the ARIA tabs pattern.
- The tabs, in this order, have the ids tab-overview, tab-specs, tab-reviews and tab-support. They are button elements with role="tab" inside one element with role="tablist" that has an accessible name.
- Each tab points to its panel with aria-controls. Each panel has role="tabpanel" and points back with aria-labelledby. Write a short text about a kettle in every panel.
- Overview is selected at the start. Only the selected tab has aria-selected="true", the others have "false", and only the selected panel is visible.
- tab-reviews is disabled with aria-disabled="true", not with the disabled attribute. A click on it, or any key, never selects it.
- When a tab has the focus, Right and Left arrow move the focus to the next and previous tab and select it at once. They skip the disabled tab and wrap around at the ends. Home goes to the first tab and End to the last.
- Only the selected tab can be reached with the Tab key. Pressing Tab again moves the focus to the visible panel, which has tabindex="0".
- Selecting a tab sets the address hash to the part after "tab-", for example #specs. Opening or reloading the page with that hash selects that tab. A hash that is unknown, or belongs to the disabled tab, selects Overview.
- When the hash changes while the page is open, the selected tab follows.`,
  checks: [
    { name: 'starts on Overview', open: true, run: async p => same(await p.eval(sel), 'tab-overview/tab-overview') },
    { name: 'tabs and panels are linked', open: true, run: p => p.eval(`const l = document.querySelector('[role=tablist]'); return !!(l.getAttribute('aria-label') || l.getAttribute('aria-labelledby')) && [...document.querySelectorAll('[role=tab]')].length === 4 && [...document.querySelectorAll('[role=tab]')].every(t => { const q = document.getElementById(t.getAttribute('aria-controls')); return t.tagName === 'BUTTON' && q?.getAttribute('role') === 'tabpanel' && q.getAttribute('aria-labelledby') === t.id && ['true', 'false'].includes(t.getAttribute('aria-selected')) })`) },
    { name: 'click selects', open: true, run: async p => { await p.click('#tab-specs'); return same(await p.eval(sel), 'tab-specs/tab-specs') } },
    { name: 'disabled tab cannot be selected', run: async p => { await p.click('#tab-reviews'); await p.eval(`document.querySelector('#tab-reviews').focus()`); await p.key('Enter'); await p.key('Space'); return await p.eval(`const t = document.querySelector('#tab-reviews'); return t.getAttribute('aria-disabled') === 'true' && !t.disabled`) && same(await p.eval(sel), 'tab-overview/tab-overview') } },
    { name: 'arrows skip the disabled tab', open: true, run: async p => { await p.click('#tab-specs'); await p.key('ArrowRight'); return same(`${await focus(p)} ${await p.eval(sel)}`, 'tab-support tab-support/tab-support') } },
    { name: 'arrows wrap around', run: async p => { await p.click('#tab-overview'); await p.key('ArrowLeft'); const a = await focus(p); await p.key('ArrowRight'); return same(`${a} ${await focus(p)}`, 'tab-support tab-overview') } },
    { name: 'Home and End', run: async p => { await p.click('#tab-specs'); await p.key('End'); const a = await focus(p); await p.key('Home'); return same(`${a} ${await focus(p)}`, 'tab-support tab-overview') } },
    { name: 'Tab goes from the selected tab to the panel', run: async p => { await p.click('#tab-specs'); await p.key('Tab'); return same(await p.eval(`return document.activeElement.getAttribute('aria-labelledby')`), 'tab-specs') } },
    { name: 'hash is set and survives a reload', run: async p => { await p.click('#tab-support'); const h = await p.eval('return location.hash'); await p.eval('setTimeout(() => location.reload(), 10)'); await p.wait(500); return same(h, '#support') && same(await p.eval(sel), 'tab-support/tab-support') } },
    { name: 'bad or disabled hash opens Overview', run: async p => { await p.click('#tab-specs'); await p.eval(`location.hash = 'reviews'`); await p.wait(100); await p.eval('setTimeout(() => location.reload(), 10)'); await p.wait(500); return same(await p.eval(sel), 'tab-overview/tab-overview') } },
    { name: 'follows a changed hash', run: async p => { await p.eval(`location.hash = 'support'`); await p.wait(150); return same(await p.eval(sel), 'tab-support/tab-support') } }
  ]
}

const stepOf = p => text(p, '#progress')
const fill = async (p, sel, v) => p.type(sel, v)
const signup = {
  name: 'signup',
  spec: `Build a sign-up form with three steps on one page. Only the current step is visible.
- #progress says "Step 1 of 3", "Step 2 of 3" or "Step 3 of 3". The buttons are #back and #next. #back is hidden on step 1. On step 3, #next is replaced by the button #finish.
- Step 1 has the field #email. Step 2 has the field #password. Step 3 has a select #plan with the options "Choose a plan" (empty value), "Free" and "Team", and the element #summary.
- The email must have text before and after one @, and a dot somewhere after the @. The password must have at least 12 characters and at least one digit. A plan must be chosen.
- #next and #finish check the current step. If it is wrong, stay on it, show a message in the element with the id of the field plus "-error", for example #email-error, set aria-invalid="true" on the field, link the message with aria-describedby, and move the focus to the field. No message is visible before the first check.
- The message and aria-invalid go away as soon as the field is valid, while typing.
- After a step change, the focus is on the first field of the new step.
- Enter in a field does the same as #next.
- Going back never loses what was typed.
- #summary shows the email and the number of characters in the password, for example "12 characters". It never contains the password itself.
- #finish hides the form and shows "Welcome, " followed by the email in the element #done, which has role="status".`,
  checks: [
    { name: 'starts on step 1 without messages', open: true, run: async p => await visible(p, '#email') && !await visible(p, '#password') && !await visible(p, '#back') && !await shown(p, '#email-error') && same(await stepOf(p), 'Step 1 of 3') },
    { name: 'bad email is refused accessibly', open: true, run: async p => { await fill(p, '#email', 'ada@example'); await p.click('#next'); await p.wait(80); return await shown(p, '#email-error') && await p.eval(`const e = document.querySelector('#email'); return e.getAttribute('aria-invalid') === 'true' && (e.getAttribute('aria-describedby') || '').split(' ').includes('email-error')`) && same(await focus(p), 'email') } },
    { name: 'two @ signs are refused', run: async p => { await fill(p, '#email', 'a@b@c.com'); await p.click('#next'); await p.wait(80); return same(await stepOf(p), 'Step 1 of 3') } },
    { name: 'message goes away while typing', run: async p => { await p.click('#next'); await fill(p, '#email', 'ada@example.com'); return !await shown(p, '#email-error') && p.eval(`return document.querySelector('#email').getAttribute('aria-invalid') !== 'true'`) } },
    { name: 'next step moves the focus', open: true, run: async p => { await fill(p, '#email', 'ada@example.com'); await p.click('#next'); await p.wait(120); return same(`${await stepOf(p)} ${await focus(p)}`, 'Step 2 of 3 password') } },
    { name: 'Enter works like next', run: async p => { await fill(p, '#email', 'ada@example.com'); await p.key('Enter'); await p.wait(120); return same(await stepOf(p), 'Step 2 of 3') } },
    { name: 'password rules', open: true, run: async p => { await fill(p, '#email', 'ada@example.com'); await p.click('#next'); await fill(p, '#password', 'longbutnodigits'); await p.click('#next'); const a = await stepOf(p); await fill(p, '#password', 'short1'); await p.click('#next'); const b = await stepOf(p); await fill(p, '#password', 'elevenchar12'); await p.click('#next'); await p.wait(80); return same(`${a}, ${b}, ${await stepOf(p)}`, 'Step 2 of 3, Step 2 of 3, Step 3 of 3') } },
    { name: 'back keeps the values', run: async p => { await fill(p, '#email', 'ada@example.com'); await p.click('#next'); await fill(p, '#password', 'elevenchar12'); await p.click('#back'); const a = await p.eval(`return document.querySelector('#email').value`); await p.click('#next'); return same(`${a} ${await p.eval(`return document.querySelector('#password').value`)}`, 'ada@example.com elevenchar12') } },
    { name: 'summary hides the password', run: async p => { await fill(p, '#email', 'ada@example.com'); await p.click('#next'); await fill(p, '#password', 'secretword1234'); await p.click('#next'); await p.wait(80); const s = await text(p, '#summary'); return (s.includes('ada@example.com') && s.includes('14 characters') && !s.includes('secretword')) || s } },
    { name: 'finish needs a plan, then welcomes', run: async p => { await fill(p, '#email', 'ada@example.com'); await p.click('#next'); await fill(p, '#password', 'secretword1234'); await p.click('#next'); await p.click('#finish'); await p.wait(80); const a = await shown(p, '#plan-error') && !await shown(p, '#done'); await p.eval(`const s = document.querySelector('#plan'); s.value = [...s.options].find(o => o.textContent.trim() === 'Team').value; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true }))`); await p.click('#finish'); await p.wait(100); return a && !await visible(p, '#plan') && same(await text(p, '#done[role=status]'), 'Welcome, ada@example.com') } }
  ]
}

const loan = {
  name: 'loan',
  spec: `Build a loan calculator page.
- Number fields: #amount (starts at 200000), #rate (yearly interest in percent, starts at 6) and #years (starts at 30). Everything updates while typing, without a button.
- #monthly shows the monthly payment for equal monthly payments, where the monthly rate is the yearly rate divided by 12. #interest shows the total interest, calculated from the monthly payment before rounding. #paid shows the amount plus the total interest.
- Amounts are written like 1,199.10, with commas for thousands and exactly two decimals, and no currency sign.
- A rate of 0 is allowed. The monthly payment is then the amount divided by the number of months.
- Allowed values: amount above 0, rate from 0 to 100, years a whole number from 1 to 50. If a field is empty or not allowed, #monthly, #interest and #paid each show only "–" (an en dash), a message appears in #message, which has role="alert", and that field has aria-invalid="true". When everything is right again, the message is empty and no field has aria-invalid="true".
- A table #schedule has one row in its tbody for every year. The cells are the year, the interest paid in that year and the balance left at the end of that year. The last balance is 0.00, never -0.00. The table is inside a container that can scroll sideways on narrow screens.
- With wrong input, the tbody is empty.`,
  checks: [
    { name: 'starting values', open: true, run: async p => same(`${await text(p, '#monthly')} ${await text(p, '#interest')} ${await text(p, '#paid')}`, '1,199.10 231,676.38 431,676.38') },
    { name: 'updates while typing', open: true, run: async p => { await p.type('#amount', 15000); await p.type('#rate', 4.5); await p.type('#years', 5); return same(await text(p, '#monthly'), '279.65') } },
    { name: 'zero interest', open: true, run: async p => { await p.type('#amount', 12000); await p.type('#rate', 0); await p.type('#years', 4); return same(`${await text(p, '#monthly')} ${await text(p, '#interest')} ${await text(p, '#paid')}`, '250.00 0.00 12,000.00') } },
    { name: 'schedule has a row per year and ends at zero', open: true, run: async p => { await p.type('#years', 7); return same(await p.eval(`const r = document.querySelectorAll('#schedule tbody tr'); return r.length + ' ' + r[6].cells[2].textContent.trim()`), '7 0.00') } },
    { name: 'first year of the schedule is right', run: async p => same(await p.eval(`const r = document.querySelector('#schedule tbody tr'); return [...r.cells].map(c => c.textContent.trim()).join(' ')`), '1 11,933.19 197,543.98') },
    { name: 'interest-free schedule', run: async p => { await p.type('#amount', 1000); await p.type('#rate', 0); await p.type('#years', 3); return same(await p.eval(`return [...document.querySelectorAll('#schedule tbody tr')].map(r => r.cells[1].textContent.trim() + ' ' + r.cells[2].textContent.trim()).join('; ')`), '0.00 666.67; 0.00 333.33; 0.00 0.00') } },
    { name: 'empty field shows a dash and a message', open: true, run: async p => { await p.type('#amount', 5); await p.eval(`const e = document.querySelector('#amount'); e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true }))`); return await shown(p, '#message[role=alert]') && await p.eval(`return document.querySelector('#amount').getAttribute('aria-invalid') === 'true' && !document.querySelectorAll('#schedule tbody tr').length`) && same(`${await text(p, '#monthly')}${await text(p, '#interest')}${await text(p, '#paid')}`, '–––') } },
    { name: 'half years and high rates are refused', run: async p => { await p.type('#years', 2.5); const a = await text(p, '#monthly'); await p.type('#years', 2); const b = await text(p, '#monthly'); await p.type('#rate', 101); return b !== '–' && same(`${a}${await text(p, '#monthly')}`, '––') } },
    { name: 'recovers after a mistake', run: async p => { await p.type('#rate', -1); await p.type('#rate', 6); return !await shown(p, '#message') && await p.eval(`return !document.querySelector('[aria-invalid=true]')`) && same(await text(p, '#monthly'), '1,199.10') } }
  ]
}

export const pages = [cart, table, dialog, tabs, signup, loan]

/** Runs every check on a fresh copy of the page. Gives [{ name, open, ok, why }]. */
export async function audit(browser, page, html) {
  const all = [...page.checks, ...common.map(c => ({ ...c, general: true }))]
  if (!html) return all.map(c => ({ name: c.name, open: !!c.open, general: !!c.general, ok: false, why: 'no html block in the reply' }))
  const out = []
  for (const c of all) {
    let ok = false, why = ''
    try { await browser.visit(html, async p => { const r = await c.run(p); ok = r === true; why = ok ? '' : typeof r === 'string' ? r : 'not true'; if (p.errors.length) { ok = false; why = `script error: ${p.errors[0]}` } }) } catch (e) { why = String(e.message).slice(0, 160) }
    out.push({ name: c.name, open: !!c.open, general: !!c.general, ok, why })
  }
  return out
}
export const prompt = page => `${page.spec}\n${COMMON}`
/** The same page, asked for the way people often do: the general rules are not mentioned. */
export const brief = page => `${page.spec}\nIt will go live, so make it work well for every visitor. One complete HTML file with no outside files. Reply with the complete file in one \`\`\`html block.`
