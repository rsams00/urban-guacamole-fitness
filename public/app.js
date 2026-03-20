// =====================
// DATA MANAGEMENT
// =====================
function getData(key, fallback = []) {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; }
}
function saveData(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
function getGoals() { return getData('ft_goals', {}); }
function getProfile() { return getData('ft_profile', {}); }

// =====================
// PERIOD STATE
// =====================
const chartPeriods = {};
const chartInited = {};

function initPeriodFilters() {
  document.querySelectorAll('.period-filters').forEach(div => {
    const chartId = div.dataset.chart;
    if (!chartId || chartInited[chartId]) return;
    chartInited[chartId] = true;
    chartPeriods[chartId] = chartPeriods[chartId] || div.querySelector('.period-btn.active')?.dataset.period || 'daily';

    div.querySelectorAll('.period-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        chartPeriods[chartId] = btn.dataset.period;
        div.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderChartById(chartId, btn.dataset.period);
      });
    });
  });
}

// =====================
// AGGREGATION
// =====================
function aggregateByPeriod(entries, dateKey, valueKey, period, aggType = 'avg') {
  const valid = entries.filter(e => e[valueKey] != null && e[dateKey]);
  if (!valid.length) return { labels: [], values: [] };
  const sorted = valid.sort((a, b) => new Date(a[dateKey]) - new Date(b[dateKey]));

  if (period === 'daily') {
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 30);
    const filtered = sorted.filter(e => new Date(e[dateKey]) >= cutoff);
    return { labels: filtered.map(e => fmtDate(e[dateKey])), values: filtered.map(e => e[valueKey]) };
  }

  const groups = {};
  sorted.forEach(e => {
    const d = new Date(e[dateKey]);
    let key, label;
    if (period === 'monthly') {
      key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    } else if (period === 'quarterly') {
      const q = Math.floor(d.getMonth() / 3) + 1;
      key = `${d.getFullYear()}-Q${q}`;
      label = `Q${q} '${String(d.getFullYear()).slice(2)}`;
    } else if (period === 'yearly') {
      key = String(d.getFullYear());
      label = String(d.getFullYear());
    }
    if (!groups[key]) groups[key] = { label, values: [] };
    groups[key].values.push(e[valueKey]);
  });

  const keys = Object.keys(groups).sort();
  return {
    labels: keys.map(k => groups[k].label),
    values: keys.map(k => {
      const vals = groups[k].values;
      if (aggType === 'sum') return vals.reduce((s, v) => s + v, 0);
      return Math.round(vals.reduce((s, v) => s + v, 0) / vals.length * 10) / 10;
    })
  };
}

function aggregateWorkoutFreq(period) {
  const wkLogs = getData('ft_workouts');
  if (!wkLogs.length) return { labels: [], values: [] };

  if (period === 'weekly') {
    const weeks = [], counts = [];
    for (let i = 11; i >= 0; i--) {
      const start = new Date(); start.setDate(start.getDate() - i * 7);
      const end = new Date(start); end.setDate(start.getDate() + 6);
      const cnt = wkLogs.filter(e => { const d = new Date(e.date); return d >= start && d <= end; }).length;
      weeks.push('Wk ' + start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
      counts.push(cnt);
    }
    return { labels: weeks, values: counts };
  }

  const groups = {};
  wkLogs.forEach(e => {
    const d = new Date(e.date);
    let key, label;
    if (period === 'monthly') {
      key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    } else if (period === 'quarterly') {
      const q = Math.floor(d.getMonth() / 3) + 1;
      key = `${d.getFullYear()}-Q${q}`;
      label = `Q${q} '${String(d.getFullYear()).slice(2)}`;
    } else if (period === 'yearly') {
      key = String(d.getFullYear());
      label = String(d.getFullYear());
    }
    if (!groups[key]) groups[key] = { label, count: 0 };
    groups[key].count++;
  });
  const keys = Object.keys(groups).sort();
  return { labels: keys.map(k => groups[k].label), values: keys.map(k => groups[k].count) };
}

// =====================
// CHART REGISTRY
// =====================
const chartInstances = {};
function destroyChart(id) { if (chartInstances[id]) { chartInstances[id].destroy(); delete chartInstances[id]; } }

const COLORS = { navy:'#0f1e45', accent:'#2563eb', teal:'#0ea5e9', purple:'#8b5cf6', green:'#10b981', orange:'#f59e0b', red:'#ef4444', gray:'#94a3b8' };

const chartDefaults = {
  plugins: {
    legend: { labels: { font: { family: 'Inter', size: 11 }, color: '#475569', usePointStyle: true, pointStyleWidth: 8 } },
    tooltip: { backgroundColor: '#0f1e45', titleColor: '#fff', bodyColor: '#cbd5e1', padding: 12, cornerRadius: 10, titleFont: { family: 'Inter' }, bodyFont: { family: 'Inter' } }
  },
  scales: {
    x: { grid: { display: false }, ticks: { font: { family: 'Inter', size: 10 }, color: '#94a3b8', maxRotation: 45 } },
    y: { grid: { color: '#f1f5f9' }, ticks: { font: { family: 'Inter', size: 10 }, color: '#94a3b8' } }
  },
  responsive: true,
  maintainAspectRatio: false
};

function makeLineChart(id, labels, datasets) {
  destroyChart(id);
  const ctx = document.getElementById(id);
  if (!ctx || !labels.length) return;
  chartInstances[id] = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets: datasets.map(d => ({ ...d, tension: 0.4, fill: true, pointRadius: 4, pointHoverRadius: 6, borderWidth: 2.5 })) },
    options: { ...chartDefaults, plugins: { ...chartDefaults.plugins, legend: { display: datasets.length > 1, labels: chartDefaults.plugins.legend.labels } } }
  });
}

function makeBarChart(id, labels, datasets) {
  destroyChart(id);
  const ctx = document.getElementById(id);
  if (!ctx || !labels.length) return;
  chartInstances[id] = new Chart(ctx, {
    type: 'bar',
    data: { labels, datasets: datasets.map(d => ({ ...d, borderRadius: 6, borderSkipped: false })) },
    options: { ...chartDefaults, plugins: { ...chartDefaults.plugins, legend: { display: datasets.length > 1, labels: chartDefaults.plugins.legend.labels } } }
  });
}

function makeDoughnutChart(id, labels, data, colors) {
  destroyChart(id);
  const ctx = document.getElementById(id);
  if (!ctx || !data.some(v => v > 0)) return;
  chartInstances[id] = new Chart(ctx, {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 0, hoverOffset: 8 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { font: { family: 'Inter', size: 11 }, color: '#475569', usePointStyle: true, padding: 14 } },
        tooltip: chartDefaults.plugins.tooltip
      }
    }
  });
}

function toggleNoData(canvasId, msgId, hasData) {
  const canvas = document.getElementById(canvasId);
  const msg = document.getElementById(msgId);
  if (canvas) canvas.style.display = hasData ? 'block' : 'none';
  if (msg) { msg.style.display = hasData ? 'none' : 'block'; }
}

// =====================
// PER-CHART RENDER DISPATCH
// =====================
function renderChartById(id, period) {
  const bodyLogs = getData('ft_body').sort((a,b)=>new Date(a.date)-new Date(b.date));
  const nutrLogs = getData('ft_nutrition').sort((a,b)=>new Date(a.date)-new Date(b.date));
  const wkLogs = getData('ft_workouts').sort((a,b)=>new Date(a.date)-new Date(b.date));
  const goals = getGoals();

  const lineChart = (canvasId, msgId, entries, valueKey, color, bgColor, goalVal) => {
    const { labels, values } = aggregateByPeriod(entries, 'date', valueKey, period);
    toggleNoData(canvasId, msgId, labels.length > 0);
    if (!labels.length) return;
    const ds = [{ label: valueKey, data: values, borderColor: color, backgroundColor: bgColor }];
    if (goalVal && period === 'daily') ds.push({ label: 'Goal', data: values.map(() => goalVal), borderColor: COLORS.orange, backgroundColor: 'transparent', borderDash: [6,4] });
    makeLineChart(canvasId, labels, ds);
  };

  if (id === 'weightChart' || id === 'bodyWeightChart') {
    lineChart(id, id==='weightChart'?'no-weight':'no-body-weight', bodyLogs, 'weight', COLORS.accent, 'rgba(37,99,235,0.08)');
  } else if (id === 'calorieChart' || id === 'nutrCalChart') {
    lineChart(id, id==='calorieChart'?'no-calorie':'no-nutr-cal', nutrLogs, 'calories', COLORS.purple, 'rgba(139,92,246,0.08)', goals.calories);
  } else if (id === 'stepsChart') {
    lineChart(id, 'no-steps', bodyLogs, 'steps', COLORS.teal, 'rgba(14,165,233,0.08)', goals.steps);
  } else if (id === 'bfChart' || id === 'bodyFatChart') {
    lineChart(id, id==='bfChart'?'no-bf':'no-body-fat', bodyLogs, 'bodyFat', COLORS.red, 'rgba(239,68,68,0.08)');
  } else if (id === 'hrChart') {
    lineChart(id, 'no-hr', bodyLogs, 'hr', COLORS.red, 'rgba(239,68,68,0.08)');
  } else if (id === 'sleepChart') {
    lineChart(id, 'no-sleep', bodyLogs, 'sleep', COLORS.purple, 'rgba(139,92,246,0.08)');
  } else if (id === 'waterChart') {
    const { labels, values } = aggregateByPeriod(bodyLogs, 'date', 'water', period, period==='daily'?'avg':'sum');
    toggleNoData(id, 'no-water', labels.length > 0);
    if (labels.length) makeBarChart(id, labels, [{ label:'Water (oz)', data: values, backgroundColor:'rgba(14,165,233,0.75)' }]);
  } else if (id === 'proteinChart') {
    lineChart(id, 'no-protein', nutrLogs, 'protein', COLORS.accent, 'rgba(37,99,235,0.08)', goals.protein);
  } else if (id === 'carbsFatsChart') {
    const { labels: lC, values: vC } = aggregateByPeriod(nutrLogs, 'date', 'carbs', period);
    const { labels: lF, values: vF } = aggregateByPeriod(nutrLogs, 'date', 'fats', period);
    const labels = lC.length >= lF.length ? lC : lF;
    toggleNoData(id, 'no-carbs-fats', labels.length > 0);
    if (labels.length) makeBarChart(id, labels, [
      { label:'Carbs (g)', data: vC, backgroundColor:'rgba(16,185,129,0.75)' },
      { label:'Fats (g)', data: vF, backgroundColor:'rgba(245,158,11,0.75)' }
    ]);
  } else if (id === 'workoutChart' || id === 'wkFreqChart') {
    const { labels, values } = aggregateWorkoutFreq(period);
    const hasData = values.some(v=>v>0);
    toggleNoData(id, id==='workoutChart'?'no-workout':'no-wk-freq', hasData);
    if (hasData) makeBarChart(id, labels, [{ label:'Workouts', data: values, backgroundColor:'rgba(139,92,246,0.75)' }]);
  } else if (id === 'wkDurChart') {
    const { labels, values } = aggregateByPeriod(wkLogs, 'date', 'duration', period);
    toggleNoData(id, 'no-wk-dur', labels.length > 0);
    if (labels.length) makeBarChart(id, labels, [{ label:'Duration (min)', data: values, backgroundColor:'rgba(37,99,235,0.75)' }]);
  } else if (id === 'wkCalBurnChart') {
    const { labels, values } = aggregateByPeriod(wkLogs, 'date', 'caloriesBurned', period);
    toggleNoData(id, 'no-wk-cal-burn', labels.length > 0);
    if (labels.length) makeBarChart(id, labels, [{ label:'Cal Burned', data: values, backgroundColor:'rgba(239,68,68,0.75)' }]);
  }
}

// =====================
// NAVIGATION
// =====================
const sectionMeta = {
  overview: ['Overview', 'Your health at a glance'],
  log: ['Log Entry', 'Add new health & fitness data'],
  body: ['Body Stats', 'Track your physical metrics over time'],
  nutrition: ['Nutrition', 'Monitor your diet and macros'],
  workouts: ['Workouts', 'Analyze your training'],
  goals: ['Goals', 'Set targets to stay on track'],
  profile: ['Profile', 'Manage your account and preferences']
};

function switchSection(s) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelector(`.nav-item[data-section="${s}"]`)?.classList.add('active');
  document.querySelectorAll('.section').forEach(sec => sec.classList.remove('active'));
  document.getElementById('section-' + s)?.classList.add('active');
  document.getElementById('page-title').textContent = sectionMeta[s][0];
  document.getElementById('page-subtitle').textContent = sectionMeta[s][1];
  document.getElementById('btn-send-email').style.display = s === 'overview' && getProfile().emailOptIn ? 'flex' : 'none';
  renderSection(s);
}

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', e => { e.preventDefault(); switchSection(item.dataset.section); });
});

function renderSection(s) {
  if (s === 'overview') renderOverview();
  else if (s === 'log') renderRecentEntries();
  else if (s === 'body') renderBodyCharts();
  else if (s === 'nutrition') renderNutritionCharts();
  else if (s === 'workouts') renderWorkoutCharts();
  else if (s === 'goals') renderGoalsSection();
  else if (s === 'profile') renderProfileSection();
  setTimeout(initPeriodFilters, 50);
}

// =====================
// OVERVIEW
// =====================
function renderOverview() {
  const bodyLogs = getData('ft_body');
  const nutrLogs = getData('ft_nutrition');
  const wkLogs = getData('ft_workouts');
  const goals = getGoals();

  const wEntries = bodyLogs.filter(e => e.weight).sort((a,b) => new Date(a.date)-new Date(b.date));
  if (wEntries.length) {
    const latest = wEntries[wEntries.length - 1];
    document.getElementById('kpi-weight').textContent = latest.weight + ' lbs';
    if (wEntries.length > 1) {
      const diff = (latest.weight - wEntries[wEntries.length - 2].weight).toFixed(1);
      const el = document.getElementById('kpi-weight-delta');
      el.textContent = (diff > 0 ? '▲ +' : '▼ ') + diff + ' lbs from last';
      el.className = 'kpi-delta ' + (diff > 0 ? 'negative' : 'positive');
    }
    if (goals.height) {
      const bmi = (latest.weight / (goals.height * goals.height) * 703).toFixed(1);
      document.getElementById('kpi-bmi').textContent = bmi;
      const label = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal' : bmi < 30 ? 'Overweight' : 'Obese';
      const el = document.getElementById('kpi-bmi-label');
      el.textContent = label; el.className = 'kpi-delta ' + (label==='Normal'?'positive':'negative');
    } else {
      document.getElementById('kpi-bmi').textContent = '--';
      document.getElementById('kpi-bmi-label').textContent = 'Set height in Goals';
    }
  }

  const recent30Nutr = nutrLogs.filter(e => dayDiff(e.date) <= 30);
  if (recent30Nutr.length) {
    const calE = recent30Nutr.filter(e=>e.calories);
    if (calE.length) {
      const a = Math.round(calE.reduce((s,e)=>s+e.calories,0)/calE.length);
      document.getElementById('kpi-calories').textContent = a.toLocaleString();
      if (goals.calories) {
        const diff = a - goals.calories;
        const el = document.getElementById('kpi-calories-delta');
        el.textContent = (diff>0?'+':'')+diff+' vs goal'; el.className = 'kpi-delta '+(Math.abs(diff)<100?'positive':diff>200?'negative':'neutral');
      }
    }
  }

  const recentWks = wkLogs.filter(e=>dayDiff(e.date)<=30);
  document.getElementById('kpi-workouts').textContent = recentWks.length;
  if (goals.workoutsPerWeek) {
    const pct = Math.round(recentWks.length / (goals.workoutsPerWeek*4) * 100);
    const el = document.getElementById('kpi-workouts-delta');
    el.textContent = pct+'% of monthly goal'; el.className='kpi-delta '+(pct>=100?'positive':pct>=70?'neutral':'negative');
  }

  const stepsE = bodyLogs.filter(e=>e.steps).slice(-30);
  if (stepsE.length) {
    const a = Math.round(stepsE.reduce((s,e)=>s+(e.steps||0),0)/stepsE.length);
    document.getElementById('kpi-steps').textContent = a.toLocaleString();
    if (goals.steps) {
      const pct = Math.round(a/goals.steps*100);
      const el = document.getElementById('kpi-steps-delta');
      el.textContent=pct+'% of daily goal'; el.className='kpi-delta '+(pct>=100?'positive':pct>=70?'neutral':'negative');
    }
  }

  const hrE = bodyLogs.filter(e=>e.hr);
  if (hrE.length) {
    const latest = hrE[hrE.length-1];
    document.getElementById('kpi-hr').textContent = latest.hr+' bpm';
    if (hrE.length > 1) {
      const diff = latest.hr - hrE[hrE.length-2].hr;
      const el = document.getElementById('kpi-hr-delta');
      el.textContent=(diff>0?'+':'')+diff+' from last'; el.className='kpi-delta '+(diff<=0?'positive':'negative');
    }
  }

  renderGoalBars();

  const defaultCharts = [
    ['weightChart','no-weight'], ['calorieChart','no-calorie'],
    ['workoutChart','no-workout'], ['stepsChart','no-steps'], ['bfChart','no-bf']
  ];
  defaultCharts.forEach(([id]) => renderChartById(id, chartPeriods[id] || 'daily'));

  // Macro doughnut (no period)
  const nutrAll = nutrLogs.filter(e=>e.protein||e.carbs||e.fats);
  toggleNoData('macroChart','no-macro',nutrAll.length>0);
  if (nutrAll.length) {
    const avgP=avg(nutrAll,'protein'),avgC=avg(nutrAll,'carbs'),avgF=avg(nutrAll,'fats');
    makeDoughnutChart('macroChart',['Protein (g)','Carbs (g)','Fats (g)'],[avgP,avgC,avgF],[COLORS.accent,COLORS.green,COLORS.orange]);
  }
}

function renderGoalBars() {
  const goals = getGoals();
  const bodyLogs = getData('ft_body');
  const nutrLogs = getData('ft_nutrition');
  const wkLogs = getData('ft_workouts');
  const card = document.getElementById('goal-progress-card');
  const container = document.getElementById('goal-bars');
  const today = new Date().toISOString().split('T')[0];
  const todayBody = bodyLogs.filter(e=>e.date===today);
  const todayNutr = nutrLogs.filter(e=>e.date===today);
  const thisWeekWks = wkLogs.filter(e => {
    const d = new Date(e.date); const now = new Date();
    const monday = new Date(now); monday.setDate(now.getDate()-now.getDay()+1);
    return d >= monday;
  });
  const bars = [];
  const lastBody = todayBody[todayBody.length-1];
  const lastNutr = todayNutr[todayNutr.length-1];
  if (goals.steps && lastBody?.steps) bars.push({ label:'Steps Today', val:lastBody.steps, goal:goals.steps, unit:'', color:COLORS.teal });
  if (goals.calories && lastNutr?.calories) bars.push({ label:'Calories Today', val:lastNutr.calories, goal:goals.calories, unit:' kcal', color:COLORS.purple });
  if (goals.protein && lastNutr?.protein) bars.push({ label:'Protein Today', val:lastNutr.protein, goal:goals.protein, unit:'g', color:COLORS.accent });
  if (goals.water && lastBody?.water) bars.push({ label:'Water Today', val:lastBody.water, goal:goals.water, unit:' oz', color:COLORS.teal });
  if (goals.workoutsPerWeek) bars.push({ label:'Workouts This Week', val:thisWeekWks.length, goal:goals.workoutsPerWeek, unit:'', color:COLORS.green });

  if (!bars.length) { card.style.display='none'; return; }
  card.style.display = 'block';
  container.innerHTML = bars.map(b => {
    const pct = Math.min(100, Math.round(b.val/b.goal*100));
    return `<div class="goal-bar-item">
      <div class="goal-bar-label"><span>${b.label}</span><span>${b.val.toLocaleString()}${b.unit} / ${b.goal.toLocaleString()}${b.unit} (${pct}%)</span></div>
      <div class="goal-bar-track"><div class="goal-bar-fill" style="width:${pct}%;background:${b.color}"></div></div>
    </div>`;
  }).join('');
}

// =====================
// BODY CHARTS
// =====================
function renderBodyCharts() {
  const charts = ['bodyWeightChart','bodyFatChart','hrChart','sleepChart','waterChart'];
  charts.forEach(id => renderChartById(id, chartPeriods[id]||'daily'));
}

// =====================
// NUTRITION CHARTS
// =====================
function renderNutritionCharts() {
  const nutrLogs = getData('ft_nutrition').sort((a,b)=>new Date(a.date)-new Date(b.date));
  ['nutrCalChart','proteinChart','carbsFatsChart'].forEach(id => renderChartById(id, chartPeriods[id]||'daily'));

  const nutrAll = nutrLogs.filter(e=>e.protein||e.carbs||e.fats);
  toggleNoData('avgMacroChart','no-avg-macro',nutrAll.length>0);
  if (nutrAll.length) {
    const avgP=avg(nutrAll,'protein'),avgC=avg(nutrAll,'carbs'),avgF=avg(nutrAll,'fats');
    makeDoughnutChart('avgMacroChart',['Protein','Carbs','Fats'],[avgP,avgC,avgF],[COLORS.accent,COLORS.green,COLORS.orange]);
  }
}

// =====================
// WORKOUT CHARTS
// =====================
function renderWorkoutCharts() {
  ['wkFreqChart','wkDurChart','wkCalBurnChart'].forEach(id => renderChartById(id, chartPeriods[id]||'weekly'));

  const wkLogs = getData('ft_workouts');
  const typeCounts = {};
  wkLogs.forEach(e => { typeCounts[e.type] = (typeCounts[e.type]||0)+1; });
  const types = Object.keys(typeCounts);
  toggleNoData('wkTypeChart','no-wk-type',types.length>0);
  if (types.length) makeDoughnutChart('wkTypeChart',types,Object.values(typeCounts),[COLORS.accent,COLORS.teal,COLORS.purple,COLORS.green,COLORS.orange,COLORS.red,COLORS.gray]);

  renderWorkoutTable();
}

function renderWorkoutTable() {
  const logs = getData('ft_workouts').sort((a,b)=>new Date(b.date)-new Date(a.date));
  const container = document.getElementById('workout-table-container');
  if (!container) return;
  if (!logs.length) { container.innerHTML='<p class="empty-state">No workouts logged yet.</p>'; return; }
  container.innerHTML = `<table class="workout-table">
    <thead><tr><th>Date</th><th>Type</th><th>Duration</th><th>Cal Burned</th><th>Notes</th></tr></thead>
    <tbody>${logs.slice(0,20).map(e=>`<tr>
      <td>${fmtDate(e.date)}</td>
      <td><span class="badge ${e.type.toLowerCase()}">${e.type}</span></td>
      <td>${e.duration?e.duration+' min':'--'}</td>
      <td>${e.caloriesBurned?e.caloriesBurned.toLocaleString():'--'}</td>
      <td style="color:#94a3b8;font-size:0.82rem">${e.notes||''}</td>
    </tr>`).join('')}</tbody>
  </table>`;
}

// =====================
// GOALS SECTION
// =====================
function renderGoalsSection() {
  const goals = getGoals();
  const map = { 'goal-height':'height','goal-weight':'targetWeight','goal-calories':'calories','goal-protein':'protein','goal-steps':'steps','goal-workouts':'workoutsPerWeek','goal-bodyfat':'targetBodyFat','goal-water':'water','goal-sleep':'sleep','goal-hr':'targetHr' };
  Object.entries(map).forEach(([id,key]) => { const el=document.getElementById(id); if(el&&goals[key]) el.value=goals[key]; });
  const summary=document.getElementById('goals-summary');
  const display=document.getElementById('goals-display');
  if (Object.keys(goals).length) {
    summary.style.display='block';
    const items=[
      goals.height?{l:'Height',v:goals.height+' in'}:null,
      goals.targetWeight?{l:'Target Weight',v:goals.targetWeight+' lbs'}:null,
      goals.calories?{l:'Daily Calories',v:goals.calories.toLocaleString()+' kcal'}:null,
      goals.protein?{l:'Daily Protein',v:goals.protein+'g'}:null,
      goals.steps?{l:'Daily Steps',v:goals.steps.toLocaleString()}:null,
      goals.workoutsPerWeek?{l:'Workouts/Week',v:goals.workoutsPerWeek}:null,
      goals.targetBodyFat?{l:'Target Body Fat',v:goals.targetBodyFat+'%'}:null,
      goals.water?{l:'Daily Water',v:goals.water+' oz'}:null,
      goals.sleep?{l:'Sleep Goal',v:goals.sleep+' hrs'}:null,
      goals.targetHr?{l:'Target HR',v:goals.targetHr+' bpm'}:null,
    ].filter(Boolean);
    display.innerHTML=items.map(i=>`<div class="goal-item"><div class="goal-item-label">${i.l}</div><div class="goal-item-value">${i.v}</div></div>`).join('');
  } else { summary.style.display='none'; }
}

// =====================
// PROFILE SECTION
// =====================
function renderProfileSection() {
  const p = getProfile();
  const big = document.getElementById('profile-avatar-big');
  const nameEl = document.getElementById('profile-name-big');
  const bioEl = document.getElementById('profile-bio-big');
  const metaEl = document.getElementById('profile-meta');

  const name = [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Your Name';
  nameEl.textContent = name;
  bioEl.textContent = p.bio || '';

  big.innerHTML = '';
  if (p.profilePicture) {
    const img = document.createElement('img');
    img.src = p.profilePicture; big.appendChild(img);
  } else {
    big.textContent = (p.firstName||'?').charAt(0).toUpperCase();
  }

  const metaBadges = [
    p.height ? p.height+' in' : null,
    p.age ? 'Age '+p.age : null,
    p.sex ? p.sex.charAt(0).toUpperCase()+p.sex.slice(1) : null,
    p.activityLevel ? p.activityLevel.charAt(0).toUpperCase()+p.activityLevel.slice(1) : null
  ].filter(Boolean);
  metaEl.innerHTML = metaBadges.map(b=>`<span class="profile-meta-badge">${b}</span>`).join('');

  const fields = { 'profile-firstname':p.firstName,'profile-lastname':p.lastName,'profile-email':p.email,'profile-bio':p.bio,'profile-height':p.height,'profile-age':p.age,'profile-sex':p.sex,'profile-activity':p.activityLevel };
  Object.entries(fields).forEach(([id,val]) => { const el=document.getElementById(id); if(el&&val) el.value=val; });

  const photoPreview = document.getElementById('profile-photo-preview');
  const photoText = document.getElementById('profile-photo-text');
  if (p.profilePicture) { photoPreview.src=p.profilePicture; photoPreview.style.display='block'; photoText.textContent='Click to change photo'; }

  document.getElementById('pref-email-daily').checked = !!p.emailOptIn;
  const sendNowDiv = document.getElementById('ep-send-now');
  const sendEmailAddr = document.getElementById('ep-send-email-addr');
  if (p.emailOptIn && p.email) {
    sendNowDiv.style.display='flex'; sendEmailAddr.textContent=p.email;
  } else { sendNowDiv.style.display='none'; }
}

function saveProfile(e) {
  e.preventDefault();
  const p = getProfile();
  p.firstName = document.getElementById('profile-firstname').value.trim();
  p.lastName = document.getElementById('profile-lastname').value.trim();
  p.email = document.getElementById('profile-email').value.trim();
  p.bio = document.getElementById('profile-bio').value.trim();
  p.height = parseFloat(document.getElementById('profile-height').value)||null;
  p.age = parseInt(document.getElementById('profile-age').value)||null;
  p.sex = document.getElementById('profile-sex').value;
  p.activityLevel = document.getElementById('profile-activity').value;
  if (!p.firstName || !p.email) return showToast('Name and email are required', 'error');
  saveData('ft_profile', p);
  renderSidebarProfile();
  renderProfileSection();
  showToast('Profile saved!', 'success');
}

function handleProfilePhotoUpload(e) {
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const p = getProfile(); p.profilePicture = ev.target.result;
    saveData('ft_profile', p);
    const preview = document.getElementById('profile-photo-preview');
    preview.src = ev.target.result; preview.style.display = 'block';
    document.getElementById('profile-photo-text').textContent = 'Click to change photo';
    renderSidebarProfile();
  };
  reader.readAsDataURL(file);
}

function saveEmailPrefs() {
  const p = getProfile();
  p.emailOptIn = document.getElementById('pref-email-daily').checked;
  saveData('ft_profile', p);
  const sendNow = document.getElementById('ep-send-now');
  if (p.emailOptIn && p.email) { sendNow.style.display='flex'; document.getElementById('ep-send-email-addr').textContent=p.email; }
  else sendNow.style.display='none';
  document.getElementById('btn-send-email').style.display = p.emailOptIn ? 'flex' : 'none';
  showToast(p.emailOptIn ? 'Daily emails enabled!' : 'Daily emails disabled', 'success');
}

function renderSidebarProfile() {
  const p = getProfile();
  const area = document.getElementById('sidebar-profile-area');
  const avatar = document.getElementById('sp-avatar');
  const name = document.getElementById('sp-name');
  const email = document.getElementById('sp-email');
  if (!p.firstName) { area.style.display='none'; return; }
  area.style.display='flex';
  avatar.innerHTML = '';
  if (p.profilePicture) { const img=document.createElement('img'); img.src=p.profilePicture; avatar.appendChild(img); }
  else avatar.textContent = p.firstName.charAt(0).toUpperCase();
  name.textContent = p.firstName + (p.lastName?' '+p.lastName:'');
  email.textContent = p.email || '';
}

// =====================
// LOG FORMS
// =====================
function logBodyStats(e) {
  e.preventDefault();
  const date = document.getElementById('body-date').value;
  if (!date) return showToast('Please select a date','error');
  const entry = { id:Date.now(), date,
    weight: pf(document.getElementById('body-weight').value),
    bodyFat: pf(document.getElementById('body-fat').value),
    hr: pi(document.getElementById('body-hr').value),
    sleep: pf(document.getElementById('body-sleep').value),
    steps: pi(document.getElementById('body-steps').value),
    water: pf(document.getElementById('body-water').value)
  };
  if (!entry.weight&&!entry.bodyFat&&!entry.hr&&!entry.sleep&&!entry.steps&&!entry.water) return showToast('Please enter at least one value','error');
  const logs = getData('ft_body'); logs.push(entry); saveData('ft_body', logs);
  showToast('Body stats saved!','success'); renderRecentEntries();
}

function logNutrition(e) {
  e.preventDefault();
  const date = document.getElementById('nutrition-date').value;
  if (!date) return showToast('Please select a date','error');
  const entry = { id:Date.now(), date,
    calories: pi(document.getElementById('nutr-calories').value),
    protein: pi(document.getElementById('nutr-protein').value),
    carbs: pi(document.getElementById('nutr-carbs').value),
    fats: pi(document.getElementById('nutr-fats').value),
    notes: document.getElementById('nutr-notes').value||''
  };
  if (!entry.calories&&!entry.protein&&!entry.carbs&&!entry.fats) return showToast('Please enter at least one value','error');
  const logs = getData('ft_nutrition'); logs.push(entry); saveData('ft_nutrition', logs);
  showToast('Nutrition logged!','success'); renderRecentEntries();
}

function logWorkout(e) {
  e.preventDefault();
  const date = document.getElementById('workout-date').value;
  if (!date) return showToast('Please select a date','error');
  const entry = { id:Date.now(), date,
    type: document.getElementById('workout-type').value,
    duration: pi(document.getElementById('workout-duration').value),
    caloriesBurned: pi(document.getElementById('workout-calories').value),
    notes: document.getElementById('workout-notes').value||''
  };
  const logs = getData('ft_workouts'); logs.push(entry); saveData('ft_workouts', logs);
  showToast('Workout logged!','success'); renderRecentEntries();
}

function saveGoals(e) {
  e.preventDefault();
  const goals = {
    height: pf(document.getElementById('goal-height').value),
    targetWeight: pf(document.getElementById('goal-weight').value),
    calories: pi(document.getElementById('goal-calories').value),
    protein: pi(document.getElementById('goal-protein').value),
    steps: pi(document.getElementById('goal-steps').value),
    workoutsPerWeek: pi(document.getElementById('goal-workouts').value),
    targetBodyFat: pf(document.getElementById('goal-bodyfat').value),
    water: pf(document.getElementById('goal-water').value),
    sleep: pf(document.getElementById('goal-sleep').value),
    targetHr: pi(document.getElementById('goal-hr').value)
  };
  saveData('ft_goals', Object.fromEntries(Object.entries(goals).filter(([,v])=>v!==null)));
  showToast('Goals saved!','success'); renderGoalsSection();
}

// =====================
// RECENT ENTRIES
// =====================
function renderRecentEntries() {
  const body = getData('ft_body').map(e=>({...e,_type:'body'}));
  const nutr = getData('ft_nutrition').map(e=>({...e,_type:'nutrition'}));
  const wks = getData('ft_workouts').map(e=>({...e,_type:'workout'}));
  const all = [...body,...nutr,...wks].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,20);
  const container = document.getElementById('recent-entries');
  if (!all.length) { container.innerHTML='<p class="empty-state">No entries logged yet. Start adding data above!</p>'; return; }
  container.innerHTML = all.map(e => {
    let detail = '';
    if (e._type==='body') {
      detail = [e.weight&&e.weight+' lbs',e.bodyFat&&e.bodyFat+'% bf',e.steps&&e.steps.toLocaleString()+' steps',e.sleep&&e.sleep+'h sleep',e.hr&&e.hr+' bpm',e.water&&e.water+' oz water'].filter(Boolean).join(' &bull; ');
    } else if (e._type==='nutrition') {
      detail = [e.calories&&e.calories.toLocaleString()+' kcal',e.protein&&e.protein+'g protein',e.carbs&&e.carbs+'g carbs',e.fats&&e.fats+'g fat'].filter(Boolean).join(' &bull; ');
    } else {
      detail = [e.type,e.duration&&e.duration+' min',e.caloriesBurned&&e.caloriesBurned+' cal burned',e.notes].filter(Boolean).join(' &bull; ');
    }
    return `<div class="entry-item">
      <span class="entry-type ${e._type}">${e._type}</span>
      <span class="entry-details">${detail}</span>
      <span class="entry-date">${fmtDate(e.date)}</span>
      <button class="btn-delete" onclick="deleteEntry('${e._type}',${e.id})" title="Delete">&#10005;</button>
    </div>`;
  }).join('');
}

function deleteEntry(type, id) {
  const key = type==='body'?'ft_body':type==='nutrition'?'ft_nutrition':'ft_workouts';
  saveData(key, getData(key).filter(e=>e.id!==id));
  showToast('Entry deleted','success'); renderRecentEntries();
}

// =====================
// EMAIL SUMMARY
// =====================
async function sendEmailSummary() {
  const profile = getProfile();
  if (!profile.email) return showToast('Add your email in Profile first','error');

  const bodyLogs = getData('ft_body');
  const nutrLogs = getData('ft_nutrition');
  const wkLogs = getData('ft_workouts');
  const goals = getGoals();
  const today = new Date().toISOString().split('T')[0];
  const todayBody = bodyLogs.filter(e=>e.date===today).slice(-1)[0]||{};
  const todayNutr = nutrLogs.filter(e=>e.date===today).slice(-1)[0]||{};
  const todayWk = wkLogs.filter(e=>e.date===today);
  const wEntries = bodyLogs.filter(e=>e.weight).sort((a,b)=>new Date(a.date)-new Date(b.date));
  const latestWeight = wEntries.length ? wEntries[wEntries.length-1].weight : null;

  const kpiRow = (label, val, unit='') => val!=null ? `
    <td style="padding:8px">
      <div style="background:white;border-radius:12px;padding:14px 12px;text-align:center;border:1px solid #e2e8f0;min-width:100px">
        <div style="font-size:0.65rem;color:#94a3b8;text-transform:uppercase;font-weight:600;letter-spacing:0.5px">${label}</div>
        <div style="font-size:1.3rem;font-weight:800;color:#0f1e45;margin-top:4px">${val}${unit}</div>
      </div>
    </td>` : '';

  const fname = profile.firstName || 'there';
  const dateStr = new Date().toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'});

  const htmlContent = `<!DOCTYPE html><html><head><meta charset="UTF-8"/></head><body style="margin:0;padding:20px;background:#f8fafc;font-family:Arial,sans-serif">
  <div style="max-width:580px;margin:0 auto">
    <div style="background:linear-gradient(135deg,#0f1e45 0%,#1a2d5a 100%);padding:36px 32px;border-radius:18px 18px 0 0;text-align:center">
      <div style="font-size:2rem;margin-bottom:8px">⚡</div>
      <h1 style="color:white;margin:0;font-size:1.6rem;font-weight:800">FitTrack</h1>
      <p style="color:rgba(255,255,255,0.6);margin:6px 0 0;font-size:0.9rem">Daily Health Summary · ${dateStr}</p>
    </div>
    <div style="background:#f8fafc;padding:28px 32px">
      <p style="font-size:1.05rem;font-weight:600;color:#0f1e45;margin:0 0 4px">Hello, ${fname}! 👋</p>
      <p style="color:#475569;font-size:0.88rem;margin:0 0 24px">Here's your personal health snapshot for today.</p>
      <table style="width:100%;border-collapse:collapse"><tr>
        ${kpiRow('Weight',latestWeight,'lbs')}
        ${kpiRow('Calories',todayNutr.calories?.toLocaleString(),'')}
        ${kpiRow('Steps',todayBody.steps?.toLocaleString(),'')}
        ${kpiRow('Workouts',todayWk.length,'')}
      </tr></table>
      ${todayBody.sleep||todayBody.water||todayBody.hr?`<table style="width:100%;border-collapse:collapse;margin-top:8px"><tr>
        ${kpiRow('Sleep',todayBody.sleep,'h')}
        ${kpiRow('Water',todayBody.water,' oz')}
        ${kpiRow('Resting HR',todayBody.hr,' bpm')}
      </tr></table>`:''}
      ${Object.keys(goals).length?`
      <div style="margin-top:24px">
        <h3 style="font-size:0.85rem;color:#94a3b8;text-transform:uppercase;letter-spacing:0.5px;margin:0 0 12px;font-weight:600">Goal Progress</h3>
        ${goals.calories&&todayNutr.calories?`<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;font-size:0.8rem;color:#475569;margin-bottom:4px"><span>Calories</span><span>${todayNutr.calories}/${goals.calories} kcal</span></div><div style="background:#e2e8f0;border-radius:4px;height:6px"><div style="background:#8b5cf6;height:6px;border-radius:4px;width:${Math.min(100,Math.round(todayNutr.calories/goals.calories*100))}%"></div></div></div>`:''}
        ${goals.steps&&todayBody.steps?`<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;font-size:0.8rem;color:#475569;margin-bottom:4px"><span>Steps</span><span>${todayBody.steps.toLocaleString()}/${goals.steps.toLocaleString()}</span></div><div style="background:#e2e8f0;border-radius:4px;height:6px"><div style="background:#0ea5e9;height:6px;border-radius:4px;width:${Math.min(100,Math.round(todayBody.steps/goals.steps*100))}%"></div></div></div>`:''}
      </div>`:''}
      <div style="background:linear-gradient(135deg,#eff6ff,#f0f9ff);border-radius:12px;padding:16px;margin-top:24px;text-align:center">
        <p style="margin:0;color:#1d4ed8;font-size:0.9rem;font-style:italic">"Every step forward is progress. Keep going, ${fname}!"</p>
      </div>
    </div>
    <div style="background:#0f1e45;padding:16px 32px;border-radius:0 0 18px 18px;text-align:center">
      <p style="color:rgba(255,255,255,0.4);font-size:0.72rem;margin:0">You opted in to daily summaries in FitTrack. Manage your preferences in the app under Profile → Email Preferences.</p>
    </div>
  </div></body></html>`;

  const btn = document.getElementById('btn-send-email');
  const origText = btn.textContent;
  btn.textContent = 'Sending...'; btn.disabled = true;

  try {
    const res = await fetch('/api/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: profile.email, subject: `Your FitTrack Summary – ${new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'})}`, htmlContent })
    });
    const data = await res.json();
    if (data.success) showToast('Summary sent to '+profile.email+'!','success');
    else showToast('Email error: '+data.error,'error');
  } catch { showToast('Failed to send email. Check your settings.','error'); }
  finally { btn.textContent = origText; btn.disabled = false; }
}

// =====================
// ONBOARDING
// =====================
let currentOnbStep = 0;
const TOTAL_ONB_STEPS = 6;

function initOnboarding() {
  const profile = getProfile();
  if (profile.onboardingComplete) { hideOnboarding(); return; }
  document.getElementById('onboarding-overlay').style.display = 'flex';
  showOnbStep(0, null);
}

function hideOnboarding() {
  const overlay = document.getElementById('onboarding-overlay');
  if (!overlay) return;
  overlay.style.pointerEvents = 'none';
  overlay.style.transition = 'opacity 0.4s ease';
  requestAnimationFrame(() => {
    overlay.style.opacity = '0';
    setTimeout(() => { overlay.style.display = 'none'; }, 420);
  });
}

function showOnbStep(newStep, direction) {
  const allSteps = document.querySelectorAll('.onb-step');

  allSteps.forEach((s, i) => {
    s.classList.remove('active','slide-out-left','slide-out-right');
    if (i !== newStep) {
      s.style.transform = direction === 'forward'
        ? (i < newStep ? 'translateX(-100%)' : 'translateX(100%)')
        : (i > newStep ? 'translateX(100%)' : 'translateX(-100%)');
      s.style.opacity = '0';
      s.style.position = 'absolute';
      s.style.pointerEvents = 'none';
    }
  });

  const activeStep = allSteps[newStep];
  activeStep.style.position = 'relative';
  activeStep.style.pointerEvents = 'all';
  if (direction) {
    activeStep.style.transform = direction === 'forward' ? 'translateX(100%)' : 'translateX(-100%)';
    activeStep.style.opacity = '0';
    requestAnimationFrame(() => {
      activeStep.style.transition = 'transform 0.4s cubic-bezier(0.4,0,0.2,1), opacity 0.3s';
      activeStep.style.transform = 'translateX(0)';
      activeStep.style.opacity = '1';
    });
  } else {
    activeStep.style.transform = 'translateX(0)';
    activeStep.style.opacity = '1';
  }

  currentOnbStep = newStep;
  updateOnbDots();
  updateOnbNav();
  if (newStep === TOTAL_ONB_STEPS - 1) showDoneStep();
}

function updateOnbDots() {
  document.querySelectorAll('.onb-dot').forEach((dot, i) => {
    dot.classList.toggle('active', i === currentOnbStep);
    dot.classList.toggle('done', i < currentOnbStep);
  });
}

function updateOnbNav() {
  const back = document.getElementById('onb-btn-back');
  const skip = document.getElementById('onb-btn-skip');
  const next = document.getElementById('onb-btn-next');
  back.style.visibility = currentOnbStep === 0 ? 'hidden' : 'visible';
  skip.style.visibility = (currentOnbStep === 3 || currentOnbStep === 4) ? 'visible' : 'hidden';
  const labels = ['Get Started →','Continue →','Continue →','Continue →','Continue →','Let\'s go! 🚀'];
  next.textContent = labels[currentOnbStep];
  if (currentOnbStep === TOTAL_ONB_STEPS - 1) next.style.width = '100%';
  else next.style.width = 'auto';
}

function nextOnbStep() {
  if (currentOnbStep === TOTAL_ONB_STEPS - 1) {
    try { saveOnboardingData(); } catch(err) { console.error('FitTrack onboarding save error:', err); }
    hideOnboarding();
    return;
  }
  if (currentOnbStep === 1) {
    const fn = document.getElementById('onb-firstname').value.trim();
    const ln = document.getElementById('onb-lastname').value.trim();
    if (!fn || !ln) { showToast('Please enter your first and last name','error'); return; }
  }
  if (currentOnbStep === 2) {
    const em = document.getElementById('onb-email').value.trim();
    if (!em || !em.includes('@')) { showToast('Please enter a valid email address','error'); return; }
  }
  showOnbStep(currentOnbStep + 1, 'forward');
}

function prevOnbStep() {
  if (currentOnbStep > 0) showOnbStep(currentOnbStep - 1, 'backward');
}

function skipOnbStep() {
  showOnbStep(currentOnbStep + 1, 'forward');
}

function updateNamePreview() {
  const fn = document.getElementById('onb-firstname').value.trim();
  const preview = document.getElementById('onb-name-preview');
  preview.style.opacity = fn ? '1' : '0';
  if (fn) preview.textContent = `Hello, ${fn}! 👋`;
}

function handleAvatarUpload(e) {
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const img = document.getElementById('avatar-img-preview');
    img.src = ev.target.result; img.style.display = 'block';
    document.getElementById('avatar-placeholder-content').style.display = 'none';
  };
  reader.readAsDataURL(file);
}

function saveOnboardingData() {
  const profile = {
    firstName: document.getElementById('onb-firstname').value.trim(),
    lastName: document.getElementById('onb-lastname').value.trim(),
    email: document.getElementById('onb-email').value.trim(),
    emailOptIn: document.getElementById('onb-email-optin').checked,
    bio: document.getElementById('onb-bio').value.trim(),
    height: pf(document.getElementById('onb-height').value),
    age: pi(document.getElementById('onb-age').value),
    sex: document.getElementById('onb-sex').value,
    activityLevel: document.getElementById('onb-activity').value,
    onboardingComplete: true
  };
  const avatarImg = document.getElementById('avatar-img-preview');
  if (avatarImg.style.display !== 'none') profile.profilePicture = avatarImg.src;

  // Save height to goals too
  if (profile.height) {
    const goals = getGoals(); goals.height = profile.height; saveData('ft_goals', goals);
  }
  saveData('ft_profile', profile);
  renderSidebarProfile();
  document.getElementById('btn-send-email').style.display = profile.emailOptIn ? 'flex' : 'none';
}

function showDoneStep() {
  const profile = { firstName: document.getElementById('onb-firstname').value.trim(), email: document.getElementById('onb-email').value.trim() };
  document.getElementById('done-title').textContent = `You're all set, ${profile.firstName || 'there'}! 🎉`;
  const checklist = document.getElementById('done-checklist');
  const items = [
    { icon:'✅', text: 'Profile created for '+profile.firstName },
    { icon:'📧', text: 'Email: '+profile.email },
    { icon: document.getElementById('onb-email-optin').checked?'🔔':'🔕', text: document.getElementById('onb-email-optin').checked?'Daily email summaries enabled':'Daily summaries off (enable in Profile)' },
    { icon:'📊', text: 'Dashboard ready to track your health' },
    { icon:'🎯', text: 'Head to Goals to set your targets' },
  ];
  checklist.innerHTML = items.map((item, i) => `<div class="done-check-item" style="animation-delay:${i*0.08}s"><span class="done-check-icon">${item.icon}</span><span>${item.text}</span></div>`).join('');
  launchConfetti();
}

// =====================
// CONFETTI
// =====================
function launchConfetti() {
  const canvas = document.getElementById('confetti-canvas');
  if (!canvas) return;
  const card = canvas.closest('.onboarding-card');
  canvas.width = card.offsetWidth; canvas.height = card.offsetHeight;
  const ctx = canvas.getContext('2d');
  const pieces = Array.from({length: 80}, () => ({
    x: Math.random() * canvas.width, y: -10,
    vx: (Math.random()-0.5)*4, vy: Math.random()*4+2,
    size: Math.random()*8+4, color: ['#2563eb','#10b981','#f59e0b','#8b5cf6','#ef4444','#0ea5e9'][Math.floor(Math.random()*6)],
    angle: Math.random()*360, spin: (Math.random()-0.5)*10
  }));
  let frame = 0;
  function draw() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    pieces.forEach(p => {
      ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.angle*Math.PI/180);
      ctx.fillStyle = p.color; ctx.fillRect(-p.size/2,-p.size/4,p.size,p.size/2);
      ctx.restore();
      p.x+=p.vx; p.y+=p.vy; p.angle+=p.spin; p.vy+=0.05;
    });
    frame++;
    if (frame < 150) requestAnimationFrame(draw);
    else ctx.clearRect(0,0,canvas.width,canvas.height);
  }
  draw();
}

// =====================
// UTILITIES
// =====================
function fmtDate(d) {
  if (!d) return '';
  const [y,m,day] = d.split('-');
  return new Date(y,m-1,day).toLocaleDateString('en-US',{month:'short',day:'numeric'});
}
function avg(arr, key) {
  const vals = arr.filter(e=>e[key]).map(e=>e[key]);
  return vals.length ? Math.round(vals.reduce((s,v)=>s+v,0)/vals.length*10)/10 : 0;
}
function dayDiff(dateStr) {
  return Math.floor((Date.now() - new Date(dateStr)) / 86400000);
}
function pf(v) { const n=parseFloat(v); return isNaN(n)?null:n; }
function pi(v) { const n=parseInt(v); return isNaN(n)?null:n; }

function showToast(msg, type='success') {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'toast '+type+' show';
  setTimeout(() => t.className='toast', 3000);
}

function clearAllData() {
  if (!confirm('Clear ALL your health data? This cannot be undone.')) return;
  ['ft_body','ft_nutrition','ft_workouts','ft_goals','ft_profile'].forEach(k=>localStorage.removeItem(k));
  location.reload();
}

// =====================
// INIT
// =====================
function setToday() {
  const today = new Date().toISOString().split('T')[0];
  ['body-date','nutrition-date','workout-date'].forEach(id => { const el=document.getElementById(id); if(el) el.value=today; });
  document.getElementById('current-date').textContent = new Date().toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
}

setToday();
renderSidebarProfile();
renderOverview();
setTimeout(initPeriodFilters, 100);
initOnboarding();
