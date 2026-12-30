// Perilaku antarmuka yang dipakai semua halaman, termasuk demo statis: dialog konfirmasi dan menu melayang.
const make = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t.content.firstElementChild; };

/** Dialog pertanyaan. Tombolnya menyebut tindakannya ("Hapus proyek"), bukan "OK".
 *  → 'ok' | 'alt' | '' (batal). Dengan `input`: → teks yang diisi, atau ''. */
export function ask(title, text, { ok = 'Lanjut', alt = '', danger = false, input = null } = {}) {
  document.getElementById('dlgConfirm')?.remove();
  const d = make('<dialog id="dlgConfirm" class="dlg" aria-labelledby="cfTitle"><form method="dialog"><h2 id="cfTitle"></h2><p id="cfText"></p><div class="actions"><button value="" class="ghost" formnovalidate>Batal</button><button value="alt"></button><button value="ok"></button></div></form></dialog>');
  const q = (s) => d.querySelector(s); q('#cfTitle').textContent = title; q('#cfText').textContent = text; q('#cfText').hidden = !text;
  const go = q('[value=ok]'), other = q('[value=alt]'); go.textContent = ok; go.className = danger ? 'primary danger' : 'primary'; other.textContent = alt; if (!alt) other.remove();
  let field = null;
  if (input) { const l = make('<label></label>'); l.textContent = input.label; field = document.createElement('input'); Object.assign(field, { type: input.type || 'text', required: true, minLength: input.minlength || 0, autocomplete: 'new-password' }); l.append(field); q('#cfText').after(l); }
  // Enter di kolom isian menekan tombol pertama form; arahkan ke tindakan utamanya
  field?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
  document.body.append(d); d.returnValue = ''; d.showModal(); (field || (danger ? q('[value=""]') : go)).focus();
  return new Promise((res) => { d.onclose = () => { const v = d.returnValue; d.remove(); res(v === 'ok' && field ? field.value : v); }; });
}

// ---------- menu: <button popovertarget="x"> + <div id="x" class="menu" popover> ----------
function place(m) {
  const b = document.querySelector(`[popovertarget="${CSS.escape(m.id)}"]`)?.getBoundingClientRect(); if (!b) return;
  const left = b.left + b.width / 2 < innerWidth / 2, up = b.bottom > innerHeight * 0.6;
  Object.assign(m.style, { left: left ? `${Math.max(16, b.left)}px` : 'auto', right: left ? 'auto' : `${Math.max(16, innerWidth - b.right)}px`, top: up ? 'auto' : `${b.bottom + 4}px`, bottom: up ? `${innerHeight - b.top + 4}px` : 'auto' });
}
const opened = () => document.querySelectorAll('.menu:popover-open');
document.addEventListener('beforetoggle', (e) => { if (e.newState === 'open' && e.target.matches?.('.menu[popover]')) place(e.target); }, true);
document.addEventListener('click', (e) => { if (e.target.closest('.menu > a, .menu > button')) opened().forEach((m) => m.hidePopover()); });
for (const t of ['scroll', 'resize']) addEventListener(t, () => opened().forEach(place), true);   // menu mengikuti tombolnya
