const $ = id => document.getElementById(id);
const money = n => '₹' + Math.round(n).toLocaleString('en-IN');

// [key, label, min, max, step]
const fields = {
  sip: [['monthly','Monthly investment (₹)',500,100000,500],
        ['rate','Expected return (% a year)',0,30,0.5],
        ['years','Time period (years)',1,40,1]],
  swp: [['total','Total investment (₹)',10000,10000000,10000],
        ['withdraw','Monthly withdrawal (₹)',500,100000,500],
        ['rate','Expected return (% a year)',0,30,0.5],
        ['years','Time period (years)',1,40,1]]
};
const values = {
  sip: {monthly:5000, rate:12, years:10},
  swp: {total:1000000, withdraw:8000, rate:8, years:10}
};
let mode = 'sip';

// colour the slider track up to the thumb
function paint(slider) {
  const pct = (slider.value - slider.min) / (slider.max - slider.min) * 100;
  slider.style.setProperty('--fill', pct + '%');
}

function buildInputs() {
  $('inputs').innerHTML = fields[mode].map(([key,label,min,max,step]) => `
    <div class="field">
      <div class="row">
        <label for="${key}">${label}</label>
        <input type="number" id="${key}" data-key="${key}" min="${min}" step="any" value="${values[mode][key]}">
      </div>
      <input type="range" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${values[mode][key]}" aria-label="${label}">
    </div>`).join('');
  $('inputs').querySelectorAll('[type=range]').forEach(paint);
}

// SIP: money is added at the start of each month
function calcSIP({monthly, rate, years}) {
  const r = rate / 1200;
  let balance = 0;
  const rows = [];
  for (let m = 1; m <= years * 12; m++) {
    balance = (balance + monthly) * (1 + r);
    if (m % 12 === 0) rows.push([m / 12, monthly * m, balance - monthly * m, balance]);
  }
  return {invested: monthly * years * 12, final: balance, rows};
}

// SWP: balance earns return, then the withdrawal is taken at month end
function calcSWP({total, withdraw, rate, years}) {
  const r = rate / 1200;
  let balance = total, taken = 0, runOut = 0;
  const rows = [];
  for (let m = 1; m <= years * 12; m++) {
    balance *= 1 + r;
    const w = Math.min(withdraw, balance);
    balance -= w;
    taken += w;
    if (balance < 0.01 && !runOut) runOut = m;
    if (m % 12 === 0) rows.push([m / 12, taken, balance]);
  }
  return {total, taken, final: balance, runOut, rows};
}

function show({mainLabel, main, a, b, message, headings, rows}) {
  $('mainLabel').textContent = mainLabel;
  $('mainValue').textContent = money(main);
  $('labelA').textContent = a[0];
  $('valueA').textContent = money(a[1]);
  $('labelB').textContent = b[0];
  $('valueB').textContent = money(b[1]);
  $('message').textContent = message;

  // donut: yellow share first (clockwise from top), green for the rest
  const sum = a[1] + b[1];
  const yellow = sum ? b[1] / sum * 100 : 0;
  $('donut').style.background = `conic-gradient(var(--yellow) ${yellow}%, var(--green) 0)`;

  // balance is the last number in every row
  const balances = rows.map(row => row[row.length - 1]);
  const top = Math.max(...balances, 1);
  $('chart').innerHTML = balances.map((v, i) =>
    `<div style="height:${v / top * 100}%" title="Year ${i + 1}: ${money(v)}"></div>`).join('');

  $('head').innerHTML = '<tr>' + headings.map(h => `<th>${h}</th>`).join('') + '</tr>';
  $('body').innerHTML = rows.map(([year, ...nums]) =>
    `<tr><td>${year}</td>${nums.map(n => `<td>${money(n)}</td>`).join('')}</tr>`).join('');
}

function update() {
  const v = {...values[mode]};
  v.years = Math.min(100, Math.max(1, Math.round(v.years)));
  if (mode === 'sip') {
    const x = calcSIP(v);
    show({
      mainLabel: 'Maturity value', main: x.final,
      a: ['Invested', x.invested],
      b: ['Est. returns', x.final - x.invested],
      message: x.invested ? `Your money becomes ${(x.final / x.invested).toFixed(2)} times.` : '',
      headings: ['Year','Invested','Returns','Value'], rows: x.rows
    });
  } else {
    const x = calcSWP(v);
    show({
      mainLabel: 'Final balance', main: x.final,
      a: ['Total withdrawn', x.taken],
      b: ['Returns earned', Math.max(0, x.final + x.taken - x.total)],
      message: x.runOut
        ? `Your money runs out in year ${Math.ceil(x.runOut / 12)} (month ${x.runOut}).`
        : 'Your money lasts the full period.',
      headings: ['Year','Total withdrawn','Balance'], rows: x.rows
    });
  }
}

$('inputs').addEventListener('input', e => {
  const key = e.target.dataset.key;
  const n = Math.max(0, parseFloat(e.target.value) || 0);
  values[mode][key] = n;
  // keep the number box and slider in sync
  $('inputs').querySelectorAll(`[data-key="${key}"]`).forEach(el => {
    if (el !== e.target) el.value = n;
    if (el.type === 'range') paint(el);
  });
  update();
});

['sip','swp'].forEach(m => $(m + 'Btn').addEventListener('click', () => {
  mode = m;
  $('sipBtn').setAttribute('aria-pressed', m === 'sip');
  $('swpBtn').setAttribute('aria-pressed', m === 'swp');
  buildInputs();
  update();
}));

buildInputs();
update();