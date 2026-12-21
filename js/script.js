/* ================================================================
   Трекер расходов — интерактивное клиентское приложение
   Массивы и объекты для данных, DOM и события для интерфейса
   ================================================================ */

/* ---------- Константы и справочники ---------- */
const CATEGORIES = {
  'Продукты':    { color:'#ef4444', icon:'🛒' },
  'Транспорт':   { color:'#f59e0b', icon:'🚌' },
  'Кафе':        { color:'#22c55e', icon:'☕' },
  'Одежда':      { color:'#8b5cf6', icon:'👕' },
  'Развлечения': { color:'#06b6d4', icon:'🎬' },
  'Здоровье':    { color:'#14b8a6', icon:'💊' },
  'Прочее':      { color:'#94a3b8', icon:'📦' },
};
const BUDGET_MONTHLY = 50000; // бюджет расходов на месяц, ₽

/* ---------- Данные: массив объектов ---------- */
let operations = [
  { id:1, type:'expense', amount:1450,  date:'2026-12-18', category:'Продукты',    account:'Карта Сбербанка', comment:'Супермаркет «Перекрёсток», покупки на неделю' },
  { id:2, type:'expense', amount:680,   date:'2026-12-18', category:'Транспорт',   account:'Наличные',        comment:'Такси до аэропорта' },
  { id:3, type:'income',  amount:75000, date:'2026-12-10', category:'Прочее',      account:'Карта Сбербанка', comment:'Зарплата за ноябрь' },
  { id:4, type:'expense', amount:5200,  date:'2026-12-15', category:'Одежда',      account:'Карта Сбербанка', comment:'Зимняя куртка' },
  { id:5, type:'expense', amount:1240,  date:'2026-12-14', category:'Кафе',        account:'Наличные',        comment:'Кофе с коллегами' },
  { id:6, type:'expense', amount:890,   date:'2026-12-12', category:'Продукты',    account:'Наличные',        comment:'Овощи и фрукты на рынке' },
  { id:7, type:'expense', amount:2300,  date:'2026-12-08', category:'Развлечения', account:'Карта Сбербанка', comment:'Кино, два билета' },
  { id:8, type:'expense', amount:1500,  date:'2026-11-20', category:'Продукты',    account:'Карта Сбербанка', comment:'Продукты на неделю' },
  { id:9, type:'income',  amount:12000, date:'2026-11-15', category:'Прочее',      account:'Карта Сбербанка', comment:'Фриланс-проект' },
  { id:10,type:'expense', amount:3400,  date:'2026-11-12', category:'Здоровье',    account:'Карта Сбербанка', comment:'Стоматолог' },
];
let nextId = 11;

/* ---------- Состояние фильтров ---------- */
const filters = { type:'all', category:'all', account:'all', search:'' };
let currentPeriod = 'month';

/* ---------- Поиск элементов (DOM) ---------- */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const opsBody = $('#opsBody');
const emptyState = $('#emptyState');

/* ---------- Утилиты ---------- */
function fmt(n) { return n.toLocaleString('ru-RU') + ' ₽'; }
function escapeHTML(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function formatDate(iso) {
  const [y,m,d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

/* Операции, попадающие в выбранный период */
function inPeriod(op) {
  if (currentPeriod === 'all') return true;
  const opMonth = op.date.slice(0,7);
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  const prev = new Date(now.getFullYear(), now.getMonth()-1);
  const prevMonth = `${prev.getFullYear()}-${String(prev.getMonth()+1).padStart(2,'0')}`;
  if (currentPeriod === 'month') return opMonth === thisMonth;
  return opMonth === prevMonth;
}

/* Применение всех фильтров */
function applyFilters() {
  return operations.filter(op =>
    inPeriod(op) &&
    (filters.type === 'all' || op.type === filters.type) &&
    (filters.category === 'all' || op.category === filters.category) &&
    (filters.account === 'all' || op.account === filters.account) &&
    (!filters.search || op.comment.toLowerCase().includes(filters.search))
  );
}

/* ---------- Рендер карточек статистики ---------- */
function renderStats() {
  const list = operations.filter(inPeriod);
  let income = 0, expense = 0;
  for (const op of list) {
    if (op.type === 'income') income += op.amount;
    else expense += op.amount;
  }
  const balance = income - expense;
  const periodName = { month:'в этом месяце', prev:'в прошлом месяце', all:'за всё время' }[currentPeriod];

  $('#statIncome').textContent  = fmt(income);
  $('#statIncomeSub').textContent  = periodName;
  $('#statExpense').textContent = fmt(expense);
  $('#statExpenseSub').textContent = periodName;
  $('#statBalance').textContent = fmt(balance);
  $('#statBalance').style.color = balance >= 0 ? 'var(--green)' : 'var(--red)';

  // Бюджет считаем только для текущего месяца
  if (currentPeriod === 'month') {
    const pct = Math.min(100, Math.round(expense / BUDGET_MONTHLY * 100));
    $('#statBudget').textContent = pct + '%';
    $('#budgetBar').style.width = pct + '%';
    $('#statBudgetSub').textContent = `${fmt(expense)} из ${fmt(BUDGET_MONTHLY)}`;
  } else {
    $('#statBudget').textContent = '—';
    $('#budgetBar').style.width = '0%';
    $('#statBudgetSub').textContent = 'бюджет действует на текущий месяц';
  }
}

/* ---------- Кольцевая диаграмма расходов (SVG) ---------- */
function renderDonut() {
  const expenses = operations.filter(op => inPeriod(op) && op.type === 'expense');
  const total = expenses.reduce((s, op) => s + op.amount, 0);

  // Суммирование по категориям (объект: категория -> сумма)
  const byCat = {};
  for (const op of expenses) byCat[op.category] = (byCat[op.category] || 0) + op.amount;
  const rows = Object.entries(byCat).sort((a,b) => b[1] - a[1]);

  const R = 54, C = 2 * Math.PI * R;
  let offset = 0;
  let svg = `<svg viewBox="0 0 140 140" width="180" height="180">
    <circle cx="70" cy="70" r="${R}" fill="none" stroke="#f1f5f9" stroke-width="16"/>`;
  for (const [cat, sum] of rows) {
    const frac = sum / total;
    const seg = C * frac;
    svg += `<circle cx="70" cy="70" r="${R}" fill="none"
      stroke="${CATEGORIES[cat].color}" stroke-width="16"
      stroke-dasharray="${seg} ${C - seg}" stroke-dashoffset="${-offset}"
      transform="rotate(-90 70 70)"/>`;
    offset += seg;
  }
  svg += '</svg>';
  const center = `<div class="donut-center"><small class="dim">Всего расходов</small><b>${fmt(total)}</b></div>`;

  $('#donutBox').innerHTML = total > 0 ? svg + center : '';

  // Таблица категорий
  const table = $('#catTable');
  if (!rows.length) {
    table.innerHTML = '<tr><td class="dim">Нет расходов за период</td></tr>';
    return;
  }
  table.innerHTML = rows.map(([cat, sum]) => `
    <tr>
      <td><span class="dot" style="background:${CATEGORIES[cat].color}"></span>${cat}</td>
      <td class="sum">${fmt(sum)}</td>
      <td class="pct">${Math.round(sum/total*100)}%</td>
    </tr>`).join('');
}

/* ---------- Бар-чарт динамики расходов ---------- */
function renderChart() {
  const expenses = operations.filter(op => inPeriod(op) && op.type === 'expense');
  const chart = $('#barChart');
  const axis = $('#chartAxis');
  $('#chartCaption').textContent =
    { month:'по дням месяца', prev:'по дням месяца', all:'по месяцам' }[currentPeriod];

  if (!expenses.length) {
    chart.innerHTML = '<p class="dim small" style="margin:auto">Нет данных за период</p>';
    axis.innerHTML = '';
    return;
  }

  let labels, sums;
  if (currentPeriod === 'all') {
    // По месяцам
    const byMonth = {};
    for (const op of expenses) {
      const key = op.date.slice(0,7);
      byMonth[key] = (byMonth[key] || 0) + op.amount;
    }
    const keys = Object.keys(byMonth).sort();
    labels = keys.map(k => k.slice(5,7) + '.' + k.slice(2,4));
    sums = keys.map(k => byMonth[k]);
  } else {
    // По дням выбранного месяца
    const sample = expenses[0].date.slice(0,7);
    const byDay = {};
    for (const op of expenses) byDay[op.date.slice(8,10)] = (byDay[op.date] ? byDay[op.date] : 0) + op.amount;
    const [y,m] = [sample.slice(0,4), sample.slice(5,7)];
    const days = new Date(Number(y), Number(m), 0).getDate();
    labels = []; sums = [];
    for (let d = 1; d <= days; d += 3) {           // каждые 3 дня — компактно
      const dd = String(d).padStart(2,'0');
      let s = 0;
      for (const op of expenses) {
        const day = Number(op.date.slice(8,10));
        if (day >= d && day < d + 3) s += op.amount;
      }
      labels.push(dd); sums.push(s);
    }
  }

  const max = Math.max(...sums, 1);
  chart.innerHTML = sums.map((s, i) => `
    <div class="bar" style="height:${(s/max*100).toFixed(1)}%">
      <span class="tip">${labels[i]}: ${fmt(s)}</span>
    </div>`).join('');
  axis.innerHTML = labels.map(l => `<span>${l}</span>`).join('');
}

/* ---------- Таблица операций ---------- */
function renderOps() {
  const list = applyFilters().sort((a,b) => b.date.localeCompare(a.date) || b.id - a.id);

  emptyState.classList.toggle('show', list.length === 0);
  $('.table-wrap').style.display = list.length ? 'block' : 'none';

  opsBody.innerHTML = list.map(op => {
    const c = CATEGORIES[op.category] || { color:'#94a3b8', icon:'📦' };
    return `
    <tr data-id="${op.id}">
      <td class="dim">${formatDate(op.date)}</td>
      <td>${escapeHTML(op.comment) || '<span class="dim">Без описания</span>'}</td>
      <td><span class="cat-tag"><span class="dot" style="background:${c.color}"></span>${op.category}</span></td>
      <td class="dim">${op.account}</td>
      <td class="sum-cell ${op.type}">${op.type === 'income' ? '+' : '−'}${fmt(op.amount)}</td>
      <td><button class="del-btn" title="Удалить">🗑</button></td>
    </tr>`;
  }).join('');

  // Сводка по фильтру
  const filteredTotal = list.reduce((s,op) => s + op.amount, 0);
  const summary = $('#filterSummary');
  summary.classList.add('show');
  summary.innerHTML = `Показано <b>${list.length}</b> из <b>${operations.filter(inPeriod).length}</b> операций · Сумма: <b>${fmt(filteredTotal)}</b>`;
  $('#opsBadge').textContent = `${list.length} записей`;
}

/* ---------- Полный пересчёт интерфейса ---------- */
function renderAll() {
  renderStats();
  renderDonut();
  renderChart();
  renderOps();
}

/* ================================================================
   Добавление операции (модальное окно + валидация)
   ================================================================ */
const overlay = $('#modalOverlay');
let modalType = 'expense';

function openModal() {
  overlay.classList.add('open');
  $('#fDate').value = new Date().toISOString().slice(0,10);
  $('#fAmount').focus();
}
function closeModal() {
  overlay.classList.remove('open');
  $('#opForm').reset();
  clearErrors();
}
function clearErrors() {
  $('#errAmount').textContent = '';
  $('#errDate').textContent = '';
  $('#errCategory').textContent = '';
  $('#formError').classList.remove('show');
  $$('#opForm .input').forEach(el => el.classList.remove('error'));
}

$('#openModalBtn').addEventListener('click', openModal);
$('#closeModalBtn').addEventListener('click', closeModal);
$('#cancelBtn').addEventListener('click', closeModal);
overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });

/* Переключатель расход/доход */
$('#typeSeg').addEventListener('click', e => {
  const btn = e.target.closest('.seg');
  if (!btn) return;
  modalType = btn.dataset.type;
  $$('#typeSeg .seg').forEach(b => b.classList.toggle('active', b === btn));
});

/* Валидация формы и добавление */
$('#opForm').addEventListener('submit', e => {
  e.preventDefault();
  clearErrors();

  const amountStr = $('#fAmount').value.trim().replace(',', '.');
  const amount = Number(amountStr);
  const date = $('#fDate').value;
  const category = $('#fCategory').value;
  const account = $('#fAccount').value;
  const comment = $('#fComment').value.trim();

  let ok = true;
  // Сумма: число и положительная
  if (!amountStr || isNaN(amount)) {
    $('#errAmount').textContent = 'Введите число, например 1200';
    $('#fAmount').classList.add('error'); ok = false;
  } else if (amount <= 0) {
    $('#errAmount').textContent = 'Сумма должна быть положительной';
    $('#fAmount').classList.add('error'); ok = false;
  }
  // Дата обязательна
  if (!date) {
    $('#errDate').textContent = 'Выберите дату операции';
    $('#fDate').classList.add('error'); ok = false;
  }
  // Категория обязательна
  if (!category) {
    $('#errCategory').textContent = 'Выберите категорию';
    $('#fCategory').classList.add('error'); ok = false;
  }
  if (!ok) {
    $('#formError').textContent = 'Проверьте поля, отмеченные красным';
    $('#formError').classList.add('show');
    return;
  }

  operations.push({
    id: nextId++,
    type: modalType,
    amount: Math.round(amount * 100) / 100,
    date, category, account,
    comment
  });

  closeModal();
  renderAll();
  showToast(`Операция добавлена: ${modalType === 'income' ? 'доход' : 'расход'} ${fmt(amount)}`);
});

/* ================================================================
   Удаление операции (делегирование событий + анимация)
   ================================================================ */
opsBody.addEventListener('click', e => {
  const btn = e.target.closest('.del-btn');
  if (!btn) return;
  const row = btn.closest('tr');
  const id = Number(row.dataset.id);

  // Анимация удаления, затем удаление из массива и перерендер
  row.classList.add('removing');
  setTimeout(() => {
    operations = operations.filter(op => op.id !== id);
    renderAll();
    showToast('Операция удалена');
  }, 350);
});

/* ================================================================
   Фильтры и поиск
   ================================================================ */
$('#typeChips').addEventListener('click', e => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  filters.type = chip.dataset.type;
  $$('#typeChips .chip').forEach(c => c.classList.toggle('active', c === chip));
  renderOps();
});
$('#catFilter').addEventListener('change', e => { filters.category = e.target.value; renderOps(); });
$('#accountFilter').addEventListener('change', e => { filters.account = e.target.value; renderOps(); });
$('#searchInput').addEventListener('input', e => { filters.search = e.target.value.toLowerCase().trim(); renderOps(); });
$('#periodSelect').addEventListener('change', e => {
  currentPeriod = e.target.value;
  $('#opsTitle').textContent = currentPeriod === 'month' ? 'Последние операции' : 'Операции периода';
  renderAll();
});

/* Заполнение селектов фильтров и формы категориями */
function fillSelects() {
  const catFilter = $('#catFilter');
  for (const cat of Object.keys(CATEGORIES)) {
    catFilter.insertAdjacentHTML('beforeend', `<option value="${cat}">${cat}</option>`);
    $('#fCategory').insertAdjacentHTML('beforeend', `<option value="${cat}">${CATEGORIES[cat].icon} ${cat}</option>`);
  }
  const accounts = [...new Set(operations.map(op => op.account))];
  for (const acc of accounts) {
    $('#accountFilter').insertAdjacentHTML('beforeend', `<option value="${acc}">${acc}</option>`);
  }
}

/* ================================================================
   Мобильное меню и мелочи
   ================================================================ */
$('#burgerBtn').addEventListener('click', () => {
  $('#sidebar').classList.add('open');
  $('#overlay').classList.add('show');
});
$('#overlay').addEventListener('click', () => {
  $('#sidebar').classList.remove('open');
  $('#overlay').classList.remove('show');
});

/* Навигация: подсветка активного пункта (визуальное состояние) */
$$('.side-link').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    $$('.side-link').forEach(l => l.classList.remove('active'));
    link.classList.add('active');
    $('#sidebar').classList.remove('open');
    $('#overlay').classList.remove('show');
    if (link.dataset.page !== 'Обзор') {
      showToast(`Раздел «${link.dataset.page}» — в этой работе реализован обзор`);
    }
  });
});

/* Тост — визуальная обратная связь */
let toastTimer;
function showToast(text, isError = false) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.toggle('err', isError);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- Запуск ---------- */
fillSelects();
renderAll();
