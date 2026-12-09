const KC = (() => {
  const KEY = 'kidscare_db_v3';
  const SESSION_KEY = 'kidscare_session_v3';
  const QR_TTL = 12 * 3600 * 1000;
  let DB = null;

  const uid = p => p + '-' + Math.random().toString(36).slice(2, 8).toUpperCase();
  const nowISO = () => new Date().toISOString();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmtBRL = v => (v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const fmtDT = iso => iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
  const fmtD2 = iso => new Date(iso).toLocaleDateString('pt-BR');
  const fmtDur = m => { m = Math.max(0, m | 0); const h = Math.floor(m / 60), mm = m % 60; return h ? h + 'h ' + String(mm).padStart(2, '0') + 'min' : mm + 'min' };
  const toLocal = iso => { const d = new Date(iso), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) };

  async function hashPass(pass, salt) {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '::' + pass));
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h1 = 0x811c9dc5, h2 = 0x01935;
    const s = salt + '::' + pass;
    for (let i = 0; i < s.length; i++) { h1 = ((h1 ^ s.charCodeAt(i)) * 0x01000193) >>> 0; h2 = (h2 + s.charCodeAt(i) * (i + 7)) >>> 0 }
    return 'f' + h1.toString(16) + h2.toString(16);
  }

  const randSalt = () => (typeof crypto !== 'undefined' && crypto.getRandomValues)
    ? [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('')
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

  const loadRaw = () => { const raw = localStorage.getItem(KEY); if (!raw) return null; try { return JSON.parse(raw) } catch (e) { return null } };

  function save() { localStorage.setItem(KEY, JSON.stringify(DB)) }

  function baseSeed() {
    const now = new Date(), d = n => new Date(now.getTime() - n * 864e5).toISOString();
    return {
      users: [
        { id: 'u1', name: 'Ana Souza', email: 'cuidador@kidscare.com', role: 'cuidador' },
        { id: 'u2', name: 'Carlos Lima', email: 'cuidador2@kidscare.com', role: 'cuidador' },
        { id: 'u3', name: 'Mariana Alves', email: 'responsavel@email.com', role: 'guardian' },
        { id: 'u4', name: 'João Pereira', email: 'joao@email.com', role: 'guardian' }
      ],
      children: [
        { id: 'c1', name: 'Sofia Alves', birth: '2021-03-10', group: 'Maternal II', allergies: 'Amendoim', notes: '', qr: null },
        { id: 'c2', name: 'Pedro Alves', birth: '2023-07-22', group: 'Berçário', allergies: '', notes: 'Soneca às 13h', qr: null },
        { id: 'c3', name: 'Lucas Pereira', birth: '2020-11-05', group: 'Infantil III', allergies: '', notes: '', qr: null }
      ],
      guardians: [
        { id: 'g1', userId: 'u3', childId: 'c1', name: 'Mariana Alves', email: 'responsavel@email.com', phone: '(11) 98888-0001', financial: true, pickup: true, chat: true },
        { id: 'g2', userId: 'u3', childId: 'c2', name: 'Mariana Alves', email: 'responsavel@email.com', phone: '(11) 98888-0001', financial: true, pickup: true, chat: true },
        { id: 'g3', userId: 'u4', childId: 'c3', name: 'João Pereira', email: 'joao@email.com', phone: '(11) 97777-0002', financial: true, pickup: true, chat: true }
      ],
      sessions: [
        { id: 's1', childId: 'c1', checkIn: d(6), checkOut: d(6), invoiced: true, source: 'qr' },
        { id: 's2', childId: 'c1', checkIn: d(5), checkOut: d(5), invoiced: true, source: 'manual' },
        { id: 's3', childId: 'c2', checkIn: d(5), checkOut: d(5), invoiced: true, source: 'qr' },
        { id: 's4', childId: 'c3', checkIn: d(0), checkOut: null, invoiced: false, source: 'qr' }
      ],
      invoices: [],
      messages: [
        { id: 'm1', childId: 'c1', fromRole: 'cuidador', fromName: 'Carlos Lima', text: 'Sofia almoçou muito bem hoje! 😊', time: d(1) },
        { id: 'm2', childId: 'c1', fromRole: 'guardian', fromName: 'Mariana Alves', text: 'Que ótimo, obrigada por avisar!', time: d(1) }
      ],
      reports: [{ childId: 'c1', date: new Date().toDateString(), meals: true, nap: true, bathroom: true, mood: '😊 Feliz', notes: 'Brincou no parque.' }],
      notifs: [],
      settings: {
        institutionName: 'Cuidado Infantil Ana', hourlyRate: 25, graceMinutes: 10, minimumMinutes: 30,
        rounding: 'CEIL_15', nightMultiplier: 1.2, weekendMultiplier: 1.5, lateFee: 2, closingHour: 19, invoiceDay: 1,
        invoiceSeq: 1, receiptSeq: 5000
      }
    };
  }

  async function load() {
    DB = loadRaw();
    if (!DB) {
      DB = baseSeed();
      for (const u of DB.users) { u.salt = randSalt(); u.passHash = await hashPass('123456', u.salt) }
      save();
    }
    return DB;
  }

  async function login(email, pass, allowedRoles) {
    const u = DB.users.find(x => x.email.toLowerCase() === String(email).trim().toLowerCase());
    if (!u || !u.passHash || !u.salt) return null;
    if ((await hashPass(pass, u.salt)) !== u.passHash) return null;
    if (allowedRoles && !allowedRoles.includes(u.role)) return { roleBlocked: true };
    return u;
  }

  const currentUser = () => { const id = sessionStorage.getItem(SESSION_KEY); return id ? (DB.users.find(u => u.id === id) || null) : null };
  const startSession = u => sessionStorage.setItem(SESSION_KEY, u.id);
  const endSession = () => sessionStorage.removeItem(SESSION_KEY);

  async function changePass(userId, oldPass, newPass) {
    const u = DB.users.find(x => x.id === userId);
    if (!u) return 'Usuário não encontrado';
    if ((await hashPass(oldPass, u.salt)) !== u.passHash) return 'Senha atual incorreta';
    if (!newPass || newPass.length < 6) return 'A nova senha precisa ter ao menos 6 caracteres';
    u.salt = randSalt();
    u.passHash = await hashPass(newPass, u.salt);
    save();
    return null;
  }

  function calcSession(s) {
    const S = DB.settings;
    const ini = new Date(s.checkIn), out = s.checkOut ? new Date(s.checkOut) : new Date();
    const raw = Math.floor((out - ini) / 60000);
    if (raw <= S.graceMinutes) return { raw, bill: 0, hours: 0, amount: 0, mult: 1, lateFee: 0 };
    let bill = raw;
    if (S.rounding === 'CEIL_15') bill = Math.ceil(raw / 15) * 15;
    if (S.rounding === 'CEIL_30') bill = Math.ceil(raw / 30) * 30;
    if (S.rounding === 'CEIL_60') bill = Math.ceil(raw / 60) * 60;
    if (bill < S.minimumMinutes) bill = S.minimumMinutes;
    const day = ini.getDay(), h = ini.getHours();
    let mult = 1;
    if (day === 0 || day === 6) mult *= S.weekendMultiplier;
    if (h >= 18 || h < 7) mult *= S.nightMultiplier;
    const amount = +((bill / 60) * S.hourlyRate * mult).toFixed(2);
    const lateHours = out.getHours() >= S.closingHour ? Math.max(0, Math.floor((out - new Date(out.getFullYear(), out.getMonth(), out.getDate(), S.closingHour, 0, 0).getTime()) / 60000)) : 0;
    const lateFee = lateHours > 0 ? +(amount * (S.lateFee / 100) * lateHours).toFixed(2) : 0;
    return { raw, bill, hours: bill / 60, amount, mult, lateFee };
  }

  function notify(text, forRole) {
    DB.notifs.unshift({ id: uid('N'), text, forRole: forRole || 'all', time: nowISO() });
    if (DB.notifs.length > 50) DB.notifs.pop();
  }

  const childName = id => (DB.children.find(c => c.id === id) || {}).name || '—';
  const openSession = cid => DB.sessions.find(s => s.childId === cid && !s.checkOut);
  const guardiansOf = cid => DB.guardians.filter(g => g.childId === cid);
  const childrenOfUser = uid_ => DB.guardians.filter(g => g.userId === uid_).map(g => Object.assign({}, g, { child: DB.children.find(c => c.id === g.childId) })).filter(x => x.child);

  function markAttendance(childId, action, source, actorRole) {
    const isGuardian = actorRole === 'guardian';
    const by = isGuardian ? 'pelo responsável' : 'pelo cuidador';
    const targetRole = isGuardian ? 'cuidador' : 'guardian';
    const today = new Date().toDateString();
    const todays = DB.sessions.filter(s => s.childId === childId && new Date(s.checkIn).toDateString() === today);
    if (action === 'in') {
      const open = openSession(childId);
      if (open) return { ok: false, msg: 'Entrada já registrada ' + by + ' às ' + fmtDT(open.checkIn) + ' — vale o primeiro registro' };
      if (todays.length) return { ok: false, msg: 'Entrada e saída de hoje já registradas — vale o primeiro registro' };
      const s = { id: uid('S'), childId, checkIn: nowISO(), checkOut: null, invoiced: false, source: source || 'manual' };
      DB.sessions.push(s);
      notify('🏫 Entrada registrada: ' + childName(childId) + ' (' + by + ')', targetRole);
      save();
      return { ok: true, action: 'in', session: s };
    }
    const open = openSession(childId);
    if (open) {
      open.checkOut = nowISO();
      notify('🚪 Saída registrada: ' + childName(childId) + ' (' + by + ')', targetRole);
      save();
      return { ok: true, action: 'out', session: open };
    }
    if (todays.length) return { ok: false, msg: 'Saída já registrada ' + by + ' às ' + fmtDT(todays[0].checkOut) + ' — vale o primeiro registro' };
    return { ok: false, msg: 'Nenhuma entrada registrada hoje para ' + childName(childId) };
  }

  function toggleAttendance(childId, source, actorRole) {
    return markAttendance(childId, openSession(childId) ? 'out' : 'in', source, actorRole);
  }

  function ensureQR(childId) {
    const c = DB.children.find(x => x.id === childId);
    if (!c) return null;
    if (!c.qr || c.qr.exp < Date.now()) { c.qr = { code: Math.random().toString(36).slice(2, 10).toUpperCase(), exp: Date.now() + QR_TTL }; save() }
    return c.qr;
  }
  const qrToken = childId => { const q = ensureQR(childId); return q ? 'KC:' + childId + ':' + q.code : null };
  function parseQR(token) {
    const m = /^KC:([A-Za-z0-9-]+):([A-Za-z0-9]+)$/.exec(String(token || '').trim());
    if (!m) return null;
    const c = DB.children.find(x => x.id === m[1]);
    if (!c || !c.qr || c.qr.code !== m[2] || c.qr.exp < Date.now()) return null;
    return c;
  }

  function genInvoices() {
    const S = DB.settings;
    const pend = DB.sessions.filter(s => s.checkOut && !s.invoiced);
    if (!pend.length) return 0;
    const byChild = {};
    pend.forEach(s => { (byChild[s.childId] = byChild[s.childId] || []).push(s) });
    let count = 0;
    Object.keys(byChild).forEach(cid => {
      const g = DB.guardians.find(x => x.childId === cid && x.financial) || DB.guardians.find(x => x.childId === cid);
      const items = byChild[cid].map(s => {
        const c = calcSession(s);
        s.invoiced = true;
        const it = { date: s.checkIn, desc: fmtDT(s.checkIn) + ' → ' + fmtDT(s.checkOut) + ' · ' + fmtDur(c.bill) + (c.mult !== 1 ? ' (mult ' + c.mult + 'x)' : ''), amount: c.amount };
        const list = [it];
        if (c.lateFee > 0) list.push({ date: s.checkIn, desc: '⏰ Multa por atraso (' + S.lateFee + '%/h após ' + S.closingHour + 'h)', amount: c.lateFee });
        return list;
      }).flat();
      const total = +items.reduce((t, i) => t + i.amount, 0).toFixed(2);
      const number = 'F-' + (1000 + S.invoiceSeq);
      S.invoiceSeq++;
      DB.invoices.push({ id: uid('I'), number, childId: cid, guardianName: g ? g.name : '—', childrenNames: childName(cid), periodStart: items[0].date, periodEnd: nowISO(), dueDay: S.invoiceDay, items, total, status: 'open', receiptNo: null });
      if (g) notify('🧾 Nova fatura ' + number + ' (' + fmtBRL(total) + ') de ' + childName(cid), 'guardian');
      count++;
    });
    save();
    return count;
  }

  function payInvoice(id) {
    const i = DB.invoices.find(x => x.id === id);
    if (!i || i.status === 'paid') return null;
    i.status = 'paid';
    i.paidAt = nowISO();
    i.receiptNo = 'R-' + DB.settings.receiptSeq;
    DB.settings.receiptSeq++;
    notify('✅ Pagamento confirmado: ' + i.number, 'guardian');
    save();
    return i;
  }

  function onSync(cb) {
    window.addEventListener('storage', e => { if (e.key === KEY && e.newValue) { DB = JSON.parse(e.newValue); cb() } });
    window.addEventListener('focus', () => { const fresh = loadRaw(); if (fresh && fresh !== DB) { DB = fresh; cb() } });
  }

  return {
    get DB() { return DB },
    load, save, login, logout: endSession, startSession, endSession, currentUser, changePass,
    calcSession, notify, markAttendance, toggleAttendance, openSession, childName, guardiansOf, childrenOfUser,
    ensureQR, qrToken, parseQR, genInvoices, payInvoice, onSync,
    uid, nowISO, esc, fmtBRL, fmtDT, fmtD2, fmtDur, toLocal
  };
})();
