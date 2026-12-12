(() => {
  const top = document.querySelector('.top');
  const burger = document.querySelector('.burger');
  const menu = document.getElementById('menu');
  const y = document.getElementById('y');
  if (y) y.textContent = new Date().getFullYear();

  // En-tête : bordure au défilement
  const onScroll = () => top.classList.toggle('is-scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Menu mobile
  const closeMenu = () => { menu.classList.remove('is-open'); burger.setAttribute('aria-expanded', 'false'); };
  burger.addEventListener('click', () => {
    const open = menu.classList.toggle('is-open');
    burger.setAttribute('aria-expanded', String(open));
  });
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

  // Apparition au défilement
  const items = document.querySelectorAll('.club__pic, .club__txt, .course, .stage > *, .gallery .photo, .access > *, .qa, .contact > *');
  items.forEach(el => el.classList.add('reveal'));
  // Cascade : les éléments voisins arrivent l'un après l'autre
  items.forEach(el => {
    const sib = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
    el.style.setProperty('--rd', `${Math.min(sib.indexOf(el), 5) * 0.09}s`);
  });
  // Titres : un trait jaune balle se dessine sous le texte
  const heads = document.querySelectorAll('main h2');
  heads.forEach(h => h.classList.add('draw'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
    }), { threshold: 0.12 });
    items.forEach(el => io.observe(el));
    heads.forEach(el => io.observe(el));
  } else [...items, ...heads].forEach(el => el.classList.add('is-in'));

  // Retire l'écran d'accueil une fois joué
  const intro = document.querySelector('.intro');
  if (intro) intro.addEventListener('animationend', e => { if (e.animationName === 'courtDive') intro.remove(); });

  // Liens « S'inscrire / Réserver » : présélectionne la formule
  const form = document.getElementById('form');
  document.querySelectorAll('[data-formule]').forEach(a => a.addEventListener('click', () => {
    form.formule.value = a.dataset.formule;
  }));

  // Formulaire : ouvre l'e-mail prérempli
  const msg = form.querySelector('.form__msg');
  form.addEventListener('submit', e => {
    e.preventDefault();
    let ok = true;
    ['nom', 'email'].forEach(n => {
      const f = form[n];
      const bad = !f.value.trim() || (n === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value.trim()));
      f.classList.toggle('invalid', bad);
      if (bad) ok = false;
    });
    if (!ok) { msg.textContent = 'Merci d’indiquer votre nom et une adresse e-mail valide.'; return; }
    const d = Object.fromEntries(new FormData(form));
    const subject = `${d.formule} – ${d.nom}`;
    const body = [`Nom : ${d.nom}`, `E-mail : ${d.email}`, `Formule : ${d.formule}`, `Joueur : ${d.joueur}`, '', d.message || ''].join('\n');
    window.location.href = `mailto:contact@atp15.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    msg.textContent = 'Votre messagerie s’ouvre avec la demande préremplie : il ne reste qu’à envoyer !';
  });
})();
