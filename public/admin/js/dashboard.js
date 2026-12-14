const state = {
  page: 1,
  limit: 20,
  sort: 'submittedAt',
  direction: 'desc',
  filters: {}
};

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401) {
      window.location.href = '/admin/login.html';
    }
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

function setText(id, value) {
  document.getElementById(id).textContent = value;
}

function drawBarChart(canvas, labels, values) {
  const context = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  context.clearRect(0, 0, width, height);
  context.font = '12px Arial';
  context.fillStyle = '#667085';
  context.strokeStyle = '#d8dde5';

  const max = Math.max(1, ...values);
  const chartLeft = 42;
  const chartTop = 18;
  const chartWidth = width - 58;
  const chartHeight = height - 48;
  const slot = chartWidth / Math.max(1, values.length);
  const barWidth = Math.min(48, slot * 0.62);

  context.beginPath();
  context.moveTo(chartLeft, chartTop);
  context.lineTo(chartLeft, chartTop + chartHeight);
  context.lineTo(chartLeft + chartWidth, chartTop + chartHeight);
  context.stroke();

  values.forEach((value, index) => {
    const barHeight = (value / max) * (chartHeight - 14);
    const x = chartLeft + slot * index + (slot - barWidth) / 2;
    const y = chartTop + chartHeight - barHeight;
    context.fillStyle = '#a51f24';
    context.fillRect(x, y, barWidth, barHeight);
    context.fillStyle = '#667085';
    context.fillText(String(value), x + barWidth / 2 - 5, y - 5);
    context.fillText(labels[index] || '', x + 2, chartTop + chartHeight + 20);
  });
}

function drawLineChart(canvas, rows) {
  const context = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  context.clearRect(0, 0, width, height);
  context.font = '12px Arial';
  context.strokeStyle = '#d8dde5';
  context.fillStyle = '#667085';

  const chartLeft = 42;
  const chartTop = 18;
  const chartWidth = width - 58;
  const chartHeight = height - 48;
  const max = Math.max(1, ...rows.map(row => row.count));
  const step = rows.length > 1 ? chartWidth / (rows.length - 1) : chartWidth;

  context.beginPath();
  context.moveTo(chartLeft, chartTop);
  context.lineTo(chartLeft, chartTop + chartHeight);
  context.lineTo(chartLeft + chartWidth, chartTop + chartHeight);
  context.stroke();

  context.beginPath();
  context.strokeStyle = '#a51f24';
  context.lineWidth = 3;
  rows.forEach((row, index) => {
    const x = chartLeft + step * index;
    const y = chartTop + chartHeight - (row.count / max) * (chartHeight - 12);
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.stroke();

  rows.forEach((row, index) => {
    const x = chartLeft + step * index;
    const y = chartTop + chartHeight - (row.count / max) * (chartHeight - 12);
    context.fillStyle = '#a51f24';
    context.beginPath();
    context.arc(x, y, 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#667085';
    context.fillText(row.date || '', x - 18, chartTop + chartHeight + 20);
  });
}

function renderDashboard(data) {
  const totals = data.totals;
  setText('stat-candidates', totals.candidates);
  setText('stat-started', totals.testsStarted);
  setText('stat-completed', totals.testsCompleted);
  setText('stat-pending', totals.testsPending);
  setText('stat-average-score', Number(totals.averageScore).toFixed(1));
  setText('stat-highest', totals.highestScore);
  setText('stat-lowest', totals.lowestScore);
  setText('stat-average-percent', `${Number(totals.averagePercentage).toFixed(1)}%`);

  drawLineChart(
    document.getElementById('submissions-chart'),
    data.charts.submissionsOverTime
  );
  drawBarChart(
    document.getElementById('score-chart'),
    data.charts.scoreDistribution.map(item => item.label),
    data.charts.scoreDistribution.map(item => item.count)
  );
  drawBarChart(
    document.getElementById('role-chart'),
    data.charts.jobRolePerformance.map(item => item.label),
    data.charts.jobRolePerformance.map(item => Number(item.averagePercentage.toFixed(1)))
  );
  drawBarChart(
    document.getElementById('experience-chart'),
    data.charts.jobExperiencePerformance.map(item => item.label),
    data.charts.jobExperiencePerformance.map(item => Number(item.averagePercentage.toFixed(1)))
  );
  drawBarChart(
    document.getElementById('status-chart'),
    data.charts.completedVsPending.map(item => item.label),
    data.charts.completedVsPending.map(item => item.count)
  );
}

function buildQuery() {
  const params = new URLSearchParams({
    page: state.page,
    limit: state.limit,
    sort: state.sort,
    direction: state.direction
  });
  Object.entries(state.filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  return params.toString();
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : 'Pending';
}

function renderResults(data) {
  const body = document.getElementById('results-body');
  body.replaceChildren();
  data.rows.forEach((row, index) => {
    const tr = document.createElement('tr');
    const cells = [
      (state.page - 1) * state.limit + index + 1,
      row.name,
      row.jobRole,
      row.jobExperience,
      row.obtainedMarks === null ? '--' : `${row.obtainedMarks}/${row.totalMarks}`,
      row.percentage === null ? '--' : `${Number(row.percentage).toFixed(1)}%`,
      row.status,
      formatDate(row.submittedAt)
    ];
    cells.forEach(value => {
      const td = document.createElement('td');
      td.textContent = value;
      tr.appendChild(td);
    });
    const action = document.createElement('td');
    if (row.status === 'submitted' || row.status === 'expired') {
      const link = document.createElement('a');
      link.className = 'table-link';
      link.href = `/admin/result.html?session=${row.sessionId}`;
      link.textContent = 'View Result';
      action.appendChild(link);
    } else {
      action.textContent = 'Pending';
    }
    tr.appendChild(action);
    body.appendChild(tr);
  });

  const totalPages = Math.max(1, Math.ceil(data.total / state.limit));
  document.getElementById('page-label').textContent =
    `Page ${state.page} of ${totalPages} (${data.total} records)`;
  document.getElementById('previous-page').disabled = state.page <= 1;
  document.getElementById('next-page').disabled = state.page >= totalPages;
}

async function loadDashboard() {
  const data = await fetchJson('/api/admin/dashboard');
  renderDashboard(data);
  setText('refresh-status', `Updated ${new Date().toLocaleTimeString()}`);
}

async function loadResults() {
  const data = await fetchJson(`/api/admin/results?${buildQuery()}`);
  renderResults(data);
}

async function refreshAll() {
  try {
    await Promise.all([loadDashboard(), loadResults()]);
  } catch (error) {
    setText('refresh-status', error.message);
  }
}

document.getElementById('filter-form').addEventListener('submit', event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  state.filters = Object.fromEntries(form.entries());
  state.page = 1;
  loadResults();
});

document.querySelectorAll('th[data-sort]').forEach(header => {
  header.addEventListener('click', () => {
    const sort = header.dataset.sort;
    if (state.sort === sort) {
      state.direction = state.direction === 'asc' ? 'desc' : 'asc';
    } else {
      state.sort = sort;
      state.direction = 'asc';
    }
    loadResults();
  });
});

document.getElementById('previous-page').addEventListener('click', () => {
  state.page = Math.max(1, state.page - 1);
  loadResults();
});

document.getElementById('next-page').addEventListener('click', () => {
  state.page += 1;
  loadResults();
});

document.getElementById('export-button').addEventListener('click', () => {
  window.location.href = `/api/admin/export.csv?${buildQuery()}`;
});

document.getElementById('logout-button').addEventListener('click', async () => {
  try {
    const csrf = await fetchJson('/api/admin/csrf');
    await fetchJson('/api/admin/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrf.csrfToken
      },
      body: '{}'
    });
    window.location.href = '/admin/login.html';
  } catch (error) {
    setText('refresh-status', error.message);
  }
});

refreshAll();
setInterval(refreshAll, 10000);
