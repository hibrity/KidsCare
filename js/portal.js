const $ = s => document.querySelector(s);
const state = { user: null, view: '', chatChild: null, edit: null, repChild: null, camera: null };

function toast(msg, err) { const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg; $('#toasts').appendChild(t); setTimeout(() => t.remove(), 3500) }
function openModal(title, body, foot) { $('#modalTitle').textContent = title; $('#modalBody').innerHTML = body; $('#modalFoot').innerHTML = foot || ''; $('#modal').classList.add('show') }
function closeModal() { $('#modal').classList.remove('show'); stopCamera() }
function printHTML(html) { $('#printArea').innerHTML = html; window.print() }

const NAV = {
  admin: [['menu', '🏠 Início'], ['dashboard', '📊 Dashboard'], ['attendance', '⏰ Frequência'], ['children', '🧒 Crianças'], ['guardians', '👨‍👩‍👧 Responsáveis'], ['educators', '👩‍🏫 Educadores'], ['finance', '💰 Financeiro'], ['chat', '💬 Chat'], ['settings', '⚙️ Configurações']],
  educator: [['menu', '🏠 Início'], ['edu_day', '⏰ Meu Dia / QR'], ['edu_report', '📝 Diário de Bordo'], ['attendance', '📋 Frequência'], ['chat', '💬 Chat']]
};

const TABS = {
  admin: [['menu', '🏠', 'Início'], ['dashboard', '📊', 'Painel'], ['attendance', '⏰', 'Frequência'], ['chat', '💬', 'Chat'], ['finance', '💰', 'Financeiro']],
  educator: [['menu', '🏠', 'Início'], ['edu_day', '⏰', 'Meu Dia'], ['edu_report', '📝', 'Diário'], ['attendance', '📋', 'Frequência'], ['chat', '💬', 'Chat']]
};

function todayNotifs() {
  const today = new Date().toDateString();
  return KC.DB.notifs.filter(n => (n.forRole === 'all' || n.forRole === state.user.role) && new Date(n.time).toDateString() === today);
}

function doLogin() {
  const email = $('#loginEmail').value, pass = $('#loginPass').value;
  KC.login(email, pass, ['admin', 'educator']).then(res => {
    if (!res) return toast('E-mail ou senha inválidos', 1);
    if (res.roleBlocked) return toast('Este portal é para instituição/educadores. Use o Portal do Responsável.', 1);
    state.user = res;
    KC.startSession(res);
    state.view = 'menu';
    $('#loginScreen').classList.add('hidden');
    $('#app').classList.remove('hidden');
    render();
  });
}
function fillLogin(e) { $('#loginEmail').value = e; $('#loginPass').value = '123456' }
function logout() { KC.endSession(); state.user = null; $('#tabbar').classList.add('hidden'); document.body.classList.remove('shell-mobile'); $('#app').classList.add('hidden'); $('#loginScreen').classList.remove('hidden') }

function nav(v) { state.view = v; render(); window.scrollTo(0, 0) }

function render() {
  const role = state.user.role;
  document.body.classList.add('shell-mobile');
  const cnt = todayNotifs().length;
  $('#topbar').innerHTML = '<h1>' + KC.esc(KC.DB.settings.institutionName) + '</h1>'
    + '<div class="top-actions"><button id="bellBtn" onclick="openNotifs()">🔔' + (cnt ? '<span class="cnt">' + cnt + '</span>' : '') + '</button></div>'
    + '<div class="user">👤 ' + KC.esc(state.user.name.split(' ')[0]) + '<b>' + (role === 'admin' ? 'Instituição' : 'Educador') + '</b></div>';
  const tb = $('#tabbar');
  tb.classList.remove('hidden');
  tb.innerHTML = TABS[role].map(t => '<div class="tab' + (state.view === t[0] ? ' active' : '') + '" onclick="nav(\'' + t[0] + '\')"><span class="ico">' + t[1] + '</span><span>' + t[2] + '</span></div>').join('');
  const V = { menu: vMenu, dashboard: vDashboard, attendance: vAttendance, children: vChildren, guardians: vGuardians, educators: vEducators, finance: vFinance, chat: vChat, settings: vSettings, edu_day: vEduDay, edu_report: vReport };
  $('#content').innerHTML = V[state.view]();
}

function openNotifs() {
  const list = todayNotifs();
  openModal('🔔 Notificações de hoje',
    '<div class="notif-list">' + (list.map(n => '<div class="n">' + KC.esc(n.text) + '<small>' + KC.fmtDT(n.time) + '</small></div>').join('') || '<div class="empty">Nenhuma notificação hoje.</div>') + '</div>',
    '<button class="btn ghost" onclick="closeModal()">Fechar</button>');
}

function openPassModal() {
  openModal('🔑 Alterar senha',
    '<label>Senha atual</label><input type="password" id="pOld"><label>Nova senha (mín. 6)</label><input type="password" id="pNew">',
    '<button class="btn ghost" onclick="closeModal()">Cancelar</button><button class="btn" onclick="savePass()">Salvar</button>');
}
function savePass() {
  KC.changePass(state.user.id, $('#pOld').value, $('#pNew').value).then(err => {
    if (err) return toast(err, 1);
    closeModal(); toast('Senha alterada com sucesso');
  });
}

function presentRows() {
  return KC.DB.sessions.filter(s => !s.checkOut).map(s => {
    const c = KC.calcSession(s);
    return '<tr><td><b>' + KC.esc(KC.childName(s.childId)) + '</b></td><td>' + KC.fmtDT(s.checkIn) + '</td><td>' + KC.fmtDur(c.raw) + '</td><td>' + KC.fmtBRL(c.amount) + '</td><td><button class="btn sm ok" onclick="doToggle(\'' + s.childId + '\')">Saída</button></td></tr>';
  }).join('') || '<tr><td colspan="5">Ninguém presente.</td></tr>';
}

function vMenu() {
  const role = state.user.role;
  const today = new Date().toDateString();
  const present = KC.DB.sessions.filter(s => !s.checkOut).length;
  const todays = KC.DB.sessions.filter(s => new Date(s.checkIn).toDateString() === today);
  const openInv = KC.DB.invoices.filter(i => i.status !== 'paid');
  const msgsToday = KC.DB.messages.filter(m => new Date(m.time).toDateString() === today).length;
  const stats = {
    dashboard: present + ' presentes agora',
    attendance: todays.length + ' registros hoje',
    children: KC.DB.children.length + ' cadastradas',
    guardians: KC.DB.guardians.length + ' vínculos ativos',
    educators: KC.DB.educators.length + ' na equipe',
    finance: openInv.length + ' faturas abertas · ' + KC.fmtBRL(openInv.reduce((t, i) => t + i.total, 0)),
    chat: msgsToday + ' mensagens hoje',
    settings: KC.fmtBRL(KC.DB.settings.hourlyRate) + '/hora · tolerância ' + KC.DB.settings.graceMinutes + 'min',
    edu_day: present + ' crianças presentes',
    edu_report: 'registro de hoje pendente'
  };
  const repToday = KC.DB.reports.find(x => x.date === today);
  if (role === 'educator') stats.edu_report = repToday ? 'diário de hoje salvo' : 'diário de hoje pendente';
  return '<h2>👋 Olá, ' + KC.esc(state.user.name.split(' ')[0]) + '</h2>'
    + '<p style="color:var(--mut);margin-bottom:14px">' + KC.esc(KC.DB.settings.institutionName) + ' · ' + new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) + '</p>'
    + '<div class="menu-grid">'
    + NAV[role].filter(n => n[0] !== 'menu').map(n => {
      const parts = n[1].split(' ');
      return '<div class="menu-card" onclick="nav(\'' + n[0] + '\')"><div class="ico">' + parts[0] + '</div><div class="ttl">' + KC.esc(parts.slice(1).join(' ')) + '</div><div class="sub">' + KC.esc(stats[n[0]] || '') + '</div></div>';
    }).join('')
    + '</div>'
    + '<div class="toolbar" style="margin-top:18px"><div>'
    + '<a href="responsavel.html"><button class="btn ghost sm">👨‍👩‍👧 Portal do Responsável</button></a>'
    + '<button class="btn ghost sm" onclick="openPassModal()">🔑 Alterar senha</button>'
    + '<button class="btn sm" onclick="logout()">🚪 Sair</button>'
    + '</div></div>';
}

function vDashboard() {
  const today = new Date().toDateString();
  const todays = KC.DB.sessions.filter(s => new Date(s.checkIn).toDateString() === today);
  const present = todays.filter(s => !s.checkOut);
  const revenue = todays.reduce((t, s) => t + KC.calcSession(s).amount, 0);
  const openInv = KC.DB.invoices.filter(i => i.status !== 'paid').length;
  let html = '<div class="cards">'
    + '<div class="card"><div class="lbl">Presentes agora</div><div class="num">' + present.length + '</div></div>'
    + '<div class="card"><div class="lbl">Entradas hoje</div><div class="num">' + todays.length + '</div></div>'
    + '<div class="card"><div class="lbl">Receita estimada</div><div class="num">' + KC.fmtBRL(revenue) + '</div></div>'
    + '<div class="card"><div class="lbl">Faturas abertas</div><div class="num">' + openInv + '</div></div></div>';
  html += '<h2>Presentes agora</h2><table><tr><th>Criança</th><th>Entrada</th><th>Tempo</th><th>Valor</th><th></th></tr>' + presentRows() + '</table>';
  return html;
}

function vAttendance() {
  const rows = [...KC.DB.sessions].reverse().map(s => {
    const c = KC.calcSession(s);
    return '<tr><td>' + KC.esc(KC.childName(s.childId)) + '</td><td>' + KC.fmtDT(s.checkIn) + '</td><td>' + (s.checkOut ? KC.fmtDT(s.checkOut) : '<span class="badge b-ok">PRESENTE</span>') + '</td><td>' + (s.source === 'qr' ? '📷 QR' : '✍️ Manual') + '</td><td>' + (s.checkOut ? KC.fmtBRL(c.amount) : '—') + '</td>'
      + (state.user.role === 'admin' ? '<td><button class="btn sm bad" onclick="delSession(\'' + s.id + '\')">🗑</button></td>' : '') + '</tr>';
  }).join('') || '<tr><td colspan="6">Nenhum registro.</td></tr>';
  return '<h2>⏰ Frequência — histórico completo</h2><table><tr><th>Criança</th><th>Entrada</th><th>Saída</th><th>Origem</th><th>Valor</th>' + (state.user.role === 'admin' ? '<th></th>' : '') + '</tr>' + rows + '</table>';
}
function delSession(id) {
  const s = KC.DB.sessions.find(x => x.id === id);
  if (!s || !confirm('Excluir o registro de ' + KC.childName(s.childId) + '?')) return;
  KC.DB.sessions = KC.DB.sessions.filter(x => x.id !== id);
  KC.save(); toast('Registro excluído'); render();
}

function doToggle(cid) { const r = KC.toggleAttendance(cid, 'manual'); toast(r.action === 'in' ? 'Entrada registrada ✅' : 'Saída registrada ✅'); render() }

function vChildren() {
  let html = '<div class="toolbar"><h2>🧒 Crianças</h2><div><button class="btn" onclick="openChildModal()">+ Nova criança</button></div></div><table><tr><th>Nome</th><th>Turma</th><th>Nascimento</th><th>Alergias</th><th>Status</th><th>Ações</th></tr>';
  html += KC.DB.children.map(c => '<tr><td><b>' + KC.esc(c.name) + '</b></td><td>' + KC.esc(c.group) + '</td><td>' + (c.birth || '—') + '</td><td>' + KC.esc(c.allergies || '—') + '</td><td>' + (KC.openSession(c.id) ? '<span class="badge b-ok">PRESENTE</span>' : '<span class="badge b-mut">AUSENTE</span>') + '</td><td><button class="btn sm ghost" onclick="openChildModal(\'' + c.id + '\')">✏️</button> <button class="btn sm bad" onclick="delChild(\'' + c.id + '\')">🗑</button></td></tr>').join('');
  return html + '</table>';
}
function openChildModal(id) {
  const c = id ? KC.DB.children.find(x => x.id === id) : { name: '', birth: '', group: '', allergies: '', notes: '' };
  state.edit = id || null;
  openModal(id ? 'Editar criança' : 'Nova criança',
    '<label>Nome</label><input id="fName" value="' + KC.esc(c.name) + '"><div class="grid2"><div><label>Nascimento</label><input type="date" id="fBirth" value="' + KC.esc(c.birth) + '"></div><div><label>Turma</label><input id="fGroup" value="' + KC.esc(c.group) + '"></div></div><label>Alergias</label><input id="fAlg" value="' + KC.esc(c.allergies) + '"><label>Observações</label><textarea id="fNotes">' + KC.esc(c.notes) + '</textarea>',
    '<button class="btn ghost" onclick="closeModal()">Cancelar</button><button class="btn" onclick="saveChild()">Salvar</button>');
}
function saveChild() {
  const data = { name: $('#fName').value.trim(), birth: $('#fBirth').value, group: $('#fGroup').value.trim(), allergies: $('#fAlg').value.trim(), notes: $('#fNotes').value.trim() };
  if (!data.name) return toast('Informe o nome', 1);
  if (state.edit) Object.assign(KC.DB.children.find(c => c.id === state.edit), data);
  else KC.DB.children.push(Object.assign({ id: KC.uid('C'), qr: null }, data));
  KC.save(); closeModal(); toast('Criança salva'); render();
}
function delChild(id) {
  if (!confirm('Excluir ' + KC.childName(id) + '? Vínculos com responsáveis também serão removidos.')) return;
  KC.DB.children = KC.DB.children.filter(c => c.id !== id);
  KC.DB.guardians = KC.DB.guardians.filter(g => g.childId !== id);
  KC.DB.sessions = KC.DB.sessions.filter(s => s.childId !== id);
  KC.save(); render();
}

function vGuardians() {
  let html = '<div class="toolbar"><h2>👨‍👩‍👧 Responsáveis</h2><div><button class="btn" onclick="openGuardianModal()">+ Novo responsável</button></div></div><table><tr><th>Nome</th><th>Criança</th><th>Financeiro</th><th>Retirada</th><th>Chat</th><th>Ações</th></tr>';
  html += KC.DB.guardians.map(g => '<tr><td><b>' + KC.esc(g.name) + '</b><br><small style="color:var(--mut)">' + KC.esc(g.email) + '</small></td><td>' + KC.esc(KC.childName(g.childId)) + '</td><td>' + (g.financial ? '✅' : '—') + '</td><td>' + (g.pickup ? '✅' : '—') + '</td><td>' + (g.chat ? '✅' : '—') + '</td><td><button class="btn sm ghost" onclick="openGuardianModal(\'' + g.id + '\')">✏️</button> <button class="btn sm bad" onclick="delGuardian(\'' + g.id + '\')">🗑</button></td></tr>').join('');
  return html + '</table>';
}
function openGuardianModal(id) {
  if (!KC.DB.children.length) return toast('Cadastre uma criança primeiro', 1);
  const g = id ? KC.DB.guardians.find(x => x.id === id) : { name: '', email: '', phone: '', childId: KC.DB.children[0].id, financial: true, pickup: true, chat: true };
  state.edit = id || null;
  openModal(id ? 'Editar responsável' : 'Novo responsável',
    '<label>Nome</label><input id="gName" value="' + KC.esc(g.name) + '"><div class="grid2"><div><label>E-mail (login)</label><input id="gEmail" value="' + KC.esc(g.email) + '"></div><div><label>Telefone</label><input id="gPhone" value="' + KC.esc(g.phone) + '"></div></div><label>Criança</label><select id="gChild">' + KC.DB.children.map(c => '<option value="' + c.id + '" ' + (c.id === g.childId ? 'selected' : '') + '>' + KC.esc(c.name) + '</option>').join('') + '</select>'
    + '<label style="display:block;margin:8px 0"><input type="checkbox" id="gFin" style="width:auto" ' + (g.financial ? 'checked' : '') + '> Responsável financeiro (recebe cobranças)</label><label style="display:block;margin:8px 0"><input type="checkbox" id="gPick" style="width:auto" ' + (g.pickup ? 'checked' : '') + '> Autorizado a retirar a criança</label><label style="display:block;margin:8px 0"><input type="checkbox" id="gChat" style="width:auto" ' + (g.chat ? 'checked' : '') + '> Acesso ao chat</label>',
    '<button class="btn ghost" onclick="closeModal()">Cancelar</button><button class="btn" onclick="saveGuardian()">Salvar</button>');
}
function saveGuardian() {
  const data = { name: $('#gName').value.trim(), email: $('#gEmail').value.trim().toLowerCase(), phone: $('#gPhone').value.trim(), childId: $('#gChild').value, financial: $('#gFin').checked, pickup: $('#gPick').checked, chat: $('#gChat').checked };
  if (!data.name || !data.email) return toast('Informe nome e e-mail', 1);
  if (!data.email.includes('@')) return toast('E-mail inválido', 1);
  if (state.edit) {
    const g = KC.DB.guardians.find(x => x.id === state.edit);
    Object.assign(g, data);
    const u = KC.DB.users.find(x => x.id === g.userId);
    if (u) { u.name = data.name; u.email = data.email }
  } else {
    if (KC.DB.users.some(u => u.email.toLowerCase() === data.email)) return toast('Já existe um usuário com este e-mail', 1);
    const id = KC.uid('U');
    KC.DB.users.push({ id, name: data.name, email: data.email, role: 'guardian', salt: null, passHash: null });
    KC.DB.guardians.push(Object.assign({ id: KC.uid('G'), userId: id }, data));
    toast('Responsável criado. Senha inicial: 123456 (ele pode alterar no portal).');
  }
  KC.save(); closeModal(); render();
}
function delGuardian(id) {
  const g = KC.DB.guardians.find(x => x.id === id);
  if (!g || !confirm('Excluir o vínculo de ' + g.name + '? A conta de acesso também será removida.')) return;
  const stillLinked = KC.DB.guardians.some(x => x.id !== id && x.userId === g.userId);
  if (!stillLinked) KC.DB.users = KC.DB.users.filter(u => u.id !== g.userId);
  KC.DB.guardians = KC.DB.guardians.filter(x => x.id !== id);
  KC.save(); render();
}

function vEducators() {
  let html = '<div class="toolbar"><h2>👩‍🏫 Educadores / Cuidadores</h2><div><button class="btn" onclick="openEducatorModal()">+ Novo educador</button></div></div><table><tr><th>Nome</th><th>E-mail</th><th>Função</th><th>Ações</th></tr>';
  html += KC.DB.educators.map(e => '<tr><td><b>' + KC.esc(e.name) + '</b></td><td>' + KC.esc(e.email) + '</td><td>' + KC.esc(e.roleFuncao) + '</td><td><button class="btn sm ghost" onclick="openEducatorModal(\'' + e.id + '\')">✏️</button> <button class="btn sm bad" onclick="delEducator(\'' + e.id + '\')">🗑</button></td></tr>').join('');
  return html + '</table>';
}
function openEducatorModal(id) {
  const e = id ? KC.DB.educators.find(x => x.id === id) : { name: '', email: '', roleFuncao: 'Educador Infantil' };
  state.edit = id || null;
  openModal(id ? 'Editar educador' : 'Novo educador',
    '<label>Nome</label><input id="eName" value="' + KC.esc(e.name) + '"><label>E-mail (login)</label><input id="eEmail" value="' + KC.esc(e.email) + '"><label>Função</label><input id="eFunc" value="' + KC.esc(e.roleFuncao) + '">',
    '<button class="btn ghost" onclick="closeModal()">Cancelar</button><button class="btn" onclick="saveEducator()">Salvar</button>');
}
function saveEducator() {
  const data = { name: $('#eName').value.trim(), email: $('#eEmail').value.trim().toLowerCase(), roleFuncao: $('#eFunc').value.trim() };
  if (!data.name || !data.email.includes('@')) return toast('Informe nome e e-mail válidos', 1);
  if (state.edit) {
    const e = KC.DB.educators.find(x => x.id === state.edit);
    Object.assign(e, data);
    const u = KC.DB.users.find(x => x.id === e.userId);
    if (u) { u.name = data.name; u.email = data.email }
  } else {
    if (KC.DB.users.some(u => u.email.toLowerCase() === data.email)) return toast('Já existe um usuário com este e-mail', 1);
    const id = KC.uid('U');
    KC.DB.users.push({ id, name: data.name, email: data.email, role: 'educator', salt: null, passHash: null });
    KC.DB.educators.push(Object.assign({ id: KC.uid('E'), userId: id }, data));
    toast('Educador criado. Senha inicial: 123456 (ele pode alterar no portal).');
  }
  KC.save(); closeModal(); render();
}
function delEducator(id) {
  const e = KC.DB.educators.find(x => x.id === id);
  if (!e || !confirm('Excluir ' + e.name + '? A conta de acesso também será removida.')) return;
  KC.DB.users = KC.DB.users.filter(u => u.id !== e.userId);
  KC.DB.educators = KC.DB.educators.filter(x => x.id !== id);
  KC.save(); render();
}

function vFinance() {
  const S = KC.DB.settings;
  let html = '<div class="cards">'
    + '<div class="card"><div class="lbl">Valor/hora</div><div class="num">' + KC.fmtBRL(S.hourlyRate) + '</div></div>'
    + '<div class="card"><div class="lbl">Tolerância</div><div class="num">' + S.graceMinutes + ' min</div></div>'
    + '<div class="card"><div class="lbl">Mínimo cobrável</div><div class="num" style="font-size:16px">' + KC.fmtDur(S.minimumMinutes) + '</div></div>'
    + '<div class="card"><div class="lbl">Fechamento</div><div class="num" style="font-size:14px">dia ' + S.invoiceDay + ' · multa ' + S.lateFee + '%/h</div></div></div>';
  const pend = KC.DB.sessions.filter(s => s.checkOut && !s.invoiced);
  html += '<div class="toolbar"><h2>Sessões a faturar (' + pend.length + ')</h2><div>' + (pend.length ? '<button class="btn" onclick="doGenInvoices()">🧾 Gerar faturas e recibos</button>' : '') + '</div></div>';
  if (pend.length) {
    html += '<table><tr><th>Criança</th><th>Data</th><th>Horário</th><th>Valor</th></tr>'
      + pend.map(s => { const c = KC.calcSession(s); return '<tr><td>' + KC.esc(KC.childName(s.childId)) + '</td><td>' + KC.fmtDT(s.checkIn) + '</td><td>' + KC.fmtDT(s.checkIn) + ' → ' + KC.fmtDT(s.checkOut) + '</td><td><b>' + KC.fmtBRL(c.amount + c.lateFee) + '</b>' + (c.lateFee ? ' <small style="color:var(--bad)">(+' + KC.fmtBRL(c.lateFee) + ' multa)</small>' : '') + '</td></tr>' }).join('')
      + '</table><br>';
  }
  html += '<h2>Faturas emitidas</h2><table><tr><th>Nº</th><th>Responsável</th><th>Criança</th><th>Período</th><th>Total</th><th>Status</th><th>Ações</th></tr>';
  html += KC.DB.invoices.map(i => '<tr><td><b>' + KC.esc(i.number) + '</b></td><td>' + KC.esc(i.guardianName) + '</td><td>' + KC.esc(i.childrenNames) + '</td><td>' + KC.fmtD2(i.periodStart) + ' a ' + KC.fmtD2(i.periodEnd) + '</td><td><b>' + KC.fmtBRL(i.total) + '</b></td><td>' + invBadge(i.status) + '</td><td><button class="btn sm ghost" onclick="openReceipt(\'' + i.id + '\')">🧾</button> ' + (i.status !== 'paid' ? '<button class="btn sm ok" onclick="doPayInvoice(\'' + i.id + '\')">💳</button>' : '') + '</td></tr>').join('') || '<tr><td colspan="7">Nenhuma fatura.</td></tr>';
  return html + '</table>';
}
function invBadge(st) { return { open: '<span class="badge b-warn">ABERTA</span>', paid: '<span class="badge b-ok">PAGA</span>' }[st] }
function doGenInvoices() { const n = KC.genInvoices(); toast(n ? n + ' fatura(s) gerada(s)!' : 'Nada a faturar', n ? 0 : 1); render() }
function doPayInvoice(id) { KC.payInvoice(id); toast('Pagamento registrado — recibo disponível'); render() }
function openReceipt(id) {
  const i = KC.DB.invoices.find(x => x.id === id);
  const html = '<div class="receipt" id="receiptBox"><h2>🧾 ' + KC.esc(KC.DB.settings.institutionName) + '</h2><p style="font-size:12px;color:var(--mut)">RECIBO DE COBRANÇA ' + KC.esc(i.number) + ' · Validação: ' + KC.esc(i.id) + '</p><hr style="margin:10px 0"><div class="rline"><span>Responsável</span><b>' + KC.esc(i.guardianName) + '</b></div><div class="rline"><span>Criança</span><b>' + KC.esc(i.childrenNames) + '</b></div><div class="rline"><span>Período</span><b>' + KC.fmtD2(i.periodStart) + ' a ' + KC.fmtD2(i.periodEnd) + '</b></div><div class="rline"><span>Vencimento</span><b>dia ' + i.dueDay + ' de cada mês</b></div>'
    + i.items.map(it => '<div class="rline"><span>' + KC.esc(it.desc) + '</span><b>' + KC.fmtBRL(it.amount) + '</b></div>').join('')
    + '<div class="rline" style="font-size:16px"><span><b>TOTAL</b></span><b>' + KC.fmtBRL(i.total) + '</b></div><div class="rline"><span>Status</span><b>' + (i.status === 'paid' ? 'PAGO em ' + KC.fmtD2(i.paidAt) + ' · Recibo ' + KC.esc(i.receiptNo) : 'EM ABERTO') + '</b></div></div>';
  openModal('Recibo ' + i.number, html, '<button class="btn ghost" onclick="closeModal()">Fechar</button><button class="btn" onclick="printReceipt(\'' + i.id + '\')">🖨 Imprimir / PDF</button>');
}
function printReceipt(id) {
  const i = KC.DB.invoices.find(x => x.id === id);
  printHTML('<div class="receipt"><h2>🧾 ' + KC.esc(KC.DB.settings.institutionName) + '</h2><p style="font-size:12px;color:#666">RECIBO ' + KC.esc(i.number) + '</p><div class="rline"><span>Responsável</span><b>' + KC.esc(i.guardianName) + '</b></div><div class="rline"><span>Criança</span><b>' + KC.esc(i.childrenNames) + '</b></div>' + i.items.map(it => '<div class="rline"><span>' + KC.esc(it.desc) + '</span><b>' + KC.fmtBRL(it.amount) + '</b></div>').join('') + '<div class="rline"><span><b>TOTAL</b></span><b>' + KC.fmtBRL(i.total) + '</b></div><div class="rline"><span>Status</span><b>' + (i.status === 'paid' ? 'PAGO · ' + KC.esc(i.receiptNo) : 'EM ABERTO') + '</b></div></div>');
}

function vChat() {
  const rooms = KC.DB.children.map(c => c.id);
  if (!rooms.length) return '<h2>💬 Chat</h2><div class="empty">Nenhuma criança cadastrada.</div>';
  if (!state.chatChild || !rooms.includes(state.chatChild)) state.chatChild = rooms[0];
  const msgs = KC.DB.messages.filter(m => m.childId === state.chatChild);
  return '<div class="toolbar"><h2>💬 Chat — Educadores ↔ Responsáveis</h2></div><div class="chat-wrap"><div class="chat-side">'
    + rooms.map(cid => '<div class="' + (cid === state.chatChild ? 'active' : '') + '" onclick="state.chatChild=\'' + cid + '\';render()">🧒 ' + KC.esc(KC.childName(cid)) + '</div>').join('')
    + '</div><div class="chat-main"><div class="chat-msgs" id="msgs">'
    + (msgs.map(m => { const me = (m.fromRole === state.user.role); return '<div class="msg ' + (me ? 'me' : 'other') + '">' + KC.esc(m.text) + '<small>' + KC.esc(m.fromName) + ' · ' + KC.fmtDT(m.time) + '</small></div>' }).join('') || '<p class="empty">Sem mensagens ainda.</p>')
    + '</div><div class="chat-input"><input id="chatTxt" placeholder="Escreva sua mensagem..." onkeydown="if(event.key===\'Enter\')sendChat()"><button class="btn" onclick="sendChat()">➤</button></div></div></div>';
}
function sendChat() {
  const t = $('#chatTxt').value.trim();
  if (!t) return;
  KC.DB.messages.push({ id: KC.uid('M'), childId: state.chatChild, fromRole: state.user.role, fromName: state.user.name, text: t, time: KC.nowISO() });
  KC.notify('💬 Nova mensagem de ' + state.user.name + ' sobre ' + KC.childName(state.chatChild), 'guardian');
  KC.save(); render();
  const box = $('#msgs');
  if (box) box.scrollTop = box.scrollHeight;
}

function vSettings() {
  const S = KC.DB.settings;
  const opt = (v, l) => '<option value="' + v + '" ' + (S.rounding === v ? 'selected' : '') + '>' + l + '</option>';
  return '<h2>⚙️ Configurações do Sistema</h2><div class="card" style="max-width:640px"><label>Nome da instituição</label><input id="sName" value="' + KC.esc(S.institutionName) + '">'
    + '<div class="grid2"><div><label>Valor/hora (R$)</label><input type="number" step="0.5" id="sRate" value="' + S.hourlyRate + '"></div><div><label>Tolerância (min)</label><input type="number" id="sGrace" value="' + S.graceMinutes + '"></div></div>'
    + '<div class="grid2"><div><label>Mínimo cobrável (min)</label><input type="number" id="sMin" value="' + S.minimumMinutes + '"></div><div><label>Arredondamento</label><select id="sRound">' + opt('EXACT', 'Exato') + opt('CEIL_15', 'Arredondar p/ 15 min') + opt('CEIL_30', 'Arredondar p/ 30 min') + opt('CEIL_60', 'Hora cheia') + '</select></div></div>'
    + '<div class="grid2"><div><label>Mult. fim de semana</label><input type="number" step="0.1" id="sWeek" value="' + S.weekendMultiplier + '"></div><div><label>Mult. noturno (18h–7h)</label><input type="number" step="0.1" id="sNight" value="' + S.nightMultiplier + '"></div></div>'
    + '<div class="grid2"><div><label>Multa atraso (%/h após fechamento)</label><input type="number" step="0.5" id="sFee" value="' + S.lateFee + '"></div><div><label>Horário de fechamento (h)</label><input type="number" min="0" max="23" id="sClose" value="' + S.closingHour + '"></div></div>'
    + '<div class="grid2"><div><label>Dia fechamento fatura</label><input type="number" min="1" max="28" id="sDay" value="' + S.invoiceDay + '"></div><div></div></div>'
    + '<button class="btn" onclick="saveSettings()">💾 Salvar configurações</button><p style="font-size:12px;color:var(--mut);margin-top:10px">As novas regras passam a valer imediatamente para cálculos, recibos e painéis.</p></div>';
}
function saveSettings() {
  Object.assign(KC.DB.settings, {
    institutionName: $('#sName').value.trim() || 'KidsCare', hourlyRate: +$('#sRate').value || 0, graceMinutes: Math.max(0, +$('#sGrace').value || 0),
    minimumMinutes: Math.max(0, +$('#sMin').value || 0), rounding: $('#sRound').value, weekendMultiplier: +$('#sWeek').value || 1,
    nightMultiplier: +$('#sNight').value || 1, lateFee: Math.max(0, +$('#sFee').value || 0), closingHour: Math.min(23, Math.max(0, +$('#sClose').value || 0)), invoiceDay: Math.min(28, Math.max(1, +$('#sDay').value || 1))
  });
  KC.save(); toast('Configurações salvas ✅'); render();
}

function vEduDay() {
  let html = '<h2>⏰ Registro de Entrada e Saída</h2><div class="cards">'
    + '<div class="card"><label style="display:block">Criança</label><select id="eChild">' + KC.DB.children.map(c => '<option value="' + c.id + '">' + KC.esc(c.name) + (KC.openSession(c.id) ? ' · PRESENTE' : '') + '</option>').join('') + '</select><button class="btn" onclick="doToggle($(\'#eChild\').value)">⏱ Registrar Entrada / Saída</button></div>'
    + '<div class="card"><label style="display:block">📷 Leitor de QR Code</label><p style="font-size:12px;color:var(--mut);margin-bottom:8px">Aponte a câmera para o QR exibido no portal do responsável.</p><button class="btn ok" onclick="openScanner()">📷 Escanear QR</button></div></div>';
  html += '<h2>Presentes agora</h2><table><tr><th>Criança</th><th>Entrada</th><th>Tempo</th><th>Valor</th><th></th></tr>' + presentRows() + '</table>';
  return html;
}

function openScanner() {
  openModal('📷 Escanear QR Code',
    '<div id="scannerBox"><video id="qrVideo" autoplay playsinline muted></video></div>'
    + '<label>Ou digite/cole o código do QR</label><input id="qrManual" placeholder="KC:...">'
    + '<button class="btn ghost sm" onclick="scanManual()">Confirmar código digitado</button>',
    '<button class="btn ghost" onclick="closeModal()">Fechar</button>');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return toast('Câmera não disponível — use o código manual', 1);
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(stream => {
    state.camera = stream;
    const video = $('#qrVideo');
    video.srcObject = stream;
    video.play();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const tick = () => {
      if (!state.camera) return;
      if (!video.videoWidth) { requestAnimationFrame(tick); return }
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      ctx.drawImage(video, 0, 0);
      const code = window.jsQR && jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
      if (code && code.data) { handleQRToken(code.data); return }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }).catch(() => toast('Não foi possível acessar a câmera — use o código manual', 1));
}
function stopCamera() {
  if (state.camera) { state.camera.getTracks().forEach(t => t.stop()); state.camera = null }
}
function handleQRToken(token) {
  const child = KC.parseQR(token);
  stopCamera();
  closeModal();
  if (!child) return toast('QR inválido ou expirado — peça um novo código ao responsável', 1);
  const r = KC.toggleAttendance(child.id, 'qr');
  toast((r.action === 'in' ? '🏫 Entrada' : '🚪 Saída') + ' registrada via QR: ' + child.name);
  render();
}
function scanManual() { handleQRToken($('#qrManual').value) }

function vReport() {
  const today = new Date().toDateString();
  const kids = KC.DB.children;
  if (!kids.length) return '<h2>📝 Diário de Bordo</h2><div class="empty">Nenhuma criança cadastrada.</div>';
  const cid = (state.repChild && kids.find(c => c.id === state.repChild)) ? state.repChild : kids[0].id;
  state.repChild = cid;
  const r = KC.DB.reports.find(x => x.childId === cid && x.date === today) || { meals: false, nap: false, bathroom: false, mood: '', notes: '' };
  return '<h2>📝 Diário de Bordo</h2><div class="card" style="max-width:640px"><label>Criança</label><select id="rChild" onchange="state.repChild=this.value;render()">'
    + kids.map(c => '<option value="' + c.id + '" ' + (c.id === cid ? 'selected' : '') + '>' + KC.esc(c.name) + '</option>').join('')
    + '</select><label style="display:block;margin:8px 0"><input type="checkbox" id="rMeals" style="width:auto" ' + (r.meals ? 'checked' : '') + '> 🍽 Alimentou-se bem</label>'
    + '<label style="display:block;margin:8px 0"><input type="checkbox" id="rNap" style="width:auto" ' + (r.nap ? 'checked' : '') + '> 😴 Dormiu</label>'
    + '<label style="display:block;margin:8px 0"><input type="checkbox" id="rBath" style="width:auto" ' + (r.bathroom ? 'checked' : '') + '> 🚽 Banheiro/troca</label>'
    + '<label>Humor</label><input id="rMood" value="' + KC.esc(r.mood) + '" placeholder="ex: 😊 Feliz"><label>Observações</label><textarea id="rNotes">' + KC.esc(r.notes) + '</textarea>'
    + '<button class="btn" onclick="saveReport(\'' + cid + '\')">💾 Salvar diário de hoje</button></div>';
}
function saveReport(cid) {
  const today = new Date().toDateString();
  let r = KC.DB.reports.find(x => x.childId === cid && x.date === today);
  if (!r) { r = { childId: cid, date: today }; KC.DB.reports.push(r) }
  Object.assign(r, { meals: $('#rMeals').checked, nap: $('#rNap').checked, bathroom: $('#rBath').checked, mood: $('#rMood').value, notes: $('#rNotes').value });
  KC.notify('📝 Diário de ' + KC.childName(cid) + ' atualizado', 'guardian');
  KC.save(); toast('Diário salvo');
}

KC.onSync(() => { if (state.user) render() });

(async () => {
  await KC.load();
  const u = KC.currentUser();
  if (u && (u.role === 'admin' || u.role === 'educator')) {
    state.user = u;
    state.view = 'menu';
    $('#app').classList.remove('hidden');
    render();
  } else {
    KC.endSession();
    $('#loginScreen').classList.remove('hidden');
  }
})();
