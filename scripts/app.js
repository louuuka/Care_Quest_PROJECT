(function () {
  const auth = window.CareQuestAuth;
  if (!auth) return;

  const moodIcons = { amazing: '😄', good: '🙂', meh: '😐', sad: '😢', anxious: '😰' };
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const key = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

  function dateStr(v, o) {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, o || { month: 'short', day: 'numeric' });
  }

  function dayLabel(iso) {
    const d = new Date(`${iso}T00:00:00`);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { weekday: 'short' });
  }

  function showToast(msg) {
    const t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  async function apiJson(path, options) {
    const res = await auth.apiFetch(path, options);
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || data.error === 'Unauthorized') {
      if (!auth.isGuestMode()) {
        if (auth.clearLocalAuth) auth.clearLocalAuth();
        window.top.location.href = 'login.html';
      }
      throw new Error('Unauthorized');
    }
    if (!res.ok || data.ok === false) throw new Error(data.error || 'Request failed');
    return data;
  }

  async function getCurrentUser() {
    try {
      const c = localStorage.getItem('authUser');
      if (c) return JSON.parse(c);
    } catch {}
    const data = await apiJson('/auth/me');
    localStorage.setItem('authUser', JSON.stringify(data.user));
    return data.user;
  }

  async function initDashboard() {
    const streak = $('stat-streak'), tasks = $('stat-tasks'), habits = $('stat-habits'), week = $('week-strip');
    if (!streak || !tasks || !habits || !week) return;

    const user = await getCurrentUser().catch(() => null);
    if (user) {
      const h1 = $('greeting-h1'), sub = $('greeting-sub');
      if (h1) h1.textContent = `Hello, ${user.displayName || user.username || 'friend'}!`;
      if (sub) sub.textContent = 'Here is your daily snapshot.';
    }

    const s = (await apiJson('/dashboard/summary')).summary || {};
    streak.textContent = s.streakDays || 0;
    tasks.textContent = s.tasksDone || 0;
    habits.textContent = s.habitsDoneToday || 0;
    week.innerHTML = (s.weekMoods || []).map((d, i, arr) => `
      <div class="week-day ${i === arr.length - 1 ? 'today' : ''}">
        <span class="wd-label">${esc(dayLabel(d.day))}</span>
        <span class="wd-dot" title="${esc(d.mood || 'No mood')}">${moodIcons[key(d.mood)] || '•'}</span>
      </div>`).join('');
  }

  async function initTasks() {
    const list = $('task-list'), input = $('new-task'), add = $('add-task-btn');
    if (!list || !input || !add) return;

    document.addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); }, true);

    const load = async () => {
      const tasks = (await apiJson('/tasks')).tasks || [];
      list.innerHTML = tasks.map((t) => `
        <li class="task-item" data-id="${t.id}">
          <button class="task-check ${t.done ? 'done' : ''}" type="button" aria-label="Toggle task">${t.done ? '✓' : ''}</button>
          <span class="task-label ${t.done ? 'done' : ''}">${esc(t.title)}</span>
          <button class="task-del" type="button" aria-label="Delete task">✕</button>
        </li>`).join('');
    };

    const addTask = async () => {
      const title = input.value.trim();
      if (!title) return;
      try {
        await apiJson('/tasks', { method: 'POST', body: { title } });
        input.value = '';
        await load();
        showToast('Task saved');
      } catch (e) { showToast(e.message || 'Failed to add task'); }
    };

    list.addEventListener('click', async (e) => {
      e.preventDefault(); e.stopPropagation();
      const row = e.target.closest('.task-item');
      if (!row) return;
      const id = row.getAttribute('data-id');
      try {
        if (e.target.closest('.task-del')) {
          await apiJson(`/tasks/${id}`, { method: 'DELETE' });
          await load();
          showToast('Task deleted');
          return;
        }
        if (e.target.closest('.task-check') || e.target === row) {
          const done = !row.querySelector('.task-label').classList.contains('done');
          await apiJson(`/tasks/${id}`, { method: 'PATCH', body: { done } });
          await load();
        }
      } catch (err) {
        showToast(err.message || 'Failed to update task');
        await load();
      }
    });

    add.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); addTask(); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); addTask(); } });
    await load();
  }

  async function initMood() {
    const btns = [...document.querySelectorAll('.mood-btn')], note = $('mood-note'), save = $('save-mood-btn'), history = $('mood-history');
    if (!btns.length || !note || !save || !history) return;

    let selected = btns[0]?.dataset.mood || 'good';
    const render = () => btns.forEach((b) => b.classList.toggle('selected', b.dataset.mood === selected));

    const load = async () => {
      try {
        const moods = (await apiJson('/moods?limit=7')).moods || [];
        history.innerHTML = moods.map((m) => `
          <div class="mood-dot" title="${esc(m.mood)} ${esc(m.note || '')}">${esc(moodIcons[key(m.mood)] || m.mood.slice(0, 1).toUpperCase())}</div>
        `).join('');
      } catch (e) { showToast(e.message || 'Failed to load moods'); }
    };

    save.addEventListener('click', async () => {
      try {
        await apiJson('/moods', { method: 'POST', body: { mood: selected, note: note.value.trim() } });
        note.value = '';
        await load();
        showToast('Mood saved');
      } catch (e) { showToast(e.message || 'Failed to save mood'); }
    });

    btns.forEach((b) => b.addEventListener('click', () => { selected = b.dataset.mood; render(); }));
    render();
    await load();
  }

  async function initJournal() {
    const text = $('journal'), date = $('journal-date'), save = $('save-journal-btn'), list = $('entries-list');
    if (!text || !date || !save || !list) return;

    list.addEventListener('click', (e) => { const item = e.target.closest('.entry-item'); if (item) item.classList.toggle('open'); });

    const load = async () => {
      try {
        const entries = (await apiJson('/journal?limit=10')).entries || [];
        if (entries.length) text.value = entries[0].content || '';
        date.textContent = entries.length ? `Last saved ${dateStr(entries[0].created_at, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` : 'No entries yet';
        list.innerHTML = entries.map((e) => {
          const p = e.content.length > 120 ? `${e.content.slice(0, 120)}...` : e.content;
          return `
            <div class="entry-item" data-id="${e.id}">
              <div class="entry-date">${esc(dateStr(e.created_at, { month: 'short', day: 'numeric', year: 'numeric' }))}</div>
              <div class="entry-preview">${esc(p)}</div>
              <div class="entry-full">${esc(e.content)}</div>
            </div>`;
        }).join('');
      } catch (e) { showToast(e.message || 'Failed to load entries'); }
    };

    save.addEventListener('click', async () => {
      const content = text.value.trim();
      if (!content) return showToast('Cannot save empty entry');
      try { await apiJson('/journal', { method: 'POST', body: { content } }); await load(); showToast('Journal saved'); }
      catch (e) { showToast(e.message || 'Failed to save journal'); }
    });

    await load();
  }

  async function initHabits() {
    const grid = $('habits-grid');
    if (!grid) return;

    const byKey = new Map(((await apiJson('/habits')).habits || []).map((h) => [key(h.name), h]));
    grid.querySelectorAll('.habit-item').forEach((item) => {
      const h = byKey.get(key(item.dataset.habit || item.textContent));
      if (!h) return;
      item.dataset.id = h.id;
      item.classList.toggle('done-h', !!h.doneToday);
      const s = item.querySelector('.habit-streak');
      if (s) s.textContent = `${h.streak || 0} days`;
    });

    grid.addEventListener('click', async (e) => {
      const item = e.target.closest('.habit-item');
      if (!item || !item.dataset.id) return;
      try {
        const done = item.classList.contains('done-h');
        const res = await apiJson(`/habits/${item.dataset.id}/log`, { method: done ? 'DELETE' : 'POST' });
        const h = res.habit;
        item.classList.toggle('done-h', !!h?.doneToday);
        const s = item.querySelector('.habit-streak');
        if (s && h) s.textContent = `${h.streak || 0} days`;
        if (done) showToast(res.unloggedToday ? 'Habit unchecked' : 'Habit not checked today');
        else showToast(res.loggedToday ? 'Habit saved' : 'Habit already logged today');
      } catch (err) { showToast(err.message || 'Failed to update habit'); }
    });
  }

  async function initGoals() {
    const title = $('g-title'), cat = $('g-cat'), date = $('g-date'), add = $('add-goal-btn');
    const list = $('goals-list'), doneList = $('completed-goals-list');
    const total = $('stat-total'), done = $('stat-done'), pct = $('stat-pct');
    if (!title || !cat || !date || !add || !list || !doneList || !total || !done || !pct) return;

    const card = (g, completedSection) => {
      const completed = (g.progress || 0) >= 100 || !!g.completed;
      let deadlineClass = '';
      if (g.deadline && !completed) {
        const d = new Date(g.deadline);
        if (!Number.isNaN(d.getTime()) && d < new Date()) deadlineClass = 'overdue';
      }
      const p = Math.max(0, Math.min(100, g.progress || 0));
      const t = g.deadline ? `Due ${esc(dateStr(g.deadline))}` : 'No deadline set';
      return `
        <div class="goal-item ${completed ? 'completed' : ''}" data-id="${g.id}">
          <div class="goal-header">
            <div>
              <div class="goal-title">${esc(g.title)}</div>
              <div class="goal-deadline ${deadlineClass}">${esc(t)}</div>
            </div>
            <div class="goal-actions">
              <span class="goal-category">${esc(g.category || 'General')}</span>
              <button class="goal-act-btn goal-delete" type="button" aria-label="Delete goal">✕</button>
            </div>
          </div>
          <div class="goal-progress-row">
            <div class="goal-progress-col">
              <div class="goal-progress-track"><div class="goal-progress-fill" style="width:${p}%"></div></div>
              <input class="goal-slider" type="range" min="0" max="100" value="${p}" ${completedSection ? 'disabled' : ''}>
            </div>
            <div class="goal-pct">${p}%</div>
          </div>
        </div>`;
    };

    const load = async () => {
      const goals = (await apiJson('/goals')).goals || [];
      const c = goals.filter((g) => (g.progress || 0) >= 100 || !!g.completed);
      const a = goals.filter((g) => (g.progress || 0) < 100 && !g.completed);
      total.textContent = goals.length;
      done.textContent = c.length;
      pct.textContent = goals.length ? `${Math.round(goals.reduce((s, g) => s + (g.progress || 0), 0) / goals.length)}%` : '0%';
      list.innerHTML = a.length ? a.map((g) => card(g, false)).join('') : '<div class="empty-state"><div class="big">✨</div><p>No active goals right now.</p></div>';
      doneList.innerHTML = c.length ? c.map((g) => card(g, true)).join('') : '<div class="empty-state completed"><p>Completed goals will appear here when they reach 100%.</p></div>';
    };

    add.addEventListener('click', async () => {
      const v = title.value.trim();
      if (!v) return;
      try {
        await apiJson('/goals', { method: 'POST', body: { title: v, category: cat.value.trim(), deadline: date.value } });
        title.value = ''; date.value = '';
        await load();
        showToast('Goal saved');
      } catch (e) { showToast(e.message || 'Failed to add goal'); }
    });

    list.addEventListener('input', (e) => {
      const s = e.target.closest('.goal-slider');
      if (!s) return;
      const item = s.closest('.goal-item');
      if (!item) return;
      const p = Number.parseInt(s.value, 10) || 0;
      const pEl = item.querySelector('.goal-pct'), fill = item.querySelector('.goal-progress-fill');
      if (pEl) pEl.textContent = `${p}%`;
      if (fill) fill.style.width = `${p}%`;
    });

    list.addEventListener('change', async (e) => {
      const s = e.target.closest('.goal-slider');
      if (!s) return;
      const item = s.closest('.goal-item');
      if (!item) return;
      const p = Number.parseInt(s.value, 10) || 0;
      try { await apiJson(`/goals/${item.dataset.id}`, { method: 'PATCH', body: { progress: p, completed: p >= 100 } }); await load(); }
      catch (err) { showToast(err.message || 'Failed to update goal'); await load(); }
    });

    list.addEventListener('click', async (e) => {
      const del = e.target.closest('.goal-delete');
      if (!del) return;
      const item = del.closest('.goal-item');
      if (!item) return;
      try { await apiJson(`/goals/${item.dataset.id}`, { method: 'DELETE' }); await load(); showToast('Goal deleted'); }
      catch (err) { showToast(err.message || 'Failed to delete goal'); }
    });

    await load();
  }

  async function initProfile() {
    const nameIn = $('edit-name'), bioIn = $('edit-bio'), save = $('save-profile-btn'), picker = $('avatar-picker');
    const avatar = $('profile-avatar'), name = $('profile-name'), joined = $('profile-joined');
    if (!nameIn || !bioIn || !save || !picker || !avatar || !name || !joined) return;

    const user = await getCurrentUser();
    let selected = user.avatar || '🌸';

    const render = () => picker.querySelectorAll('.av-opt').forEach((o) => o.classList.toggle('selected', o.dataset.av === selected));
    picker.querySelectorAll('.av-opt').forEach((o) => o.addEventListener('click', () => { selected = o.dataset.av; render(); avatar.textContent = selected; }));

    save.addEventListener('click', async () => {
      try {
        const data = await apiJson('/auth/me', { method: 'PATCH', body: { displayName: nameIn.value.trim(), avatar: selected, bio: bioIn.value.trim() } });
        localStorage.setItem('authUser', JSON.stringify(data.user));
        avatar.textContent = data.user.avatar || '🌸';
        name.textContent = data.user.displayName || data.user.username;
        joined.textContent = data.user.joinedAt ? `Joined ${dateStr(data.user.joinedAt, { month: 'short', day: 'numeric', year: 'numeric' })}` : '';
        showToast('Profile updated');
      } catch (e) { showToast(e.message || 'Failed to update profile'); }
    });

    nameIn.value = user.displayName || user.username || '';
    bioIn.value = user.bio || '';
    avatar.textContent = selected;
    name.textContent = user.displayName || user.username || 'Profile';
    joined.textContent = user.joinedAt ? `Joined ${dateStr(user.joinedAt, { month: 'short', day: 'numeric', year: 'numeric' })}` : '';
    render();

    const clearBtn = $('clear-data-btn'), logoutBtn = $('logout-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', async () => {
        if (!window.confirm('Warning 1/2: This will permanently delete your account and all data. Continue?')) return;
        if (!window.confirm('Warning 2/2: This action is irreversible. Are you absolutely sure?')) return;
        try { await apiJson('/auth/clear-data', { method: 'POST' }); auth.clearLocalAuth(); window.top.location.href = '../index.html'; }
        catch (e) { showToast(e.message || 'Failed to clear data'); }
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        try { await apiJson('/auth/logout', { method: 'POST' }); auth.clearLocalAuth(); window.top.location.href = '../index.html'; }
        catch (e) { showToast(e.message || 'Failed to logout'); }
      });
    }
  }

  async function initInsights() {
    const moodWeek = $('mood-week'), stats = $('big-stats'), heatmap = $('heatmap'), bars = $('bar-chart'), history = $('journal-history');
    if (!moodWeek || !stats || !heatmap || !bars || !history) return;

    const s = (await apiJson('/insights/summary')).summary || {};

    moodWeek.innerHTML = (s.moodWeek || []).map((d) => `
      <div class="mood-day-col">
        <div class="mood-day-label">${esc(dayLabel(d.day))}</div>
        <div class="mood-day-emoji ${d.mood ? 'has-mood' : ''}">${moodIcons[key(d.mood)] || '•'}</div>
      </div>`).join('');

    stats.innerHTML = [['Streak', s.streakDays || 0], ['Tasks', s.tasksDone || 0], ['Goals', s.goalsTotal || 0], ['Journal', s.journalTotal || 0]]
      .map(([l, v]) => `<div class="bstat"><div class="num">${esc(v)}</div><div class="lbl">${esc(l)}</div></div>`).join('');

    heatmap.innerHTML = (s.heatmap || []).map((c) => {
      const i = c.count >= 5 ? 3 : c.count >= 3 ? 2 : c.count >= 1 ? 1 : 0;
      return `<div class="heat-cell heat-${i}" title="${esc(c.day)}: ${c.count} activities">${c.count || ''}</div>`;
    }).join('');

    const days = Array.isArray(s.tasksPerDay) ? s.tasksPerDay : [];
    const max = Math.max(1, ...days.map((d) => Number(d.count) || 0));
    bars.innerHTML = days.map((d) => {
      const count = Number(d.count) || 0;
      const h = Math.max(2, Math.round((count / max) * 100));
      return `<div class="bar-col"><div class="bar-track"><div class="bar-fill" style="height:${h}%" title="${esc(d.day)}: ${count} tasks"></div></div><div class="bar-label">${esc(dayLabel(d.day))}</div></div>`;
    }).join('');

    history.innerHTML = (s.journalHistory || []).map((e) => {
      const p = e.content.length > 120 ? `${e.content.slice(0, 120)}...` : e.content;
      return `<div class="journal-entry"><div class="journal-date-hdr">${esc(dateStr(e.created_at, { month: 'short', day: 'numeric', year: 'numeric' }))}</div><div class="journal-preview">${esc(p)}</div><div class="journal-full">${esc(e.content)}</div></div>`;
    }).join('');

    history.addEventListener('click', (e) => {
      const item = e.target.closest('.journal-entry');
      if (item) item.classList.toggle('open');
    });
  }

  window.addEventListener('DOMContentLoaded', async () => {
    try {
      await Promise.all([initDashboard(), initTasks(), initMood(), initJournal(), initHabits(), initGoals(), initProfile(), initInsights()]);
    } catch (e) { showToast(e.message || 'Unable to load data'); }
  });
})();
