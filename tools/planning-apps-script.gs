/**
 * ATP 15 – Propositions de créneaux (Google Apps Script)
 *
 * Installation (5 minutes, une seule fois) :
 * 1. Créer une Google Sheet vide nommée « ATP 15 – Propositions de créneaux ».
 * 2. Menu Extensions > Apps Script. Effacer le contenu et coller tout ce fichier. Enregistrer.
 * 3. Bouton « Déployer » > « Nouveau déploiement » > type « Application Web ».
 *    - Exécuter en tant que : Moi
 *    - Qui a accès : Tout le monde
 *    Autoriser l'accès demandé par Google.
 * 4. Copier l'URL qui se termine par /exec et l'envoyer à Claude (ou la coller dans
 *    planning.js, ligne apiUrl).
 *
 * Chaque proposition ajoute une ligne dans l'onglet « Propositions ».
 * Quand un créneau atteint SEUIL propositions, un e-mail part vers CLUB_EMAIL
 * avec la liste des familles intéressées.
 */
const SEUIL = 4;
const CLUB_EMAIL = 'contact@atp15.com';

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Propositions');
  if (!sh) {
    sh = ss.insertSheet('Propositions');
    sh.appendRow(['Date', 'Créneau', 'Jour', 'Heure', 'Groupe', 'Prénom', 'E-mail', 'Âge']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function rows_() {
  return sheet_().getDataRange().getDisplayValues().slice(1);
}

function counts_() {
  const c = {};
  rows_().forEach(r => { c[r[1]] = (c[r[1]] || 0) + 1; });
  return c;
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return out_({ ok: true, counts: counts_() });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents || '{}');
    const jours = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
    const jour = String(d.jour || '');
    const heure = Number(d.heure);
    const groupe = String(d.groupe || '').slice(0, 20);
    const nom = String(d.nom || '').trim().slice(0, 60);
    const email = String(d.email || '').trim().toLowerCase().slice(0, 120);
    const age = String(d.age || '').slice(0, 12);
    if (jours.indexOf(jour) < 0 || !(heure >= 6 && heure <= 22) || !groupe || !nom ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return out_({ ok: false, error: 'invalide' });
    }
    const cle = jour + '|' + heure + '|' + groupe;
    const rows = rows_();
    const memes = rows.filter(r => r[1] === cle);
    if (memes.some(r => r[6].toLowerCase() === email)) {
      return out_({ ok: true, deja: true, count: memes.length });
    }
    // Texte forcé (') pour que Google Sheets ne transforme pas « 6-7 ans » en date
    sheet_().appendRow([new Date(), "'" + cle, jour, heure + 'h', "'" + groupe, nom, email, "'" + age]);
    const count = memes.length + 1;
    if (count === SEUIL) {
      const liste = memes.concat([[0, cle, jour, heure, groupe, nom, email, age]])
        .map(r => '- ' + r[5] + ' <' + r[6] + '> (' + r[7] + ')').join('\n');
      MailApp.sendEmail(CLUB_EMAIL,
        'Créneau à ouvrir : ' + jour + ' ' + heure + 'h (' + groupe + ')',
        SEUIL + ' familles sont intéressées par le créneau ' + jour + ' ' + heure + 'h–' + (heure + 1) +
        'h pour les ' + groupe + ' :\n\n' + liste + '\n\nPensez à les recontacter pour confirmer l\'ouverture.');
    }
    return out_({ ok: true, count: count });
  } finally {
    lock.releaseLock();
  }
}
