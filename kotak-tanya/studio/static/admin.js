import { $, $$, api, esc, toast, requireUser, userMenu, fmtDate, pollJob } from './common.js';

const me = await requireUser(); if (!me.is_admin) location.href = '/'; userMenu(me);
let editing = null;
const confirmDlg = (title, text) => new Promise((res) => { $('#cfTitle').textContent = title; $('#cfText').textContent = text; const d = $('#dlgConfirm'); d.onclose = () => res(d.returnValue === 'ok'); d.showModal(); });

async function load() {
  const [{ users }, st] = await Promise.all([api('/api/admin/users'), api('/api/admin/settings')]);
  $('#setSignup').checked = !!st.open_signup; $('#uCount').textContent = `${users.length} akun · ${users.filter((u) => u.is_admin).length} admin · ${users.filter((u) => !u.is_active).length} nonaktif`;
  $('#tblUsers tbody').innerHTML = users.map((u) => `<tr data-id="${u.id}" class="${u.is_active ? '' : 'inactive'}">
    <td><b>${esc(u.name)}</b>${u.id === me.id ? ' <span class="badge dim">kamu</span>' : ''}</td><td>${esc(u.email)}</td>
    <td>${u.is_admin ? '<span class="badge ov">admin</span>' : '<span class="badge">pengguna</span>'}</td>
    <td>${u.is_active ? '<span class="badge rec">aktif</span>' : '<span class="badge warn">nonaktif</span>'}${u.active_jobs ? ` <span class="badge run">${u.active_jobs} job</span>` : ''}${u.youtube ? ' <span class="badge" title="akun YouTube terhubung">YT</span>' : ''}</td>
    <td>${u.projects}</td><td>${u.videos}</td><td>${u.published}</td><td>${u.sessions}</td><td>${fmtDate(u.last_login_at) || '—'}</td><td>${fmtDate(u.created_at)}</td>
    <td class="acts"><button class="small" data-edit="${u.id}" title="ubah nama / peran"><i class="ic ic-pencil"></i></button><button class="small" data-pw="${u.id}" title="reset password"><i class="ic ic-key"></i></button><button class="small" data-logout="${u.id}" title="putus semua sesi"><i class="ic ic-eject"></i></button>${u.id !== me.id ? `<button class="small" data-toggle="${u.id}" data-active="${u.is_active ? 1 : 0}" title="${u.is_active ? 'nonaktifkan' : 'aktifkan'}"><i class="ic ${u.is_active ? 'ic-userx' : 'ic-usercheck'}"></i></button><button class="small danger" data-del="${u.id}" title="hapus akun & semua datanya"><i class="ic ic-trash"></i></button>` : ''}</td></tr>`).join('');
  bind(users);
}
function openDlg(u) {
  editing = u; $('#dlgTitle').textContent = u ? `Ubah akun ${u.email}` : 'Akun baru'; $('#uName').value = u?.name || ''; $('#uEmail').value = u?.email || ''; $('#uEmail').disabled = !!u; $('#rowPw').hidden = !!u; $('#uPassword').required = !u; $('#uPassword').value = ''; $('#uAdmin').checked = !!u?.is_admin; $('#uErr').hidden = true; $('#dlgUser').showModal();
}
function bind(users) {
  const by = Object.fromEntries(users.map((u) => [u.id, u]));
  $$('[data-edit]').forEach((b) => (b.onclick = () => openDlg(by[b.dataset.edit])));
  $$('[data-pw]').forEach((b) => (b.onclick = async () => { const pw = prompt(`Password baru untuk ${by[b.dataset.pw].email} (minimal 8 karakter):`); if (!pw) return; try { await api(`/api/admin/users/${b.dataset.pw}`, { method: 'PATCH', body: JSON.stringify({ password: pw }) }); toast('Password diganti; sesi lain user itu diputus'); load(); } catch (e) { toast(e.message, 5000); } }));
  $$('[data-logout]').forEach((b) => (b.onclick = async () => { const r = await api(`/api/admin/users/${b.dataset.logout}/sessions`, { method: 'DELETE' }); toast(`${r.removed} sesi diputus`); if (b.dataset.logout === me.id) location.href = '/login'; else load(); }));
  $$('[data-toggle]').forEach((b) => (b.onclick = async () => { const on = b.dataset.active !== '1'; try { await api(`/api/admin/users/${b.dataset.toggle}`, { method: 'PATCH', body: JSON.stringify({ is_active: on }) }); toast(on ? 'Akun diaktifkan' : 'Akun dinonaktifkan, sesinya diputus'); load(); } catch (e) { toast(e.message, 5000); } }));
  $$('[data-del]').forEach((b) => (b.onclick = async () => { const u = by[b.dataset.del]; if (!(await confirmDlg(`Hapus akun ${u.email}?`, `${u.projects} proyek, ${u.videos} video, dan ruang kerjanya akan dihapus permanen.`))) return; try { const r = await api(`/api/admin/users/${u.id}`, { method: 'DELETE' }); toast(`Akun dihapus (${r.removed_projects} proyek)`); load(); } catch (e) { toast(e.message, 6000); } }));
}
$('#btnNewUser').onclick = () => openDlg(null); $('#uCancel').onclick = () => $('#dlgUser').close();
$('#formUser').onsubmit = async (e) => {
  e.preventDefault(); $('#uErr').hidden = true;
  try {
    if (editing) await api(`/api/admin/users/${editing.id}`, { method: 'PATCH', body: JSON.stringify({ name: $('#uName').value.trim(), is_admin: $('#uAdmin').checked }) });
    else await api('/api/admin/users', { method: 'POST', body: JSON.stringify({ name: $('#uName').value.trim(), email: $('#uEmail').value.trim(), password: $('#uPassword').value, is_admin: $('#uAdmin').checked }) });
    $('#dlgUser').close(); toast(editing ? 'Akun diubah' : 'Akun dibuat'); load();
  } catch (err) { $('#uErr').textContent = err.message; $('#uErr').hidden = false; }
};
$('#setSignup').onchange = async () => { const r = await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ open_signup: $('#setSignup').checked }) }); toast(r.open_signup ? 'Pendaftaran dibuka' : 'Pendaftaran ditutup'); };

// ---- sambungan Claude (routine) ----
async function loadClaude() {
  const c = await api('/api/admin/claude'); $('#clState').textContent = c.configured ? 'tersambung' : 'belum tersambung';
  $('#clPrompt').value = c.prompt; $('#clDomain').textContent = c.domain; $('#clUrl').value = c.url; $('#clToken').value = '';
  $('#clToken').placeholder = c.configured ? 'tersimpan; isi hanya untuk mengganti' : 'tempel token dari halaman routine'; $('#clTry').hidden = $('#clOff').hidden = !c.configured;
}
$('#clCopy').onclick = async () => { try { await navigator.clipboard.writeText($('#clPrompt').value); toast('Prompt disalin'); } catch { $('#clPrompt').select(); toast('Tekan Ctrl+C untuk menyalin'); } };
$('#formClaude').onsubmit = async (e) => { e.preventDefault(); try { await api('/api/admin/claude', { method: 'PUT', body: JSON.stringify({ url: $('#clUrl').value.trim(), token: $('#clToken').value.trim() }) }); toast('Sambungan Claude disimpan'); $('#clTest').textContent = ''; loadClaude(); } catch (err) { toast(err.message, 7000); } };
$('#clOff').onclick = async () => { if (!(await confirmDlg('Putuskan Claude?', 'Fire URL dan token dihapus dari studio. Routine di claude.ai tidak ikut terhapus.'))) return; await api('/api/admin/claude', { method: 'DELETE' }); toast('Claude diputuskan'); loadClaude(); };
$('#clTry').onclick = async () => {
  const b = $('#clTry'), out = $('#clTest'); b.disabled = true; out.textContent = 'Membuka sesi Claude …';
  try {
    const { job } = await api('/api/admin/claude/test', { method: 'POST' });
    const j = await pollJob(job, (x) => { if (x.status === 'running') out.innerHTML = `Menunggu Claude menghubungi studio …${/^https:\/\/claude\.ai\//.test(x.result?.session_url || '') ? ` <a href="${esc(x.result.session_url)}" target="_blank" rel="noreferrer">Buka sesinya</a>` : ''}`; }, 3000);
    out.textContent = j.status === 'done' ? 'Berhasil: Claude bisa menghubungi studio.' : `Gagal: ${j.error}`;
  } catch (e) { out.textContent = `Gagal: ${e.message}`; }
  b.disabled = false;
};
load(); loadClaude();
window.__admin = { load };
