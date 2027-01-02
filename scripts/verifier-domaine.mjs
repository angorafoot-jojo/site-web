#!/usr/bin/env node
/* ============================================================
   scripts/verifier-domaine.mjs — où en est levangileduroyaume.com ?

   À lancer avant, pendant et après le changement de domaine
   (marche à suivre : BASCULE_DOMAINE.md). Il lit, il ne modifie rien.

   Deux parties. Les e-mails et la radio ne doivent JAMAIS changer : un
   écart donne ❌ et le code de sortie 1. Le site, lui, passe de
   « pas encore » à ✅ une fois le changement fait.

   USAGE   node scripts/verifier-domaine.mjs
   ============================================================ */

import { Resolver } from 'node:dns/promises';

const DOMAINE = 'levangileduroyaume.com';
const HOSTGATOR = '216.172.184.159';          // e-mails (et ancien site)
const RADIO = '159.65.250.190';               // AzuraCast
const GITHUB = ['185.199.108.153', '185.199.109.153', '185.199.110.153', '185.199.111.153'];

const dns = new Resolver({ timeout: 5000, tries: 2 });
dns.setServers(['1.1.1.1', '8.8.8.8']);

const a = (nom) => dns.resolve4(nom).then((l) => l.sort(), () => []);
const page = (url, options = {}) =>
  fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000), ...options })
    .then(async (r) => ({ code: r.status, vers: r.headers.get('location') || '', texte: await r.text() }))
    .catch((e) => ({ code: 0, vers: '', texte: '', erreur: e.cause?.code || e.name }));

const lu = (r) => (r.code ? `${r.code}${r.vers ? ' vers ' + r.vers : ''}` : `échec (${r.erreur})`);

/* Chaque contrôle rend [réussi, ce qui a été lu]. */
const FIXES = {
  'E-mails : le courrier va chez HostGator': async () => {
    const mx = await dns.resolveMx(DOMAINE).catch(() => []);
    const ip = await a('mail.' + DOMAINE);
    const nom = mx.map((m) => m.exchange).join(', ');
    return [nom === 'mail.' + DOMAINE && ip.join() === HOSTGATOR, `${nom || 'rien'} (${ip})`];
  },
  'E-mails : adresse autorisée à envoyer (SPF)': async () => {
    const t = (await dns.resolveTxt(DOMAINE).catch(() => [])).map((x) => x.join('')).filter((x) => x.startsWith('v=spf1'));
    return [t.length === 1 && / mx /.test(t[0]), t.join(' + ') || 'rien'];
  },
  'E-mails : webmail, cpanel et ftp': async () => {
    const l = await Promise.all(['webmail', 'cpanel', 'ftp'].map((n) => a(`${n}.${DOMAINE}`)));
    return [l.every((x) => x.join() === HOSTGATOR), l.map((x) => x.join('+') || 'rien').join(' · ')];
  },
  'Radio : adresse du serveur': async () => {
    const ip = await a('parole-prophetique-fm.' + DOMAINE);
    return [ip.join() === RADIO, ip.join() || 'rien'];
  },
  'Radio : à l\'antenne': async () => {
    const r = await page(`https://parole-prophetique-fm.${DOMAINE}/api/nowplaying/evangile_du_royaume`);
    let enLigne = false;
    try { enLigne = JSON.parse(r.texte).is_online === true; } catch { /* réponse illisible : reste faux */ }
    return [enLigne, enLigne ? 'en ligne' : lu(r)];
  },
};

const SITE = {
  'Le domaine mène à GitHub': async () => {
    const ip = await a(DOMAINE);
    return [ip.join() === GITHUB.join(), ip.join() === HOSTGATOR ? 'ancien site' : ip.join(', ') || 'rien'];
  },
  'Le nouveau site s\'affiche en HTTPS': async () => {
    const r = await page(`https://${DOMAINE}/`);
    return [r.code === 200 && r.texte.includes('assets/js/nav.js'), r.texte.includes('wp-content') ? 'ancien site' : lu(r)];
  },
  'http renvoie vers https': async () => {
    const r = await page(`http://${DOMAINE}/radio.html`);
    return [r.code === 301 && r.vers === `https://${DOMAINE}/radio.html`, lu(r)];
  },
  'www renvoie vers le domaine': async () => {
    const r = await page(`https://www.${DOMAINE}/radio.html`);
    return [r.code === 301 && r.vers === `https://${DOMAINE}/radio.html`, lu(r)];
  },
  'Une ancienne adresse mène à la nouvelle page': async () => {
    const r = await page(`https://${DOMAINE}/le-rocher-des-ages/`);
    return [r.code === 200 && r.texte.includes('http-equiv="refresh"'), lu(r)];
  },
  'Une adresse inconnue affiche la page 404 entière': async () => {
    const r = await page(`https://${DOMAINE}/un/lien/perdu`);
    return [r.code === 404 && r.texte.includes('<base href="/">'), lu(r)];
  },
};

async function controler(titre, controles, sinon) {
  const lignes = await Promise.all(Object.entries(controles).map(async ([nom, f]) => [nom, ...(await f())]));
  console.log('\n' + titre);
  for (const [nom, bon, valeur] of lignes) console.log(`  ${bon ? '✅' : sinon}  ${nom} — ${valeur}`);
  return lignes.filter((l) => !l[1]).length;
}

console.log(`Relevé du ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`);
const casses = await controler('Ne doit jamais changer', FIXES, '❌');
const attente = await controler('Le site', SITE, '⏳');
console.log(`\n${casses ? `❌ ${casses} point(s) cassé(s) : voir « Revenir en arrière » dans BASCULE_DOMAINE.md` : '✅ E-mails et radio intacts'}`
  + ` · site : ${attente ? `${attente} point(s) pas encore en place` : 'changement terminé'}`);
process.exit(casses ? 1 : 0);
