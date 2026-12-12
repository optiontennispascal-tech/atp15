/* Planning interactif ATP 15
   - Le parent choisit l'âge : les cours de sa tranche d'âge s'allument.
   - Les créneaux libres peuvent être « proposés » : à partir de SEUIL propositions
     pour la même tranche d'âge, le créneau s'affiche comme ouvert.
   Pour modifier le planning : changer la liste COURS ci-dessous. */
(() => {
  const CONFIG = {
    // URL de l'application Google Apps Script (voir tools/planning-apps-script.gs).
    // Vide = mode démo : les propositions restent dans ce navigateur.
    apiUrl: '',
    seuil: 4,
    heures: [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
    jours: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'],
    groupes: [
      { id: '4-5 ans', min: 4, max: 5, nom: 'Mini-tennis' },
      { id: '6-7 ans', min: 6, max: 7, nom: 'Initiation' },
      { id: '8-10 ans', min: 8, max: 10, nom: 'Enfants' },
      { id: '11-13 ans', min: 11, max: 13, nom: 'Pré-ados' },
      { id: '14-17 ans', min: 14, max: 17, nom: 'Ados' },
      { id: 'Adultes', min: 18, max: 120, nom: 'Adultes' },
    ],
    // Cours existants (EXEMPLE à remplacer par les vrais horaires du club)
    cours: [
      { jour: 'Mercredi', h: 13, groupe: '4-5 ans' },
      { jour: 'Mercredi', h: 14, groupe: '6-7 ans' },
      { jour: 'Mercredi', h: 15, groupe: '8-10 ans', complet: true },
      { jour: 'Mercredi', h: 16, groupe: '11-13 ans' },
      { jour: 'Mercredi', h: 17, groupe: '14-17 ans' },
      { jour: 'Samedi', h: 9, groupe: '4-5 ans' },
      { jour: 'Samedi', h: 10, groupe: '6-7 ans' },
      { jour: 'Samedi', h: 11, groupe: '8-10 ans' },
      { jour: 'Samedi', h: 14, groupe: '11-13 ans' },
      { jour: 'Dimanche', h: 10, groupe: 'Adultes' },
      { jour: 'Dimanche', h: 11, groupe: 'Adultes' },
    ],
    // Heures où un nouveau créneau peut être proposé
    proposables: {
      Lundi: [17, 18, 19], Mardi: [17, 18, 19], Mercredi: [9, 10, 11, 12, 18, 19],
      Jeudi: [17, 18, 19], Vendredi: [17, 18, 19], Samedi: [12, 13, 15, 16, 17], Dimanche: [9, 12],
    },
  };

  const root = document.getElementById('planning');
  if (!root) return;
  const grid = root.querySelector('.tt');
  const ageSel = root.querySelector('#age');
  const tabs = root.querySelector('.tt-tabs');
  const info = root.querySelector('.tt-info');
  const demo = root.querySelector('.tt-demo');
  const dlg = document.getElementById('propose');
  const form = dlg.querySelector('form');
  const LS_COUNTS = 'atp15-propositions';
  const LS_MINE = 'atp15-mes-propositions';
  const mq = window.matchMedia('(max-width: 760px)');

  let counts = {};
  let mine = new Set(JSON.parse(localStorage.getItem(LS_MINE) || '[]'));
  let jourMobile = 'Mercredi';
  let current = null;

  const key = (jour, h, g) => `${jour}|${h}|${g}`;
  const groupe = age => CONFIG.groupes.find(g => age >= g.min && age <= g.max);
  const hh = h => `${h}h`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Âges proposés
  for (let a = 4; a <= 17; a++) ageSel.add(new Option(`${a} ans`, a));
  ageSel.add(new Option('Adulte (18 ans et +)', 18));

  if (!CONFIG.apiUrl) demo.hidden = false;

  async function load() {
    if (CONFIG.apiUrl) {
      try {
        const r = await fetch(CONFIG.apiUrl);
        const d = await r.json();
        counts = d.counts || {};
      } catch (e) { counts = {}; }
    } else {
      counts = JSON.parse(localStorage.getItem(LS_COUNTS) || '{}');
    }
    render();
  }

  function render() {
    const age = Number(ageSel.value) || 0;
    const g = age ? groupe(age) : null;
    const jours = mq.matches ? [jourMobile] : CONFIG.jours;
    grid.style.setProperty('--cols', jours.length);
    tabs.hidden = !mq.matches;
    tabs.querySelectorAll('button').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.jour === jourMobile));
      // Point sur les jours qui ont un créneau ouvert pour l'âge choisi
      const j = b.dataset.jour;
      b.classList.toggle('has-open', !!g && (CONFIG.cours.some(c => c.jour === j && c.groupe === g.id && !c.complet)
        || Object.keys(counts).some(k => k.startsWith(j + '|') && k.endsWith('|' + g.id) && counts[k] >= CONFIG.seuil)));
    });

    let html = '<div class="tt-corner"></div>' + jours.map(j => `<div class="tt-day">${j}</div>`).join('');
    // Total des créneaux ouverts pour l'âge choisi, sur toute la semaine
    const ouverts = g ? CONFIG.cours.filter(c => c.groupe === g.id && !c.complet).length
      + Object.keys(counts).filter(k => k.endsWith('|' + g.id) && counts[k] >= CONFIG.seuil
        && !CONFIG.cours.some(c => key(c.jour, c.h, c.groupe) === k)).length : 0;
    CONFIG.heures.forEach(h => {
      html += `<div class="tt-hour">${hh(h)}</div>`;
      jours.forEach(j => {
        const ici = CONFIG.cours.filter(c => c.jour === j && c.h === h);
        let cell = '';
        ici.forEach(c => {
          const gr = CONFIG.groupes.find(x => x.id === c.groupe);
          const autre = g && c.groupe !== g.id;
          cell += `<button type="button" class="slot ${c.complet ? 'slot--full' : 'slot--open'} ${autre ? 'is-other' : ''}" data-act="inscrire" data-jour="${j}" data-h="${h}" data-g="${esc(c.groupe)}" ${c.complet ? 'disabled' : ''}>
            <strong>${esc(c.groupe)}</strong><span>${esc(gr ? gr.nom : '')} · ${hh(h)}–${hh(h + 1)}</span><em>${c.complet ? 'Complet' : 'Ouvert'}</em></button>`;
        });
        const libre = !ici.some(c => g && c.groupe === g.id);
        if ((CONFIG.proposables[j] || []).includes(h) && libre && !ici.length) {
          if (g) {
            const n = counts[key(j, h, g.id)] || 0;
            const deja = mine.has(key(j, h, g.id));
            if (n >= CONFIG.seuil) {
              cell += `<button type="button" class="slot slot--voted" data-act="inscrire" data-jour="${j}" data-h="${h}" data-g="${esc(g.id)}">
                <strong>${esc(g.id)}</strong><span>Ouvert à la demande · ${hh(h)}–${hh(h + 1)}</span><em>${n} familles ✓</em></button>`;
            } else {
              cell += `<button type="button" class="slot slot--propose ${deja ? 'is-mine' : ''}" data-act="proposer" data-jour="${j}" data-h="${h}" data-g="${esc(g.id)}" aria-label="Proposer ${j} ${hh(h)} pour les ${esc(g.id)}, ${n} sur ${CONFIG.seuil}">
                <span class="plus">${deja ? '✓ Proposé' : '+ Proposer'}</span>
                <span class="meter" aria-hidden="true"><i style="width:${(n / CONFIG.seuil) * 100}%"></i></span>
                <small>${n}/${CONFIG.seuil} familles</small></button>`;
            }
          } else {
            cell += '<span class="slot slot--free" title="Choisissez un âge pour proposer ce créneau">libre</span>';
          }
        }
        html += `<div class="tt-cell">${cell}</div>`;
      });
    });
    grid.innerHTML = html;

    if (!g) info.textContent = 'Choisissez l’âge pour voir les créneaux ouverts et proposer ceux qui vous arrangent.';
    else info.innerHTML = ouverts
      ? `<strong>${ouverts} créneau${ouverts > 1 ? 'x' : ''} ouvert${ouverts > 1 ? 's' : ''}</strong> pour les ${esc(g.id)} cette semaine. Un horaire vous arrangerait mieux ? Cliquez sur « + Proposer ».`
      : `Pas encore de créneau ouvert pour les ${esc(g.id)} : proposez celui qui vous arrange, il ouvre dès ${CONFIG.seuil} familles.`;
  }

  // Onglets jours (mobile)
  tabs.innerHTML = CONFIG.jours.map(j => `<button type="button" data-jour="${j}">${j.slice(0, 3)}</button>`).join('');
  tabs.addEventListener('click', e => {
    const b = e.target.closest('button[data-jour]');
    if (b) { jourMobile = b.dataset.jour; render(); }
  });
  mq.addEventListener('change', render);
  ageSel.addEventListener('change', render);

  // Clics sur les créneaux
  grid.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const s = { jour: b.dataset.jour, h: Number(b.dataset.h), groupe: b.dataset.g };
    if (b.dataset.act === 'inscrire') return inscrire(s);
    if (mine.has(key(s.jour, s.h, s.groupe))) return;
    current = s;
    const n = counts[key(s.jour, s.h, s.groupe)] || 0;
    dlg.querySelector('.dlg-slot').textContent = `${s.jour} ${hh(s.h)}–${hh(s.h + 1)} · ${s.groupe}`;
    dlg.querySelector('.dlg-count').textContent = `${n} famille${n > 1 ? 's' : ''} sur ${CONFIG.seuil} déjà intéressée${n > 1 ? 's' : ''}. Encore ${CONFIG.seuil - n} et le créneau ouvre !`;
    form.querySelector('.dlg-msg').textContent = '';
    form.age.value = ageSel.value >= 18 ? 'Adulte' : `${ageSel.value} ans`;
    dlg.showModal();
  });

  function inscrire(s) {
    const f = document.getElementById('form');
    const label = `Créneau ${s.jour} ${hh(s.h)} (${s.groupe})`;
    if (![...f.formule.options].some(o => o.value === label)) f.formule.add(new Option(label, label), 0);
    f.formule.value = label;
    f.joueur.value = s.groupe === 'Adultes' ? 'Adulte' : 'Enfant';
    document.getElementById('contact').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => f.nom.focus({ preventScroll: true }), 600);
  }

  dlg.querySelector('[data-close]').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = form.querySelector('.dlg-msg');
    const nom = form.nom.value.trim();
    const email = form.email.value.trim();
    if (!nom || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = 'Merci d’indiquer votre prénom et un e-mail valide.'; return; }
    const k = key(current.jour, current.h, current.groupe);
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    try {
      let n;
      if (CONFIG.apiUrl) {
        const r = await fetch(CONFIG.apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ jour: current.jour, heure: current.h, groupe: current.groupe, nom, email, age: form.age.value }),
        });
        const d = await r.json();
        if (!d.ok) throw new Error(d.error || 'erreur');
        n = d.count;
      } else {
        n = (counts[k] || 0) + 1;
        localStorage.setItem(LS_COUNTS, JSON.stringify({ ...counts, [k]: n }));
      }
      counts[k] = n;
      mine.add(k);
      localStorage.setItem(LS_MINE, JSON.stringify([...mine]));
      dlg.close();
      form.reset();
      render();
      info.innerHTML = n >= CONFIG.seuil
        ? `<strong>Bravo, le créneau ${esc(current.jour)} ${hh(current.h)} ouvre pour les ${esc(current.groupe)} !</strong> Le club vous contacte pour confirmer.`
        : `<strong>Merci !</strong> Votre proposition est enregistrée (${n}/${CONFIG.seuil}). Partagez le site à d’autres parents pour ouvrir le créneau plus vite.`;
    } catch (err) {
      msg.textContent = 'Oups, la proposition n’a pas pu être envoyée. Réessayez ou écrivez-nous.';
    } finally { btn.disabled = false; }
  });

  load();
})();
