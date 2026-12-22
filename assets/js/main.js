/* ============================================================
   L'ÉVANGILE DU ROYAUME — Main JavaScript
   ============================================================ */

// ── Header scroll effect ─────────────────────────────────────
const header = document.querySelector('.site-header');
const onScroll = () => {
  header?.classList.toggle('scrolled', window.scrollY > 60);
};
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// ── Mobile menu ──────────────────────────────────────────────
const hamburger   = document.querySelector('.hamburger');
const mobileMenu  = document.querySelector('.mobile-menu');

/* Un SEUL point de bascule pour le menu mobile.
   Avant, trois endroits modifiaient les classes (clic, clic extérieur,
   et rien pour le clavier) et AUCUN ne touchait aria-expanded : le
   lecteur d'écran lisait « replié » sur un menu ouvert (WCAG 4.1.2).
   Tout passe désormais par cette fonction, l'attribut ne peut plus
   diverger de l'état réel. */
function setMenuMobile(ouvert) {
  if (!hamburger) return;
  hamburger.classList.toggle('open', ouvert);
  mobileMenu?.classList.toggle('open', ouvert);
  hamburger.setAttribute('aria-expanded', String(ouvert));
  hamburger.setAttribute('aria-label', ouvert ? 'Fermer le menu' : 'Ouvrir le menu');
  document.body.style.overflow = ouvert ? 'hidden' : '';
}

hamburger?.addEventListener('click', () => {
  setMenuMobile(!hamburger.classList.contains('open'));
});

// Mobile sub-menus
document.querySelectorAll('.mobile-nav-link[data-sub]').forEach(link => {
  link.addEventListener('click', () => {
    const subId = link.dataset.sub;
    const sub   = document.getElementById(subId);
    if (!sub) return;
    const isOpen = sub.classList.toggle('open');
    /* Ce sont de vrais <button> : Entrée et Espace déclenchent ce clic
       sans code supplémentaire. En <div role="button">, ils ne faisaient
       rien et les sous-menus étaient inatteignables au clavier. */
    link.setAttribute('aria-expanded', String(isOpen));
    const chevron = link.querySelector('.m-chevron');
    if (chevron) chevron.style.transform = isOpen ? 'rotate(180deg)' : '';
  });
});

// Close on outside click
document.addEventListener('click', e => {
  if (mobileMenu?.classList.contains('open') &&
      !mobileMenu.contains(e.target) &&
      !hamburger.contains(e.target)) {
    setMenuMobile(false);
  }
});

/* Escape ferme ce qui est ouvert (CLAUDE.md §8).
   Pour les menus déroulants du bureau, l'ouverture tient au :focus-within :
   retirer le focus les referme, sans état JS à maintenir. */
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (mobileMenu?.classList.contains('open')) {
    setMenuMobile(false);
    hamburger.focus();
    return;
  }
  const actif = document.activeElement;
  if (actif && actif.closest('.nav-item')) actif.blur();
});

// ── Scroll animations (IntersectionObserver) ─────────────────
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.08, rootMargin: '0px 0px -20px 0px' });

document.querySelectorAll('[data-animate]').forEach(el => observer.observe(el));

// Fire immediately for elements already in viewport on load
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    document.querySelectorAll('[data-animate]').forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        el.classList.add('visible');
      }
    });
  });
});

// ── Smooth scroll for anchor links ──────────────────────────
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', e => {
    const target = document.querySelector(link.getAttribute('href'));
    if (target) {
      e.preventDefault();
      const offset = header ? header.offsetHeight + 24 : 0;
      window.scrollTo({ top: target.offsetTop - offset, behavior: 'smooth' });
      /* « Aller au contenu » doit déplacer le FOCUS, pas seulement l'écran :
         preventDefault ayant annulé le saut natif, la tabulation repartait
         sinon du menu — le lien ne servait à rien au clavier. */
      if (link.classList.contains('skip-link')) {
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      }
      setMenuMobile(false);
    }
  });
});
