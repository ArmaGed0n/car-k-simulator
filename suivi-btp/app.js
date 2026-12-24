(() => {
  const $ = id => document.getElementById(id);
  const STORE = 'suivi-btp-calendar-v2';
  const LEGACY = 'suivi-btp-months-v1';

  const month = $('monthPicker');
  let selected = 1;
  let data = [];
  let places = [];
  let selectedZone = 0;
  let draftPlace = '';

  const now = new Date();
  const monthKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  month.value = monthKey(now);

  const loadAll = key => {
    try {
      return JSON.parse(localStorage.getItem(key) || '{}');
    } catch {
      return {};
    }
  };
  const all = loadAll(STORE);
  const legacy = loadAll(LEGACY);

  function daysInMonth(key) {
    const [y, m] = key.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }

  function blank(key) {
    return Array(daysInMonth(key)).fill(0);
  }

  function migrate(key) {
    if (Array.isArray(all[key])) return all[key];
    const old = legacy[key];
    if (Array.isArray(old)) {
      const converted = blank(key);
      old.forEach((v, i) => {
        if (i < converted.length) converted[i] = Number(v) || 0;
      });
      all[key] = converted;
      localStorage.setItem(STORE, JSON.stringify(all));
      return converted;
    }
    return blank(key);
  }

  function loadMonth() {
    data = migrate(month.value).slice();
    const saved = all[month.value + '-places'];
    places = Array.isArray(saved) ? saved.slice() : [];
  }

  function save() {
    all[month.value] = data;
    all[month.value + '-places'] = places;
    localStorage.setItem(STORE, JSON.stringify(all));
    render();
  }

  function safe(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function label(key) {
    const [y, m] = key.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  }

  function dateLabel(day) {
    const [y, m] = month.value.split('-').map(Number);
    return new Date(y, m - 1, day).toLocaleDateString('fr-FR', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
  }

  function countFilled(zones, placeList) {
    return zones.reduce((n, z, i) => n + (z || String(placeList[i] || '').trim() ? 1 : 0), 0);
  }

  function closeDialog() {
    const dialog = $('zoneDialog');
    dialog.classList.remove('open');
    dialog.setAttribute('aria-hidden', 'true');
  }

  function openDialog() {
    const dialog = $('zoneDialog');
    selectedZone = data[selected - 1] || 0;
    draftPlace = places[selected - 1] || '';
    $('placeInput').value = draftPlace;
    renderZoneChoices(); // affiche la zone du jour choisi
    dialog.classList.add('open');
    dialog.setAttribute('aria-hidden', 'false');
    const active = dialog.querySelector('.zone-btn.active') || dialog.querySelector('.zone-btn');
    if (active) active.focus();
  }

  function renderZoneChoices(showClear = false) {
    $('zoneButtons').querySelectorAll('[data-zone]').forEach(b => {
      const zone = Number(b.dataset.zone);
      // "Effacer" (zone 0) n'est mis en évidence qu'après un clic
      const active = zone === selectedZone && (zone !== 0 || showClear);
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
  }

  function render() {
    const done = countFilled(data, places);
    $('monthTitle').textContent = label(month.value);
    $('filledCount').innerHTML = done + ' <small>/ 20</small>';
    $('remainingCount').textContent = Math.max(0, 20 - done);
    $('dayCounter').textContent =
      done + ' jour' + (done > 1 ? 's' : '') + ' renseigné' + (done > 1 ? 's' : '');
    $('progressBar').style.width = Math.min(100, done / 20 * 100) + '%';
    $('selectedDay').textContent = dateLabel(selected);

    const [year, mon] = month.value.split('-').map(Number);
    const offset = (new Date(year, mon - 1, 1).getDay() + 6) % 7;
    const names = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

    let cells = names
      .map(n => '<div class="weekday" aria-hidden="true">' + n + '</div>')
      .join('');
    for (let i = 0; i < offset; i++) {
      cells += '<div class="calendar-blank" aria-hidden="true"></div>';
    }

    cells += data.map((z, i) => {
      const day = i + 1;
      const date = new Date(year, mon - 1, day);
      const weekend = date.getDay() === 0 || date.getDay() === 6;
      const isToday = date.toDateString() === now.toDateString();
      const dayLabel = date.toLocaleDateString('fr-FR', {
        weekday: 'long', day: 'numeric', month: 'long'
      });
      const classes = [
        'day',
        'calendar-day',
        selected === day ? 'selected' : '',
        isToday ? 'today' : '',
        z ? 'zone-' + z : 'empty-day',
        weekend ? 'weekend' : ''
      ].filter(Boolean).join(' ');
      const tag = z ? 'ZONE ' + z : (places[i] ? safe(places[i]) : (weekend ? 'Repos' : '—'));

      return '<button type="button" class="' + classes + '" data-day="' + day +
        '" aria-label="' + dayLabel + (z ? ', zone ' + z : ', aucune zone renseignée') + '">' +
        '<span class="day-num">' + day + '</span>' +
        '<span class="zone-tag">' + tag + '</span>' +
        '</button>';
    }).join('');
    $('dayGrid').innerHTML = cells;

    $('zoneButtons').innerHTML = [1, 2, 3, 4, 5]
      .map(z => '<button type="button" class="zone-btn" data-zone="' + z + '">Zone ' + z + '</button>')
      .join('') +
      '<button type="button" class="zone-btn clear-zone" data-zone="0">Effacer</button>';
    renderZoneChoices();

    $('zoneStats').innerHTML = [1, 2, 3, 4, 5].map(zone => {
      const n = data.filter(v => v === zone).length;
      return '<div class="zone-row zone-' + zone + '"><span>Zone ' + zone + '</span>' +
        '<div class="bar"><i style="width:' + Math.min(100, n / 20 * 100) + '%"></i></div>' +
        '<b>' + n + ' j</b></div>';
    }).join('');

    renderHistory();
  }

  function renderHistory() {
    const keys = Object.keys(all)
      .filter(k => {
        // Seules les clés "AAAA-MM" sont des mois (pas les clés "-places")
        if (!/^\d{4}-\d{2}$/.test(k) || k === month.value || !Array.isArray(all[k])) return false;
        return countFilled(all[k], all[k + '-places'] || []) > 0;
      })
      .sort()
      .reverse();

    $('historyList').innerHTML = keys.length
      ? keys.map(k => {
          const count = countFilled(all[k], all[k + '-places'] || []);
          const perZone = [1, 2, 3, 4, 5]
            .map(z => all[k].filter(v => v === z).length)
            .join(' / ');
          return '<div class="history-item"><strong>' + label(k) + '</strong><small>' +
            count + ' jour' + (count > 1 ? 's' : '') + ' · ' + perZone + ' par zone</small></div>';
        }).join('')
      : '<p class="empty">Aucun autre mois enregistré pour le moment.</p>';
  }

  function validateDay() {
    data[selected - 1] = selectedZone;
    places[selected - 1] = draftPlace.trim();
    save();
    closeDialog();
  }

  function shiftMonth(delta) {
    const [y, m] = month.value.split('-').map(Number);
    month.value = monthKey(new Date(y, m - 1 + delta, 1));
    month.dispatchEvent(new Event('change'));
  }

  $('dayGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-day]');
    if (!b) return;
    selected = Number(b.dataset.day);
    render();
    openDialog();
  });

  $('zoneButtons').addEventListener('click', e => {
    const b = e.target.closest('[data-zone]');
    if (!b) return;
    selectedZone = Number(b.dataset.zone);
    renderZoneChoices(true);
  });

  $('placeInput').addEventListener('input', e => {
    draftPlace = e.target.value;
  });

  $('zoneDialog').addEventListener('click', e => {
    if (e.target.closest('#saveDayBtn')) {
      e.preventDefault();
      validateDay();
    } else if (e.target === $('zoneDialog')) {
      closeDialog();
    }
  });

  $('closeZoneDialog').addEventListener('click', closeDialog);

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('zoneDialog').classList.contains('open')) closeDialog();
  });

  month.addEventListener('change', () => {
    if (!month.value) return;
    selected = 1;
    loadMonth();
    render();
  });

  $('prevMonth').addEventListener('click', () => shiftMonth(-1));
  $('nextMonth').addEventListener('click', () => shiftMonth(1));
  $('todayBtn').addEventListener('click', () => {
    month.value = monthKey(now);
    month.dispatchEvent(new Event('change'));
  });

  $('clearBtn').addEventListener('click', () => {
    if (!confirm('Effacer les zones et les lieux saisis pour ce mois ?')) return;
    data = blank(month.value);
    places = [];
    save();
  });

  $('exportBtn').addEventListener('click', () => window.print());
  $('exportBottom').addEventListener('click', () => window.print());

  loadMonth();
  render();
})();
