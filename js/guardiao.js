const $ = s => document.querySelector(s);
const state = { user: null, view: 'home', chatChild: null, repChild: null, qrChild: null };

function toast(msg, err) { const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg; $('#toasts').appendChild(t); setTimeout(() => t.remove(), 3500) }
function openModal(title, body, foot) { $('#modalTitle').textContent = title; $('#modalBody').innerHTML = body; $('#modalFoot').innerHTML = foot || ''; $('#modal').classList.add('show') }
function closeModal() { $('#modal').classList.remove('show') }
function printHTML(html) { $('#printArea').innerHTML = html; window.print() }

const NAV = [['home', '🏠 Início'], ['qr', '📷 Meu QR'], ['diario', '📝 Diário'], ['financeiro', '💰 Financeiro'], ['chat', '💬 Chat'], ['perfil', '⚙️ Perfil']];
const TABS = [['home', '🏠', 'Início'], ['qr', '📷', 'Meu QR'], ['diario', '📝', 'Diário'], ['financeiro', '💰', 'Financeiro'], ['chat', '💬', 'Chat']];
const BRAND = { logo: '👶', sub: 'APP DOS PAIS' };

function myLinks() { return KC.childrenOfUser(state.user.id) }

function todayNotifs() {
  const today = new Date().toDateString();
  return KC.DB.notifs.filter(n => (n.forRole === 'all' || n.forRole === 'guardian') && new Date(n.time).toDateString() === today);
}

function doLogin() {
  const email = $('#loginEmail').value, pass = $('#loginPass').value;
  KC.login(email, pass, ['guardian']).then(res => {
    if (!res) return toast('E-mail ou senha inválidos', 1);
    if (res.roleBlocked) return toast('Este app é para responsáveis. O cuidador(a) deve usar o App do Cuidador.', 1);
    state.user = res;
    KC.startSession(res);
    $('#loginScreen').classList.add('hidden');
    $('#app').classList.remove('hidden');
    render();
  });
}
function logout() { KC.endSession(); state.user = null; $('#tabbar').classList.add('hidden'); document.body.classList.remove('shell-mobile'); $('#app').classList.add('hidden'); $('#loginScreen').classList.remove('hidden') }

function nav(v) { state.view = v; render(); window.scrollTo(0, 0) }

function render() {
  document.body.classList.add('shell-mobile');
  const links = myLinks();
  const cnt = todayNotifs().length;
  $('#topbar').innerHTML = '<h1>' + KC.esc(KC.DB.settings.institutionName) + '</h1>'
    + '<div class="top-actions"><button id="bellBtn" onclick="openNotifs()">🔔' + (cnt ? '<span class="cnt">' + cnt + '</span>' : '') + '</button></div>'
    + '<div class="user">👤 ' + KC.esc(state.user.name.split(' ')[0]) + '<b>Responsável</b></div>';
  const tb = $('#tabbar');
  tb.classList.remove('hidden');
  tb.innerHTML = TABS.map(t => '<div class="tab' + (state.view === t[0] ? ' active' : '') + '" onclick="nav(\'' + t[0] + '\')"><span class="ico">' + t[1] + '</span><span>' + t[2] + '</span></div>').join('');
  if (!links.length) {
    tb.classList.add('hidden');
    $('#content').innerHTML = '<h2>👋 Olá, ' + KC.esc(state.user.name.split(' ')[0]) + '</h2><div class="card"><p>Sua conta ainda não está vinculada a nenhuma criança. Fale com o cuidador(a).</p></div>';
    return;
  }
  const V = { home: vHome, qr: vQR, diario: vDiario, financeiro: vFinanceiro, chat: vChat, perfil: vPerfil };
  $('#content').innerHTML = V[state.view]();
}

function openNotifs() {
  const list = todayNotifs();
  openModal('🔔 Notificações de hoje',
    '<div class="notif-list">' + (list.map(n => '<div class="n">' + KC.esc(n.text) + '<small>' + KC.fmtDT(n.time) + '</small></div>').join('') || '<div class="empty">Nenhuma notificação hoje.</div>') + '</div>',
    '<button class="btn ghost" onclick="closeModal()">Fechar</button>');
}

function doGuardianMark(cid, action) {
  const r = KC.markAttendance(cid, action, 'manual', 'guardian');
  if (!r.ok) return toast(r.msg, 1);
  toast(action === 'in' ? '🏫 Chegada registrada ✅' : '🚪 Saída registrada ✅');
  render();
}

function childCard(link) {
  const c = link.child;
  const open = KC.openSession(c.id);
  const today = new Date().toDateString();
  const todays = KC.DB.sessions.filter(s => s.childId === c.id && new Date(s.checkIn).toDateString() === today);
  const done = todays.find(s => s.checkOut);
  let html = '<div class="card"><div class="lbl">' + KC.esc(c.name) + ' · ' + KC.esc(c.group) + '</div>';
  if (open) {
    html += '<div class="num" style="color:var(--ok)">PRESENTE</div><small style="color:var(--mut)">Entrada: ' + KC.fmtDT(open.checkIn) + ' · ' + KC.fmtDur(KC.calcSession(open).raw) + '</small>';
  } else if (done) {
    html += '<div class="num" style="color:var(--mut);font-size:18px">EM CASA</div><small style="color:var(--mut)">Hoje: entrada ' + KC.fmtDT(done.checkIn) + ' · saída ' + KC.fmtDT(done.checkOut) + '</small>';
  } else {
    html += '<div class="num" style="color:var(--mut);font-size:18px">AUSENTE</div>';
  }
  html += '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">'
    + '<button class="btn sm ok" onclick="doGuardianMark(\'' + c.id + '\',\'in\')">🏫 Marcar entrada</button>'
    + '<button class="btn sm" onclick="doGuardianMark(\'' + c.id + '\',\'out\')">🚪 Marcar saída</button>'
    + '</div>';
  if (c.allergies) html += '<p style="margin-top:8px;font-size:12px;color:var(--bad)">⚠️ Alergia: ' + KC.esc(c.allergies) + '</p>';
  const rep = KC.DB.reports.find(x => x.childId === c.id && x.date === new Date().toDateString());
  if (rep) html += '<p style="margin-top:8px;font-size:13px">Hoje: ' + (rep.meals ? '🍽 ' : '') + (rep.nap ? '😴 ' : '') + (rep.bathroom ? '🚽 ' : '') + KC.esc(rep.mood || '') + (rep.notes ? '<br><small style="color:var(--mut)">' + KC.esc(rep.notes) + '</small>' : '') + '</p>';
  return html + '</div>';
}

function vHome() {
  const links = myLinks();
  const today = new Date().toDateString();
  const openInv = KC.DB.invoices.filter(i => i.status !== 'paid' && links.some(l => l.childId === i.childId));
  const msgsToday = KC.DB.messages.filter(m => new Date(m.time).toDateString() === today).length;
  const repToday = KC.DB.reports.find(x => x.date === today);
  const stats = {
    qr: links.filter(l => l.pickup).length + ' autorizações de retirada',
    diario: repToday ? 'registro de hoje disponível' : 'registro de hoje pendente',
    financeiro: openInv.length + ' faturas abertas · ' + KC.fmtBRL(openInv.reduce((t, i) => t + i.total, 0)),
    chat: msgsToday + ' mensagens hoje',
    perfil: KC.esc(state.user.email)
  };
  let html = '<h2>👋 Olá, ' + KC.esc(state.user.name.split(' ')[0]) + '</h2>'
    + '<p style="color:var(--mut);margin-bottom:14px">' + KC.esc(KC.DB.settings.institutionName) + ' · ' + new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) + '</p>'
    + '<div class="menu-grid">'
    + NAV.filter(n => n[0] !== 'home').map(n => {
      const parts = n[1].split(' ');
      return '<div class="menu-card" onclick="nav(\'' + n[0] + '\')"><div class="ico">' + parts[0] + '</div><div class="ttl">' + KC.esc(parts.slice(1).join(' ')) + '</div><div class="sub">' + stats[n[0]] + '</div></div>';
    }).join('')
    + '</div>'
    + '<h2 style="margin-top:20px">🧸 Meus filhos</h2><div class="cards">' + links.map(childCard).join('') + '</div>'
    + '<h2>💰 Faturas em aberto</h2><table><tr><th>Nº</th><th>Criança</th><th>Período</th><th>Total</th><th></th></tr>'
    + openInv.map(i => '<tr><td><b>' + KC.esc(i.number) + '</b></td><td>' + KC.esc(i.childrenNames) + '</td><td>' + KC.fmtD2(i.periodStart) + ' a ' + KC.fmtD2(i.periodEnd) + '</td><td><b>' + KC.fmtBRL(i.total) + '</b></td><td><button class="btn sm ok" onclick="payInvoice(\'' + i.id + '\')">💳 Pagar</button></td></tr>').join('') || '<tr><td colspan="5">Nenhuma fatura em aberto 🎉</td></tr>';
  html += '</table><div class="toolbar" style="margin-top:18px"><div>'
    + '<a href="index.html"><button class="btn ghost sm">🧑‍🍼 App do Cuidador</button></a>'
    + '<button class="btn ghost sm" onclick="nav(\'perfil\')">🔑 Alterar senha</button>'
    + '<button class="btn sm" onclick="logout()">🚪 Sair</button>'
    + '</div></div>';
  return html;
}

function vQR() {
  const links = myLinks().filter(l => l.pickup);
  if (!links.length) return '<h2>📷 Meu QR</h2><div class="card"><p>Você não está autorizado a retirar nenhuma criança. Fale com a instituição.</p></div>';
  const cid = (state.qrChild && links.find(l => l.childId === state.qrChild)) ? state.qrChild : links[0].childId;
  state.qrChild = cid;
  const q = KC.ensureQR(cid);
  const token = KC.qrToken(cid);
  let html = '<h2>📷 QR de retirada/chegada</h2><div class="card" style="max-width:420px"><label>Criança</label><select onchange="state.qrChild=this.value;render()">'
    + links.map(l => '<option value="' + l.childId + '" ' + (l.childId === cid ? 'selected' : '') + '>' + KC.esc(l.child.name) + '</option>').join('')
    + '</select><div id="qrBox"></div><p style="text-align:center;font-size:12px;color:var(--mut)">Apresente este QR na portaria. Código: <b>' + KC.esc(q.code) + '</b></p><p style="text-align:center;font-size:12px;color:var(--mut)">Válido até ' + new Date(q.exp).toLocaleString('pt-BR') + '</p></div>';
  setTimeout(() => {
    const box = document.getElementById('qrBox');
    if (!box || typeof qrcode !== 'function') return;
    const qr = qrcode(0, 'M');
    qr.addData(token);
    qr.make();
    box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2 });
  }, 0);
  return html;
}

function vDiario() {
  const links = myLinks();
  const cid = (state.repChild && links.find(l => l.childId === state.repChild)) ? state.repChild : links[0].childId;
  state.repChild = cid;
  const c = links.find(l => l.childId === cid).child;
  const today = new Date().toDateString();
  const hist = KC.DB.reports.filter(x => x.childId === cid).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
  const r = KC.DB.reports.find(x => x.childId === cid && x.date === today) || { meals: false, nap: false, bathroom: false, mood: '', notes: '' };
  let html = '<h2>📝 Diário de ' + KC.esc(c.name) + '</h2><div class="card" style="max-width:640px">'
    + '<label style="display:block;margin:8px 0"><input type="checkbox" style="width:auto" disabled ' + (r.meals ? 'checked' : '') + '> 🍽 Alimentou-se bem</label>'
    + '<label style="display:block;margin:8px 0"><input type="checkbox" style="width:auto" disabled ' + (r.nap ? 'checked' : '') + '> 😴 Dormiu</label>'
    + '<label style="display:block;margin:8px 0"><input type="checkbox" style="width:auto" disabled ' + (r.bathroom ? 'checked' : '') + '> 🚽 Banheiro/troca</label>'
    + '<p><b>Humor:</b> ' + (r.mood ? KC.esc(r.mood) : '—') + '</p><p style="margin-top:6px"><b>Observações:</b> ' + (r.notes ? KC.esc(r.notes) : '—') + '</p></div>';
  html += '<h2 style="margin-top:18px">Histórico</h2><table><tr><th>Data</th><th>Resumo</th></tr>';
  html += hist.map(x => '<tr><td>' + KC.fmtD2(x.date) + '</td><td>' + (x.meals ? '🍽 ' : '') + (x.nap ? '😴 ' : '') + (x.bathroom ? '🚽 ' : '') + KC.esc(x.mood || '') + (x.notes ? ' — ' + KC.esc(x.notes) : '') + '</td></tr>').join('') || '<tr><td colspan="2">Sem registros.</td></tr>';
  return html + '</table>';
}

function vFinanceiro() {
  const links = myLinks().filter(l => l.financial);
  if (!links.length) return '<h2>💰 Financeiro</h2><div class="card"><p>Você não é responsável financeiro de nenhuma criança.</p></div>';
  const invs = KC.DB.invoices.filter(i => links.some(l => l.childId === i.childId)).slice().reverse();
  let html = '<h2>💰 Faturas</h2><table><tr><th>Nº</th><th>Criança</th><th>Período</th><th>Venc.</th><th>Total</th><th>Status</th><th></th></tr>';
  html += invs.map(i => '<tr><td><b>' + KC.esc(i.number) + '</b></td><td>' + KC.esc(i.childrenNames) + '</td><td>' + KC.fmtD2(i.periodStart) + ' a ' + KC.fmtD2(i.periodEnd) + '</td><td>dia ' + i.dueDay + '</td><td><b>' + KC.fmtBRL(i.total) + '</b></td><td>' + (i.status === 'paid' ? '<span class="badge b-ok">PAGA</span>' : '<span class="badge b-warn">ABERTA</span>') + '</td><td>'
    + (i.status !== 'paid' ? '<button class="btn sm ok" onclick="payInvoice(\'' + i.id + '\')">💳 Pagar</button> ' : '')
    + '<button class="btn sm ghost" onclick="openReceipt(\'' + i.id + '\')">🧾</button></td></tr>').join('') || '<tr><td colspan="7">Nenhuma fatura.</td></tr>';
  return html + '</table>';
}
function payInvoice(id) {
  const i = KC.payInvoice(id);
  if (i) toast('Pagamento de ' + i.number + ' confirmado ✅');
  render();
}
function openReceipt(id) {
  const i = KC.DB.invoices.find(x => x.id === id);
  const html = '<div class="receipt" id="receiptBox"><h2>🧾 ' + KC.esc(KC.DB.settings.institutionName) + '</h2><p style="font-size:12px;color:var(--mut)">RECIBO ' + KC.esc(i.number) + ' · Validação: ' + KC.esc(i.id) + '</p><hr style="margin:10px 0"><div class="rline"><span>Responsável</span><b>' + KC.esc(i.guardianName) + '</b></div><div class="rline"><span>Criança</span><b>' + KC.esc(i.childrenNames) + '</b></div><div class="rline"><span>Período</span><b>' + KC.fmtD2(i.periodStart) + ' a ' + KC.fmtD2(i.periodEnd) + '</b></div>'
    + i.items.map(it => '<div class="rline"><span>' + KC.esc(it.desc) + '</span><b>' + KC.fmtBRL(it.amount) + '</b></div>').join('')
    + '<div class="rline" style="font-size:16px"><span><b>TOTAL</b></span><b>' + KC.fmtBRL(i.total) + '</b></div><div class="rline"><span>Status</span><b>' + (i.status === 'paid' ? 'PAGO em ' + KC.fmtD2(i.paidAt) + ' · Recibo ' + KC.esc(i.receiptNo) : 'EM ABERTO') + '</b></div></div>';
  openModal('Recibo ' + i.number, html, '<button class="btn ghost" onclick="closeModal()">Fechar</button><button class="btn" onclick="printReceipt(\'' + i.id + '\')">🖨 Imprimir / PDF</button>');
}
function printReceipt(id) {
  const i = KC.DB.invoices.find(x => x.id === id);
  printHTML('<div class="receipt"><h2>🧾 ' + KC.esc(KC.DB.settings.institutionName) + '</h2><p style="font-size:12px;color:#666">RECIBO ' + KC.esc(i.number) + '</p><div class="rline"><span>Responsável</span><b>' + KC.esc(i.guardianName) + '</b></div><div class="rline"><span>Criança</span><b>' + KC.esc(i.childrenNames) + '</b></div>' + i.items.map(it => '<div class="rline"><span>' + KC.esc(it.desc) + '</span><b>' + KC.fmtBRL(it.amount) + '</b></div>').join('') + '<div class="rline"><span><b>TOTAL</b></span><b>' + KC.fmtBRL(i.total) + '</b></div><div class="rline"><span>Status</span><b>' + (i.status === 'paid' ? 'PAGO · ' + KC.esc(i.receiptNo) : 'EM ABERTO') + '</b></div></div>');
}

function vChat() {
  const links = myLinks().filter(l => l.chat);
  if (!links.length) return '<h2>💬 Chat</h2><div class="card"><p>Você não tem acesso ao chat. Fale com a instituição.</p></div>';
  if (!state.chatChild || !links.find(l => l.childId === state.chatChild)) state.chatChild = links[0].childId;
  const msgs = KC.DB.messages.filter(m => m.childId === state.chatChild);
  return '<div class="toolbar"><h2>💬 Chat com a escola</h2></div><div class="chat-wrap"><div class="chat-side">'
    + links.map(l => '<div class="' + (l.childId === state.chatChild ? 'active' : '') + '" onclick="state.chatChild=\'' + l.childId + '\';render()">🧒 ' + KC.esc(l.child.name) + '</div>').join('')
    + '</div><div class="chat-main"><div class="chat-msgs" id="msgs">'
    + (msgs.map(m => { const me = m.fromRole === 'guardian'; return '<div class="msg ' + (me ? 'me' : 'other') + '">' + KC.esc(m.text) + '<small>' + KC.esc(m.fromName) + ' · ' + KC.fmtDT(m.time) + '</small></div>' }).join('') || '<p class="empty">Sem mensagens ainda. Envie a primeira!</p>')
    + '</div><div class="chat-input"><input id="chatTxt" placeholder="Escreva sua mensagem..." onkeydown="if(event.key===\'Enter\')sendChat()"><button class="btn" onclick="sendChat()">➤</button></div></div></div>';
}
function sendChat() {
  const t = $('#chatTxt').value.trim();
  if (!t) return;
  KC.DB.messages.push({ id: KC.uid('M'), childId: state.chatChild, fromRole: 'guardian', fromName: state.user.name, text: t, time: KC.nowISO() });
  KC.notify('💬 Nova mensagem de ' + state.user.name + ' sobre ' + KC.childName(state.chatChild), 'all');
  KC.save(); render();
  const box = $('#msgs');
  if (box) box.scrollTop = box.scrollHeight;
}

function vPerfil() {
  const links = myLinks();
  return '<h2>⚙️ Meu perfil</h2><div class="card" style="max-width:640px"><p><b>' + KC.esc(state.user.name) + '</b><br><small style="color:var(--mut)">' + KC.esc(state.user.email) + '</small></p>'
    + '<p style="margin:10px 0;font-size:13px">Crianças vinculadas: ' + (links.map(l => KC.esc(l.child.name)).join(', ') || '—') + '</p><hr style="margin:12px 0">'
    + '<h3>🔑 Alterar senha</h3><label>Senha atual</label><input type="password" id="pOld"><label>Nova senha (mín. 6)</label><input type="password" id="pNew"><button class="btn" onclick="savePass()">Salvar nova senha</button></div>';
}
function savePass() {
  KC.changePass(state.user.id, $('#pOld').value, $('#pNew').value).then(err => {
    if (err) return toast(err, 1);
    $('#pOld').value = ''; $('#pNew').value = '';
    toast('Senha alterada com sucesso');
  });
}

KC.onSync(() => { if (state.user) render() });

(async () => {
  await KC.load();
  const u = KC.currentUser();
  if (u && u.role === 'guardian') {
    state.user = u;
    $('#app').classList.remove('hidden');
    render();
  } else {
    KC.endSession();
    $('#loginScreen').classList.remove('hidden');
  }
})();
