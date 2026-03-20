// =====================
// DATA MANAGEMENT
// =====================
function getData(key, fallback = []) {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; }
}
function saveData(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
function getGoals() { return getData('ft_goals', {}); }
function saveGoals2(g) { saveData('ft_goals', g); }

// =====================
// NAVIGATION
// =====================
const sections = { overview: 'Overview', log: 'Log Entry', body: 'Body Stats', nutrition: 'Nutrition', workouts: 'Workouts', goals: 'Goals' };
const subtitles = { overview: 'Your health at a glance', log: 'Add new health & fitness data', body: 'Track your physical metrics over time', nutrition: 'Monitor your diet and macros', workouts: 'Analyze your training', goals: 'Set targets to stay on track' };

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    const s = item.dataset.section;
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    item.classList.add('active');
    document.querySelectorAll('.section').forEach(sec => sec.classList.remove('active'));
    document.getElementById('section-' + s).classList.add('active');
    document.getElementById('page-title').textContent = sections[s];
    document.getElementById('page-subtitle').textContent = subtitles[s];
    renderSection(s);
  });
});

function renderSection(s) {
  if (s === 'overview') renderOverview();
  else if (s === 'log') renderRecentEntries();
  else if (s === 'body') renderBodyCharts();
  else if (s === 'nutrition') renderNutritionCharts();
  else if (s === 'workouts') renderWorkoutCharts();
  else if (s === 'goals') renderGoalsSection();
}

// =====================
// DATE / INIT
// =====================
function setToday() {
  const today = new Date().toISOString().split('T')[0];
  ['body-date','nutrition-date','workout-date'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = today;
  });
  const d = new Date();
  document.getElementById('current-date').textContent = d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

// =====================
// CHART REGISTRY
// =====================
const chartInstances = {};
function destroyChart(id) { if (chartInstances[id]) { chartInstances[id].destroy(); delete chartInstances[id]; } }

const COLORS = {
  navy: '#0f1e45', accent: '#2563eb', teal: '#0ea5e9',
  purple: '#8b5cf6', green: '#10b981', orange: '#f59e0b',
  red: '#ef4444', gray: '#94a3b8'
};

function makeLineChart(id, labels, datasets, yLabel = '') {
  destroyChart(id);
  const ctx = document.getElementById(id);
  if (!ctx) return;
  chartInstances[id] = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets: datasets.map(d => ({
      ...d,
      tension: 0.4, fill: true, pointRadius: 4, pointHoverRadius: 6, borderWidth: 2.5
    })) },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: datasets.length > 1, labels: { font: { family: 'Inter', size: 11 }, color: '#475569', usePointStyle: true, pointStyleWidth: 8 } }, tooltip: { backgroundColor: '#0f1e45', titleColor: '#fff', bodyColor: '#cbd5e1', padding: 12, cornerRadius: 10 } },
      scales: {
        x: { grid: { display: false }, ticks: { font: { family: 'Inter', size: 10 }, color: '#94a3b8', maxRotation: 45 } },
        y: { grid: { color: '#f1f5f9' }, ticks: { font: { family: 'Inter', size: 10 }, color: '#94a3b8' }, title: yLabel ? { display: true, text: yLabel, font: { family: 'Inter', size: 10 }, color: '#94a3b8' } : undefined }
      }
    }
  });
}

function makeBarChart(id, labels, datasets, yLabel = '') {
  destroyChart(id);
  const ctx = document.getElementById(id);
  if (!ctx) return;
  chartInstances[id] = new Chart(ctx, {
    type: 'bar',
    data: { labels, datasets: datasets.map(d => ({ ...d, borderRadius: 6, borderSkipped: false })) },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: datasets.length > 1, labels: { font: { family: 'Inter', size: 11 }, color: '#475569', usePointStyle: true, pointStyleWidth: 8 } }, tooltip: { backgroundColor: '#0f1e45', titleColor: '#fff', bodyColor: '#cbd5e1', padding: 12, cornerRadius: 10 } },
      scales: {
        x: { grid: { display: false }, ticks: { font: { family: 'Inter', size: 10 }, color: '#94a3b8', maxRotation: 45 } },
        y: { grid: { color: '#f1f5f9' }, ticks: { font: { family: 'Inter', size: 10 }, color: '#94a3b8' }, title: yLabel ? { display: true, text: yLabel, font: { family: 'Inter', size: 10 }, color: '#94a3b8' } : undefined }
      }
    }
  });
}

function makeDoughnutChart(id, labels, data, colors) {
  destroyChart(id);
  const ctx = document.getElementById(id);
  if (!ctx) return;
  chartInstances[id] = new Chart(ctx, {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 0, hoverOffset: 8 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { font: { family: 'Inter', size: 11 }, color: '#475569', usePointStyle: true, padding: 14 } },
        tooltip: { backgroundColor: '#0f1e45', titleColor: '#fff', bodyColor: '#cbd5e1', padding: 12, cornerRadius: 10 }
      }
    }
  });
}

function toggleNoData(canvasId, msgId, hasData) {
  const canvas = document.getElementById(canvasId);
  const msg = document.getElementById(msgId);
  if (canvas) canvas.style.display = hasData ? 'block' : 'none';
  if (msg) msg.classList.toggle('show', !hasData);
}

// =====================
// OVERVIEW
// =====================
function renderOverview() {
  const bodyLogs = getData('ft_body');
  const nutrLogs = getData('ft_nutrition');
  const wkLogs = getData('ft_workouts');
  const goals = getGoals();

  // --- Weight KPI ---
  const wEntries = bodyLogs.filter(e => e.weight).sort((a,b) => new Date(a.date)-new Date(b.date));
  if (wEntries.length) {
    const latest = wEntries[wEntries.length - 1];
    document.getElementById('kpi-weight').textContent = latest.weight + ' lbs';
    if (wEntries.length > 1) {
      const prev = wEntries[wEntries.length - 2];
      const diff = (latest.weight - prev.weight).toFixed(1);
      const el = document.getElementById('kpi-weight-delta');
      el.textContent = (diff > 0 ? '▲ +' : '▼ ') + diff + ' lbs from last';
      el.className = 'kpi-delta ' + (diff > 0 ? 'negative' : 'positive');
    }
    // BMI
    if (goals.height) {
      const bmi = (latest.weight / (goals.height * goals.height) * 703).toFixed(1);
      document.getElementById('kpi-bmi').textContent = bmi;
      const label = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal' : bmi < 30 ? 'Overweight' : 'Obese';
      const labelEl = document.getElementById('kpi-bmi-label');
      labelEl.textContent = label;
      labelEl.className = 'kpi-delta ' + (label === 'Normal' ? 'positive' : 'negative');
    } else {
      document.getElementById('kpi-bmi').textContent = '--';
      document.getElementById('kpi-bmi-label').textContent = 'Set height in Goals';
    }
  }

  // --- Calories KPI ---
  const recent30 = nutrLogs.filter(e => {
    const d = new Date(e.date); const now = new Date();
    return (now - d) / (1000*60*60*24) <= 30;
  });
  if (recent30.length) {
    const calEntries = recent30.filter(e => e.calories);
    if (calEntries.length) {
      const avg = Math.round(calEntries.reduce((s,e) => s+e.calories, 0) / calEntries.length);
      document.getElementById('kpi-calories').textContent = avg.toLocaleString();
      if (goals.calories) {
        const diff = avg - goals.calories;
        const el = document.getElementById('kpi-calories-delta');
        el.textContent = (diff > 0 ? '+' : '') + diff + ' vs goal';
        el.className = 'kpi-delta ' + (Math.abs(diff) < 100 ? 'positive' : diff > 200 ? 'negative' : 'neutral');
      }
    }
  }

  // --- Workouts KPI ---
  const recentWks = wkLogs.filter(e => {
    const d = new Date(e.date); const now = new Date();
    return (now - d) / (1000*60*60*24) <= 30;
  });
  document.getElementById('kpi-workouts').textContent = recentWks.length;
  if (goals.workoutsPerWeek) {
    const expected = goals.workoutsPerWeek * 4;
    const pct = Math.round((recentWks.length / expected) * 100);
    const el = document.getElementById('kpi-workouts-delta');
    el.textContent = pct + '% of monthly goal';
    el.className = 'kpi-delta ' + (pct >= 100 ? 'positive' : pct >= 70 ? 'neutral' : 'negative');
  }

  // --- Steps KPI ---
  const stepsEntries = bodyLogs.filter(e => e.steps);
  if (stepsEntries.length) {
    const avg = Math.round(stepsEntries.slice(-30).reduce((s,e) => s+(e.steps||0), 0) / stepsEntries.slice(-30).length);
    document.getElementById('kpi-steps').textContent = avg.toLocaleString();
    if (goals.steps) {
      const pct = Math.round((avg / goals.steps) * 100);
      const el = document.getElementById('kpi-steps-delta');
      el.textContent = pct + '% of daily goal';
      el.className = 'kpi-delta ' + (pct >= 100 ? 'positive' : pct >= 70 ? 'neutral' : 'negative');
    }
  }

  // --- HR KPI ---
  const hrEntries = bodyLogs.filter(e => e.hr);
  if (hrEntries.length) {
    const latest = hrEntries[hrEntries.length - 1];
    document.getElementById('kpi-hr').textContent = latest.hr + ' bpm';
    if (hrEntries.length > 1) {
      const prev = hrEntries[hrEntries.length - 2];
      const diff = latest.hr - prev.hr;
      const el = document.getElementById('kpi-hr-delta');
      el.textContent = (diff > 0 ? '+' : '') + diff + ' bpm from last';
      el.className = 'kpi-delta ' + (diff <= 0 ? 'positive' : 'negative');
    }
  }

  // --- Goal Progress Bars ---
  renderGoalBars();

  // --- Weight Chart ---
  const wDates = wEntries.slice(-30).map(e => fmtDate(e.date));
  const wValues = wEntries.slice(-30).map(e => e.weight);
  toggleNoData('weightChart', 'no-weight', wDates.length > 0);
  if (wDates.length) {
    makeLineChart('weightChart', wDates, [{
      label: 'Weight (lbs)', data: wValues,
      borderColor: COLORS.accent, backgroundColor: 'rgba(37,99,235,0.08)'
    }]);
  }

  // --- Calorie Chart ---
  const calSorted = nutrLogs.filter(e => e.calories).sort((a,b)=>new Date(a.date)-new Date(b.date)).slice(-30);
  toggleNoData('calorieChart', 'no-calorie', calSorted.length > 0);
  if (calSorted.length) {
    const ds = [{ label: 'Calories', data: calSorted.map(e=>e.calories), borderColor: COLORS.purple, backgroundColor: 'rgba(139,92,246,0.08)' }];
    if (goals.calories) ds.push({ label: 'Goal', data: calSorted.map(()=>goals.calories), borderColor: COLORS.orange, backgroundColor: 'transparent', borderDash: [6,4] });
    makeLineChart('calorieChart', calSorted.map(e=>fmtDate(e.date)), ds);
  }

  // --- Workout Frequency Chart (last 12 weeks) ---
  renderWorkoutFreqChart('workoutChart', 'no-workout');

  // --- Macro Doughnut ---
  const nutrAll = nutrLogs.filter(e => e.protein || e.carbs || e.fats);
  toggleNoData('macroChart', 'no-macro', nutrAll.length > 0);
  if (nutrAll.length) {
    const avgP = avg(nutrAll, 'protein'), avgC = avg(nutrAll, 'carbs'), avgF = avg(nutrAll, 'fats');
    makeDoughnutChart('macroChart', ['Protein (g)', 'Carbs (g)', 'Fats (g)'], [avgP, avgC, avgF], [COLORS.accent, COLORS.green, COLORS.orange]);
  }

  // --- Steps Chart ---
  const stepsSorted = bodyLogs.filter(e => e.steps).sort((a,b)=>new Date(a.date)-new Date(b.date)).slice(-30);
  toggleNoData('stepsChart', 'no-steps', stepsSorted.length > 0);
  if (stepsSorted.length) {
    const ds = [{ label: 'Steps', data: stepsSorted.map(e=>e.steps), borderColor: COLORS.teal, backgroundColor: 'rgba(14,165,233,0.08)' }];
    if (goals.steps) ds.push({ label: 'Goal', data: stepsSorted.map(()=>goals.steps), borderColor: COLORS.orange, backgroundColor: 'transparent', borderDash: [6,4] });
    makeLineChart('stepsChart', stepsSorted.map(e=>fmtDate(e.date)), ds);
  }

  // --- Body Fat Chart ---
  const bfSorted = bodyLogs.filter(e => e.bodyFat).sort((a,b)=>new Date(a.date)-new Date(b.date)).slice(-30);
  toggleNoData('bfChart', 'no-bf', bfSorted.length > 0);
  if (bfSorted.length) {
    makeLineChart('bfChart', bfSorted.map(e=>fmtDate(e.date)), [{
      label: 'Body Fat %', data: bfSorted.map(e=>e.bodyFat),
      borderColor: COLORS.red, backgroundColor: 'rgba(239,68,68,0.08)'
    }]);
  }
}

// =====================
// GOAL PROGRESS BARS
// =====================
function renderGoalBars() {
  const goals = getGoals();
  const bodyLogs = getData('ft_body');
  const nutrLogs = getData('ft_nutrition');
  const wkLogs = getData('ft_workouts');
  const card = document.getElementById('goal-progress-card');
  const container = document.getElementById('goal-bars');
  const bars = [];

  const today = new Date().toISOString().split('T')[0];
  const todayBody = bodyLogs.filter(e => e.date === today);
  const todayNutr = nutrLogs.filter(e => e.date === today);
  const thisWeekWks = wkLogs.filter(e => {
    const d = new Date(e.date); const now = new Date();
    const dow = now.getDay(); const monday = new Date(now);
    monday.setDate(now.getDate() - dow + 1);
    return d >= monday;
  });

  if (goals.steps && todayBody.length && todayBody[todayBody.length-1].steps) {
    const val = todayBody[todayBody.length-1].steps;
    bars.push({ label: 'Steps Today', val, goal: goals.steps, unit: '', color: COLORS.teal });
  }
  if (goals.calories && todayNutr.length && todayNutr[todayNutr.length-1].calories) {
    const val = todayNutr[todayNutr.length-1].calories;
    bars.push({ label: 'Calories Today', val, goal: goals.calories, unit: ' kcal', color: COLORS.purple });
  }
  if (goals.protein && todayNutr.length && todayNutr[todayNutr.length-1].protein) {
    const val = todayNutr[todayNutr.length-1].protein;
    bars.push({ label: 'Protein Today', val, goal: goals.protein, unit: 'g', color: COLORS.accent });
  }
  if (goals.water && todayBody.length && todayBody[todayBody.length-1].water) {
    const val = todayBody[todayBody.length-1].water;
    bars.push({ label: 'Water Today', val, goal: goals.water, unit: ' oz', color: COLORS.teal });
  }
  if (goals.workoutsPerWeek) {
    bars.push({ label: 'Workouts This Week', val: thisWeekWks.length, goal: goals.workoutsPerWeek, unit: '', color: COLORS.green });
  }

  if (bars.length === 0) { card.style.display = 'none'; return; }
  card.style.display = 'block';
  container.innerHTML = bars.map(b => {
    const pct = Math.min(100, Math.round((b.val / b.goal) * 100));
    const valStr = typeof b.val === 'number' ? b.val.toLocaleString() + b.unit : '--';
    return `<div class="goal-bar-item">
      <div class="goal-bar-label"><span>${b.label}</span><span>${valStr} / ${b.goal.toLocaleString()}${b.unit} (${pct}%)</span></div>
      <div class="goal-bar-track"><div class="goal-bar-fill" style="width:${pct}%;background:${b.color}"></div></div>
    </div>`;
  }).join('');
}

// =====================
// BODY CHARTS
// =====================
function renderBodyCharts() {
  const bodyLogs = getData('ft_body').sort((a,b)=>new Date(a.date)-new Date(b.date));
  const withWeight = bodyLogs.filter(e=>e.weight);
  const withFat = bodyLogs.filter(e=>e.bodyFat);
  const withHr = bodyLogs.filter(e=>e.hr);
  const withSleep = bodyLogs.filter(e=>e.sleep);
  const withWater = bodyLogs.filter(e=>e.water);

  toggleNoData('bodyWeightChart','no-body-weight',withWeight.length>0);
  if (withWeight.length) makeLineChart('bodyWeightChart', withWeight.map(e=>fmtDate(e.date)), [{ label:'Weight (lbs)', data: withWeight.map(e=>e.weight), borderColor: COLORS.accent, backgroundColor:'rgba(37,99,235,0.08)'}]);

  toggleNoData('bodyFatChart','no-body-fat',withFat.length>0);
  if (withFat.length) makeLineChart('bodyFatChart', withFat.map(e=>fmtDate(e.date)), [{ label:'Body Fat %', data: withFat.map(e=>e.bodyFat), borderColor: COLORS.red, backgroundColor:'rgba(239,68,68,0.08)'}]);

  toggleNoData('hrChart','no-hr',withHr.length>0);
  if (withHr.length) makeLineChart('hrChart', withHr.map(e=>fmtDate(e.date)), [{ label:'Resting HR (bpm)', data: withHr.map(e=>e.hr), borderColor: COLORS.red, backgroundColor:'rgba(239,68,68,0.08)'}]);

  toggleNoData('sleepChart','no-sleep',withSleep.length>0);
  if (withSleep.length) makeLineChart('sleepChart', withSleep.map(e=>fmtDate(e.date)), [{ label:'Sleep (hrs)', data: withSleep.map(e=>e.sleep), borderColor: COLORS.purple, backgroundColor:'rgba(139,92,246,0.08)'}]);

  toggleNoData('waterChart','no-water',withWater.length>0);
  if (withWater.length) makeBarChart('waterChart', withWater.map(e=>fmtDate(e.date)), [{ label:'Water (oz)', data: withWater.map(e=>e.water), backgroundColor:'rgba(14,165,233,0.75)'}]);
}

// =====================
// NUTRITION CHARTS
// =====================
function renderNutritionCharts() {
  const logs = getData('ft_nutrition').sort((a,b)=>new Date(a.date)-new Date(b.date));
  const goals = getGoals();

  const withCal = logs.filter(e=>e.calories);
  toggleNoData('nutrCalChart','no-nutr-cal',withCal.length>0);
  if (withCal.length) {
    const ds = [{label:'Calories',data:withCal.map(e=>e.calories),borderColor:COLORS.purple,backgroundColor:'rgba(139,92,246,0.08)'}];
    if (goals.calories) ds.push({label:'Goal',data:withCal.map(()=>goals.calories),borderColor:COLORS.orange,backgroundColor:'transparent',borderDash:[6,4]});
    makeLineChart('nutrCalChart',withCal.map(e=>fmtDate(e.date)),ds);
  }

  const withProtein = logs.filter(e=>e.protein);
  toggleNoData('proteinChart','no-protein',withProtein.length>0);
  if (withProtein.length) {
    const ds = [{label:'Protein (g)',data:withProtein.map(e=>e.protein),borderColor:COLORS.accent,backgroundColor:'rgba(37,99,235,0.08)'}];
    if (goals.protein) ds.push({label:'Goal',data:withProtein.map(()=>goals.protein),borderColor:COLORS.orange,backgroundColor:'transparent',borderDash:[6,4]});
    makeLineChart('proteinChart',withProtein.map(e=>fmtDate(e.date)),ds);
  }

  const withCF = logs.filter(e=>e.carbs||e.fats);
  toggleNoData('carbsFatsChart','no-carbs-fats',withCF.length>0);
  if (withCF.length) {
    makeBarChart('carbsFatsChart',withCF.map(e=>fmtDate(e.date)),[
      {label:'Carbs (g)',data:withCF.map(e=>e.carbs||0),backgroundColor:'rgba(16,185,129,0.75)'},
      {label:'Fats (g)',data:withCF.map(e=>e.fats||0),backgroundColor:'rgba(245,158,11,0.75)'}
    ]);
  }

  const nutrAll = logs.filter(e=>e.protein||e.carbs||e.fats);
  toggleNoData('avgMacroChart','no-avg-macro',nutrAll.length>0);
  if (nutrAll.length) {
    const avgP=avg(nutrAll,'protein'), avgC=avg(nutrAll,'carbs'), avgF=avg(nutrAll,'fats');
    makeDoughnutChart('avgMacroChart',['Protein','Carbs','Fats'],[avgP,avgC,avgF],[COLORS.accent,COLORS.green,COLORS.orange]);
  }
}

// =====================
// WORKOUT CHARTS
// =====================
function renderWorkoutCharts() {
  const logs = getData('ft_workouts').sort((a,b)=>new Date(a.date)-new Date(b.date));
  renderWorkoutFreqChart('wkFreqChart','no-wk-freq');

  const typeCounts = {};
  logs.forEach(e => { typeCounts[e.type] = (typeCounts[e.type]||0)+1; });
  const types = Object.keys(typeCounts);
  toggleNoData('wkTypeChart','no-wk-type',types.length>0);
  if (types.length) makeDoughnutChart('wkTypeChart',types,Object.values(typeCounts),[COLORS.accent,COLORS.teal,COLORS.purple,COLORS.green,COLORS.orange,COLORS.red,COLORS.gray]);

  const withDur = logs.filter(e=>e.duration);
  toggleNoData('wkDurChart','no-wk-dur',withDur.length>0);
  if (withDur.length) makeBarChart('wkDurChart',withDur.map(e=>fmtDate(e.date)),[{label:'Duration (min)',data:withDur.map(e=>e.duration),backgroundColor:'rgba(37,99,235,0.75)'}]);

  const withBurn = logs.filter(e=>e.caloriesBurned);
  toggleNoData('wkCalBurnChart','no-wk-cal-burn',withBurn.length>0);
  if (withBurn.length) makeBarChart('wkCalBurnChart',withBurn.map(e=>fmtDate(e.date)),[{label:'Calories Burned',data:withBurn.map(e=>e.caloriesBurned),backgroundColor:'rgba(239,68,68,0.75)'}]);

  renderWorkoutTable();
}

function renderWorkoutFreqChart(canvasId, msgId) {
  const wkLogs = getData('ft_workouts');
  const weeks = [];
  const counts = [];
  for (let i = 11; i >= 0; i--) {
    const start = new Date(); start.setDate(start.getDate() - i * 7);
    const end = new Date(start); end.setDate(start.getDate() + 6);
    const cnt = wkLogs.filter(e => { const d = new Date(e.date); return d >= start && d <= end; }).length;
    weeks.push('Wk ' + start.toLocaleDateString('en-US',{month:'short',day:'numeric'}));
    counts.push(cnt);
  }
  const hasData = counts.some(c=>c>0);
  toggleNoData(canvasId, msgId, hasData);
  if (hasData) makeBarChart(canvasId, weeks, [{label:'Workouts',data:counts,backgroundColor:'rgba(139,92,246,0.75)'}]);
}

function renderWorkoutTable() {
  const logs = getData('ft_workouts').sort((a,b)=>new Date(b.date)-new Date(a.date));
  const container = document.getElementById('workout-table-container');
  if (!container) return;
  if (!logs.length) { container.innerHTML = '<p class="empty-state">No workouts logged yet.</p>'; return; }
  container.innerHTML = `<table class="workout-table">
    <thead><tr><th>Date</th><th>Type</th><th>Duration</th><th>Cal Burned</th><th>Notes</th></tr></thead>
    <tbody>${logs.slice(0,20).map(e=>`<tr>
      <td>${fmtDate(e.date)}</td>
      <td><span class="badge ${e.type.toLowerCase()}">${e.type}</span></td>
      <td>${e.duration ? e.duration+' min' : '--'}</td>
      <td>${e.caloriesBurned ? e.caloriesBurned.toLocaleString() : '--'}</td>
      <td style="color:#94a3b8;font-size:0.82rem">${e.notes||''}</td>
    </tr>`).join('')}</tbody>
  </table>`;
}

// =====================
// GOALS SECTION
// =====================
function renderGoalsSection() {
  const goals = getGoals();
  const fields = { 'goal-height': goals.height, 'goal-weight': goals.targetWeight, 'goal-calories': goals.calories, 'goal-protein': goals.protein, 'goal-steps': goals.steps, 'goal-workouts': goals.workoutsPerWeek, 'goal-bodyfat': goals.targetBodyFat, 'goal-water': goals.water, 'goal-sleep': goals.sleep, 'goal-hr': goals.targetHr };
  Object.entries(fields).forEach(([id, val]) => { const el = document.getElementById(id); if (el && val) el.value = val; });

  const summary = document.getElementById('goals-summary');
  const display = document.getElementById('goals-display');
  if (Object.keys(goals).length > 0) {
    summary.style.display = 'block';
    const items = [
      goals.height ? { l: 'Height', v: goals.height + ' in' } : null,
      goals.targetWeight ? { l: 'Target Weight', v: goals.targetWeight + ' lbs' } : null,
      goals.calories ? { l: 'Daily Calories', v: goals.calories.toLocaleString() + ' kcal' } : null,
      goals.protein ? { l: 'Daily Protein', v: goals.protein + 'g' } : null,
      goals.steps ? { l: 'Daily Steps', v: goals.steps.toLocaleString() } : null,
      goals.workoutsPerWeek ? { l: 'Workouts/Week', v: goals.workoutsPerWeek } : null,
      goals.targetBodyFat ? { l: 'Target Body Fat', v: goals.targetBodyFat + '%' } : null,
      goals.water ? { l: 'Daily Water', v: goals.water + ' oz' } : null,
      goals.sleep ? { l: 'Sleep Goal', v: goals.sleep + ' hrs' } : null,
      goals.targetHr ? { l: 'Target Resting HR', v: goals.targetHr + ' bpm' } : null,
    ].filter(Boolean);
    display.innerHTML = items.map(i => `<div class="goal-item"><div class="goal-item-label">${i.l}</div><div class="goal-item-value">${i.v}</div></div>`).join('');
  } else {
    summary.style.display = 'none';
  }
}

// =====================
// LOG FORMS
// =====================
function logBodyStats(e) {
  e.preventDefault();
  const date = document.getElementById('body-date').value;
  if (!date) return showToast('Please select a date', 'error');
  const entry = {
    id: Date.now(), date,
    weight: parseFloat(document.getElementById('body-weight').value)||null,
    bodyFat: parseFloat(document.getElementById('body-fat').value)||null,
    hr: parseInt(document.getElementById('body-hr').value)||null,
    sleep: parseFloat(document.getElementById('body-sleep').value)||null,
    steps: parseInt(document.getElementById('body-steps').value)||null,
    water: parseFloat(document.getElementById('body-water').value)||null
  };
  if (!entry.weight && !entry.bodyFat && !entry.hr && !entry.sleep && !entry.steps && !entry.water) return showToast('Please enter at least one value', 'error');
  const logs = getData('ft_body'); logs.push(entry); saveData('ft_body', logs);
  showToast('Body stats saved!', 'success');
  renderRecentEntries();
}

function logNutrition(e) {
  e.preventDefault();
  const date = document.getElementById('nutrition-date').value;
  if (!date) return showToast('Please select a date', 'error');
  const entry = {
    id: Date.now(), date,
    calories: parseInt(document.getElementById('nutr-calories').value)||null,
    protein: parseInt(document.getElementById('nutr-protein').value)||null,
    carbs: parseInt(document.getElementById('nutr-carbs').value)||null,
    fats: parseInt(document.getElementById('nutr-fats').value)||null,
    notes: document.getElementById('nutr-notes').value||''
  };
  if (!entry.calories && !entry.protein && !entry.carbs && !entry.fats) return showToast('Please enter at least one value', 'error');
  const logs = getData('ft_nutrition'); logs.push(entry); saveData('ft_nutrition', logs);
  showToast('Nutrition logged!', 'success');
  renderRecentEntries();
}

function logWorkout(e) {
  e.preventDefault();
  const date = document.getElementById('workout-date').value;
  if (!date) return showToast('Please select a date', 'error');
  const entry = {
    id: Date.now(), date,
    type: document.getElementById('workout-type').value,
    duration: parseInt(document.getElementById('workout-duration').value)||null,
    caloriesBurned: parseInt(document.getElementById('workout-calories').value)||null,
    notes: document.getElementById('workout-notes').value||''
  };
  const logs = getData('ft_workouts'); logs.push(entry); saveData('ft_workouts', logs);
  showToast('Workout logged!', 'success');
  renderRecentEntries();
}

function saveGoals(e) {
  e.preventDefault();
  const goals = {
    height: parseFloat(document.getElementById('goal-height').value)||null,
    targetWeight: parseFloat(document.getElementById('goal-weight').value)||null,
    calories: parseInt(document.getElementById('goal-calories').value)||null,
    protein: parseInt(document.getElementById('goal-protein').value)||null,
    steps: parseInt(document.getElementById('goal-steps').value)||null,
    workoutsPerWeek: parseInt(document.getElementById('goal-workouts').value)||null,
    targetBodyFat: parseFloat(document.getElementById('goal-bodyfat').value)||null,
    water: parseFloat(document.getElementById('goal-water').value)||null,
    sleep: parseFloat(document.getElementById('goal-sleep').value)||null,
    targetHr: parseInt(document.getElementById('goal-hr').value)||null
  };
  const filtered = Object.fromEntries(Object.entries(goals).filter(([,v])=>v!==null));
  saveGoals2(filtered);
  showToast('Goals saved!', 'success');
  renderGoalsSection();
}

// =====================
// RECENT ENTRIES
// =====================
function renderRecentEntries() {
  const body = getData('ft_body').map(e => ({ ...e, _type: 'body' }));
  const nutr = getData('ft_nutrition').map(e => ({ ...e, _type: 'nutrition' }));
  const wks = getData('ft_workouts').map(e => ({ ...e, _type: 'workout' }));
  const all = [...body, ...nutr, ...wks].sort((a,b) => new Date(b.date)-new Date(a.date)).slice(0,20);
  const container = document.getElementById('recent-entries');
  if (!all.length) { container.innerHTML = '<p class="empty-state">No entries logged yet. Start adding data above!</p>'; return; }
  container.innerHTML = all.map(e => {
    let detail = '';
    if (e._type === 'body') {
      const parts = [];
      if (e.weight) parts.push(e.weight + ' lbs');
      if (e.bodyFat) parts.push(e.bodyFat + '% bf');
      if (e.steps) parts.push(e.steps.toLocaleString() + ' steps');
      if (e.sleep) parts.push(e.sleep + 'h sleep');
      if (e.hr) parts.push(e.hr + ' bpm');
      if (e.water) parts.push(e.water + ' oz water');
      detail = parts.join(' &bull; ');
    } else if (e._type === 'nutrition') {
      const parts = [];
      if (e.calories) parts.push(e.calories.toLocaleString() + ' kcal');
      if (e.protein) parts.push(e.protein + 'g protein');
      if (e.carbs) parts.push(e.carbs + 'g carbs');
      if (e.fats) parts.push(e.fats + 'g fat');
      detail = parts.join(' &bull; ');
    } else {
      const parts = [e.type];
      if (e.duration) parts.push(e.duration + ' min');
      if (e.caloriesBurned) parts.push(e.caloriesBurned + ' cal burned');
      if (e.notes) parts.push(e.notes);
      detail = parts.join(' &bull; ');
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
  const key = type === 'body' ? 'ft_body' : type === 'nutrition' ? 'ft_nutrition' : 'ft_workouts';
  const logs = getData(key).filter(e => e.id !== id);
  saveData(key, logs);
  showToast('Entry deleted', 'success');
  renderRecentEntries();
}

// =====================
// UTILITIES
// =====================
function fmtDate(d) {
  if (!d) return '';
  const [y,m,day] = d.split('-');
  return new Date(y, m-1, day).toLocaleDateString('en-US', { month:'short', day:'numeric' });
}

function avg(arr, key) {
  const vals = arr.filter(e => e[key]).map(e => e[key]);
  if (!vals.length) return 0;
  return Math.round(vals.reduce((s,v) => s+v, 0) / vals.length);
}

function showToast(msg, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = 'toast ' + type + ' show';
  setTimeout(() => toast.className = 'toast', 2800);
}

function clearAllData() {
  if (!confirm('Are you sure you want to clear ALL your health data? This cannot be undone.')) return;
  ['ft_body','ft_nutrition','ft_workouts','ft_goals'].forEach(k => localStorage.removeItem(k));
  showToast('All data cleared', 'success');
  location.reload();
}

// =====================
// INIT
// =====================
setToday();
renderOverview();
