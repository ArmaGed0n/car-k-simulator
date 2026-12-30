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

  function announce(message) {
    const status = $('statusMessage');
    if (status) status.textContent = message;
  }

  function save() {
    all[month.value] = data;
    all[month.value + '-places'] = places;
    try {
      localStorage.setItem(STORE, JSON.stringify(all));
      render();
      announce('Journée(s) enregistrée(s).');
    } catch (e) {
      announce('Enregistrement impossible : stockage insuffisant. Télécharge une sauvegarde.');
    }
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

  // Jours fériés nationaux français (métropole, hors particularités locales).
  function easterSunday(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100;
    const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const monthNumber = Math.floor((h + l - 7 * m + 114) / 31);
    const dayNumber = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, monthNumber - 1, dayNumber);
  }

  function holidayMap(year) {
    const easter = easterSunday(year);
    const addDays = n => new Date(year, easter.getMonth(), easter.getDate() + n);
    const fixed = [
      ['01-01', "Jour de l'An"], ['05-01', 'Fête du Travail'],
      ['05-08', 'Victoire 1945'], ['07-14', 'Fête nationale'],
      ['08-15', 'Assomption'], ['11-01', 'Toussaint'],
      ['11-11', 'Armistice 1918'], ['12-25', 'Noël']
    ];
    const result = {};
    fixed.forEach(([md, name]) => { result[year + '-' + md] = name; });
    [[1, 'Lundi de Pâques'], [39, 'Ascension'], [50, 'Lundi de Pentecôte']].forEach(([offset, name]) => {
      const date = addDays(offset);
      const key = year + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
      result[key] = name;
    });
    return result;
  }

  function holidayFor(year, monthNumber, day) {
    const key = year + '-' + String(monthNumber).padStart(2, '0') + '-' + String(day).padStart(2, '0');
    return holidayMap(year)[key] || '';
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
    const end = $('endInput');
    end.min = isoDate(selected);
    end.max = isoDate(data.length);
    end.value = isoDate(selected);
    $('weekendInput').checked = false;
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
      const holiday = holidayFor(year, mon, day);
      const dayLabel = date.toLocaleDateString('fr-FR', {
        weekday: 'long', day: 'numeric', month: 'long'
      });
      const classes = [
        'day',
        'calendar-day',
        selected === day ? 'selected' : '',
        isToday ? 'today' : '',
        z ? 'zone-' + z : 'empty-day',
        weekend ? 'weekend' : '',
        holiday ? 'holiday' : ''
      ].filter(Boolean).join(' ');
      const place = String(places[i] || '').trim();
      const tag = z ? 'ZONE ' + z : (place ? 'Sans zone' : (weekend ? 'Repos' : '—'));
      const detail = (holiday ? '<span class="holiday-tag" title="' + safe(holiday) + '">Férié</span>' : '') +
        (place ? '<span class="place-mini">' + safe(place) + '</span>' : '');
      const accessible = dayLabel + (holiday ? ', jour férié : ' + holiday : '') + (z ? ', zone ' + z : ', sans zone') + (place ? ', lieu : ' + place : ', aucun lieu');

      return '<button type="button" class="' + classes + '" data-day="' + day +
        '" aria-label="' + safe(accessible) + '">' +
        '<span class="day-num">' + day + '</span>' +
        '<span class="zone-tag">' + tag + '</span>' + detail +
        '</button>';
    }).join('');
    $('dayGrid').innerHTML = cells;

    $('zoneButtons').innerHTML = [1, 2, 3, 4, 5]
      .map(z => '<button type="button" class="zone-btn" data-zone="' + z + '">Zone ' + z + '</button>')
      .join('') +
      '<button type="button" class="zone-btn clear-zone" data-zone="0">Effacer</button>';
    renderZoneChoices();

    const zoneRows = [1, 2, 3, 4, 5].map(zone => {
      const n = data.filter(v => v === zone).length;
      return '<div class="zone-row zone-' + zone + '"><span>Zone ' + zone + '</span>' +
        '<div class="bar"><i style="width:' + Math.min(100, n / 20 * 100) + '%"></i></div>' +
        '<b>' + n + ' j</b></div>';
    }).join('');
    const withoutZone = data.reduce((n, z, i) => n + (!z && String(places[i] || '').trim() ? 1 : 0), 0);
    $('zoneStats').innerHTML = zoneRows +
      '<div class="zone-row zone-no-zone"><span>Sans zone</span><div class="bar"><i style="width:' +
      Math.min(100, withoutZone / 20 * 100) + '%"></i></div><b>' + withoutZone + ' j</b></div>';

    renderHistory();
  }

  function renderHistory() {
    const keys = Object.keys(all)
      .filter(k => {
        if (!/^\d{4}-\d{2}$/.test(k) || k === month.value || !Array.isArray(all[k])) return false;
        return countFilled(all[k], all[k + '-places'] || []) > 0;
      })
      .sort()
      .reverse();

    $('historyList').innerHTML = keys.length
      ? keys.map(k => {
          const monthPlaces = all[k + '-places'] || [];
          const count = countFilled(all[k], monthPlaces);
          const perZone = [1, 2, 3, 4, 5].map(z => all[k].filter(v => v === z).length);
          const noZone = all[k].reduce((n, z, i) => n + (!z && String(monthPlaces[i] || '').trim() ? 1 : 0), 0);
          return '<button type="button" class="history-item" data-month="' + k + '"><strong>' + safe(label(k)) + '</strong><small>' +
            count + ' j · ' + perZone.join(' / ') + ' par zone · ' + noZone + ' sans zone<br><span>Consulter ce mois →</span></small></button>';
        }).join('')
      : '<p class="empty">Aucun autre mois enregistré pour le moment.</p>';
  }

  function isoDate(day) {
    return month.value + '-' + String(day).padStart(2, '0');
  }

  function rangeDays() {
    const end = $('endInput').value;
    const last = end.startsWith(month.value) ? Number(end.slice(8)) : selected;
    if (last <= selected) return [selected];
    const [y, m] = month.value.split('-').map(Number);
    const days = [];
    for (let d = selected; d <= Math.min(last, data.length); d++) {
      const weekday = new Date(y, m - 1, d).getDay();
      if ($('weekendInput').checked || (weekday !== 0 && weekday !== 6)) days.push(d);
    }
    return days;
  }

  function validateDay() {
    const days = rangeDays();
    if (!days.length) {
      announce('Cette période ne contient que des week-ends : coche « Inclure les week-ends ».');
      return;
    }
    const filled = days.filter(d => d !== selected && (data[d - 1] || places[d - 1])).length;
    if (filled && !confirm(filled + ' journée(s) déjà renseignée(s) seront remplacées. Continuer ?')) return;
    days.forEach(d => {
      data[d - 1] = selectedZone;
      places[d - 1] = draftPlace.trim();
    });
    save();
    closeDialog();
  }

  function exportBackup() {
    const backupData = { ...all };
    Object.keys(legacy).forEach(key => {
      if (/^\d{4}-\d{2}$/.test(key) && Array.isArray(legacy[key]) && !Array.isArray(backupData[key])) {
        const converted = blank(key);
        legacy[key].forEach((value, index) => {
          if (index < converted.length) converted[index] = Number(value) || 0;
        });
        backupData[key] = converted;
      }
    });
    const payload = { app: 'Suivi BTP', version: 1, exportedAt: new Date().toISOString(), data: backupData };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'sauvegarde-suivi-btp-' + month.value + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    announce('Sauvegarde téléchargée. Conserve ce fichier en lieu sûr.');
  }

  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const incoming = parsed && parsed.app === 'Suivi BTP' && parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
        if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) throw new Error('format');
        const validKeys = Object.keys(incoming).filter(k => {
          const match = /^(\d{4})-(\d{2})$/.exec(k);
          return !!match && Number(match[2]) >= 1 && Number(match[2]) <= 12 && Array.isArray(incoming[k]);
        });
        if (!validKeys.length) throw new Error('empty');
        if (!confirm('Importer ' + validKeys.length + ' mois ? Les mois présents dans la sauvegarde remplaceront les mêmes mois sur cet appareil.')) return;
        validKeys.forEach(k => {
          const max = daysInMonth(k);
          all[k] = Array.from({ length: max }, (_, i) => Math.max(0, Math.min(5, Math.round(Number(incoming[k][i]) || 0))));
          const incomingPlaces = incoming[k + '-places'];
          if (Array.isArray(incomingPlaces)) all[k + '-places'] = incomingPlaces.slice(0, max).map(v => String(v || '').slice(0, 60));
          else delete all[k + '-places'];
        });
        localStorage.setItem(STORE, JSON.stringify(all));
        loadMonth();
        render();
        announce('Sauvegarde importée avec succès.');
      } catch (e) {
        announce('Fichier invalide ou incompatible. Choisis une sauvegarde Suivi BTP au format JSON.');
      } finally {
        $('backupFile').value = '';
      }
    };
    reader.onerror = () => announce('Lecture du fichier impossible.');
    reader.readAsText(file);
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

  $('backupExport').addEventListener('click', exportBackup);
  $('backupImport').addEventListener('click', () => $('backupFile').click());
  $('backupFile').addEventListener('change', e => importBackup(e.target.files && e.target.files[0]));
  const sectionNav = document.querySelector('.bottom-nav');
  sectionNav.addEventListener('click', e => {
    const button = e.target.closest('[data-panel]');
    if (!button) return;
    const target = $(button.dataset.panel);
    const willOpen = !target.classList.contains('nav-panel-open');
    ['statsSection', 'backupSection', 'historySection'].forEach(id => {
      $(id).classList.remove('nav-panel-open');
      sectionNav.querySelector('[data-panel="' + id + '"]').setAttribute('aria-expanded', 'false');
    });
    if (willOpen) {
      target.classList.add('nav-panel-open');
      button.setAttribute('aria-expanded', 'true');
      sectionNav.classList.remove('nav-hidden');
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  // Masque le dock à la descente et le révèle à la remontée.
  // On cumule les petits déplacements pour que le geste fonctionne aussi
  // avec un défilement lent sur téléphone.
  let lastScrollY = Math.max(0, window.scrollY);
  let scrollDistance = 0;
  let scrollDirection = 0;
  let scrollTicking = false;
  const scrollThreshold = 14;
  window.addEventListener('scroll', () => {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(() => {
      const currentY = Math.max(0, window.scrollY);
      const delta = currentY - lastScrollY;
      const direction = Math.sign(delta);

      if (currentY < 70) {
        sectionNav.classList.remove('nav-hidden');
        scrollDistance = 0;
        scrollDirection = 0;
      } else if (direction !== 0) {
        if (direction !== scrollDirection) scrollDistance = 0;
        scrollDirection = direction;
        scrollDistance += Math.abs(delta);
        if (scrollDistance >= scrollThreshold) {
          if (direction > 0) sectionNav.classList.add('nav-hidden');
          else sectionNav.classList.remove('nav-hidden');
          scrollDistance = 0;
        }
      }

      lastScrollY = currentY;
      scrollTicking = false;
    });
  }, { passive: true });

  $('historyList').addEventListener('click', e => {
    const button = e.target.closest('[data-month]');
    if (!button) return;
    month.value = button.dataset.month;
    month.dispatchEvent(new Event('change'));
    $('monthTitle').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  loadMonth();
  render();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(registration => {
      // Vérifie immédiatement, puis à chaque retour dans l'application.
      const checkForUpdates = () => registration.update().catch(() => {});
      checkForUpdates();
      window.addEventListener('focus', checkForUpdates);
      // Nouvelle vérification périodique lorsque l'application reste ouverte.
      window.setInterval(checkForUpdates, 60 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForUpdates();
      });

      // Recharge une seule fois lorsqu'une nouvelle version prend le contrôle.
      let refreshing = false;
      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (refreshing) return;
          refreshing = true;
          window.location.reload();
        });
      }
    }).catch(err => console.warn('Hors ligne indisponible :', err));
  }
})();
