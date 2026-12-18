/* =====================================================================
   PACIFIC BLUFFS — Espace interne : référentiels et jeu initial
   La comptabilité démarre à la semaine 1 (semaine en cours au premier
   lancement) ; les suivantes se créent depuis l'onglet Comptabilité.
   ===================================================================== */

function uid(prefix) { return prefix + '_' + Math.random().toString(36).slice(2, 9); }

const ROLES = { EMPLOYE: 'EMPLOYE', MANAGER: 'MANAGER', SECRETAIRE: 'SECRETAIRE', DIRECTION: 'DIRECTION', GOUVERNEMENT: 'GOUVERNEMENT' };
const ROLE_LABEL = { EMPLOYE: 'Employé', MANAGER: 'Manager', SECRETAIRE: 'Comptabilité', DIRECTION: 'Direction', GOUVERNEMENT: 'Gouvernement / Fisc' };
const ROLE_DESC = {
  EMPLOYE: 'Voir mon planning, déclarer mes présences, noter mes ventes.',
  MANAGER: "Gérer les présences et le planning de l'équipe, consulter les documents.",
  SECRETAIRE: 'Gérer la comptabilité, le planning des soirées et les privatisations.',
  DIRECTION: 'Accès complet à la gestion du Pacific Bluffs.',
  GOUVERNEMENT: 'Contrôle fiscal : consulter la comptabilité, ajouter et consulter les documents.',
};
const ROLE_ORDER = [ROLES.EMPLOYE, ROLES.MANAGER, ROLES.SECRETAIRE, ROLES.GOUVERNEMENT, ROLES.DIRECTION];
/* Sous-rôles (spécialité dans l'équipe) : attribués par la direction seulement.
   Même liste dans netlify/functions/api.mjs (SUB_ROLES), revérifiée par le serveur. */
const SUB_ROLES = {
  MANAGER: ['Sécurité', 'Bar', 'Hospitalité / Loisirs'],
  EMPLOYE: ['Agent de sécurité', 'Barman / Barmaid', "Animateur / Agent d'accueil", 'Agent polyvalent'],
};
function subRolesOf(role) { return SUB_ROLES[role] || []; }
function subRoleOf(u) { return u && subRolesOf(u.role).includes(u.sousRole) ? u.sousRole : ''; }
/* Rôle affiché : « Manager · Bar », « Employé · Barman / Barmaid »… */
function roleLabel(u) { const s = subRoleOf(u); return (ROLE_LABEL[u.role] || '') + (s ? ' · ' + s : ''); }
/* Grades des employés (à côté du sous-rôle, attribués par la direction seulement) : ils fixent la
   commission sur les ventes et le salaire maximum de la semaine ; un employé sans grade touche
   COMMISSION_RATE, plafonné à BASE_CAP. Managers, comptabilité et direction ont un taux fixe (ROLE_RATES)
   et un maximum fixe (ROLE_CAPS ; direction : pas de maximum). Mêmes valeurs dans
   netlify/functions/api.mjs (GRADES, GRADE_CAPS, ROLE_RATES, ROLE_CAPS, BASE_CAP), revérifiées par le serveur. */
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const ROLE_RATES = { [ROLES.MANAGER]: 0.35, [ROLES.SECRETAIRE]: 0.35, [ROLES.DIRECTION]: 0.35 };
const ROLE_CAPS = { [ROLES.MANAGER]: 14000, [ROLES.SECRETAIRE]: 14000 }; // salaire max par semaine ; direction : sans maximum
const ROLE_RATE_NAMES = { [ROLES.MANAGER]: 'les managers', [ROLES.SECRETAIRE]: 'la comptabilité', [ROLES.DIRECTION]: 'la direction' };
function roleRate(role) { return hasOwn(ROLE_RATES, role) ? ROLE_RATES[role] : 0; }
const GRADES = [
  { id: 'Recrue', taux: 0.25, plafond: 10000 },
  { id: 'Non qualifié', taux: 0.25, plafond: 10000 },
  { id: 'Qualifié', taux: 0.35, plafond: 12000 },
];
const BASE_CAP = 10000; // employé sans grade (comme un non qualifié)
const DEFAULT_GRADE = 'Recrue'; // proposé à la création et à la validation d'un compte employé
function hasGrades(role) { return role === ROLES.EMPLOYE; }
function gradeOf(u) { return u && hasGrades(u.role) && GRADES.some((g) => g.id === u.grade) ? u.grade : ''; }
/* Rôle complet : « Employé · Barman / Barmaid · Qualifié » */
function roleLabelFull(u) { const g = gradeOf(u); return roleLabel(u) + (g ? ' · ' + g : ''); }

/* Ordre des onglets (demandé le 10/11/2026) : tableau de bord, mon planning, programme (+ présences),
   ventes, privatisations, comptabilité, la carte, équipe, documents, administration */
const NAV_ITEMS = [
  { key: 'dashboard',      label: 'Tableau de bord', icon: 'grid',        roles: '*' },
  { key: 'planning',       label: 'Mon planning',    icon: 'calendar',    roles: [ROLES.EMPLOYE, ROLES.MANAGER, ROLES.SECRETAIRE, ROLES.DIRECTION] },
  { key: 'programme',      label: 'Programme',       icon: 'mic',         roles: [ROLES.EMPLOYE, ROLES.MANAGER, ROLES.SECRETAIRE, ROLES.DIRECTION] },
  { key: 'presences',      label: 'Présences',       icon: 'checkCircle', roles: [ROLES.MANAGER, ROLES.SECRETAIRE, ROLES.DIRECTION] },
  { key: 'ventes',         label: 'Ventes',          icon: 'receipt',     roles: '*' },
  // topo (15/11/2026) : qui a quoi d'activé (cartes VIP, récompenses), lu par tous, tenu par l'encadrement
  { key: 'topo',           label: 'Topo',            icon: 'gift',        roles: '*' },
  { key: 'privatisations', label: 'Privatisations',  icon: 'party',       roles: [ROLES.MANAGER, ROLES.SECRETAIRE, ROLES.DIRECTION] },
  { key: 'comptabilite',   label: 'Comptabilité',    icon: 'wallet',      roles: [ROLES.MANAGER, ROLES.SECRETAIRE, ROLES.DIRECTION, ROLES.GOUVERNEMENT] },
  { key: 'carte',          label: 'La carte',        icon: 'glass',       roles: [ROLES.EMPLOYE, ROLES.MANAGER, ROLES.SECRETAIRE, ROLES.DIRECTION] },
  { key: 'equipe',         label: 'Équipe',          icon: 'users',       roles: [ROLES.EMPLOYE, ROLES.MANAGER, ROLES.SECRETAIRE, ROLES.DIRECTION, ROLES.GOUVERNEMENT] },
  // documents : manager en lecture seule, fisc et direction ajoutent et consultent (personne d'autre)
  { key: 'documents',      label: 'Documents',       icon: 'folder',      roles: [ROLES.MANAGER, ROLES.GOUVERNEMENT, ROLES.DIRECTION] },
  { key: 'administration', label: 'Administration',  icon: 'settings',    roles: [ROLES.DIRECTION] },
];

const REVENUE_CATS = ['Entrées soirées', 'Hébergements', 'Bar & boissons', 'Service bouteille', 'Cartes membres', 'Événements privés', 'Contrats', 'Gouvernement', 'Export'];
const EXPENSE_CATS = ['Salaires staff', 'Approvisionnement bar', 'Entretien & maintenance', 'Autres dépenses'];
const ACCUEIL_POSTE = "Agent d'accueil / Animateur"; // remplace les danseuses (09/11/2026)
const DEFAULT_POSTES = [ACCUEIL_POSTE, ACCUEIL_POSTE + ' 2', 'Barman', 'Barman 2', 'Agent sécurité', 'Agent sécurité 2', 'Agent sécurité 3'];
const DOC_CATEGORIES = ['COMPTABILITÉ', 'PROGRAMMES', 'ADMINISTRATION', 'CONTRATS', 'AUTRES'];
const DOC_VISUALS = {
  'COMPTABILITÉ':   { emoji: '💰', hue: 160 },
  'PROGRAMMES':     { emoji: '🎤', hue: 330 },
  'ADMINISTRATION': { emoji: '🗂️', hue: 190 },
  'CONTRATS':       { emoji: '✍️', hue: 280 },
  'AUTRES':         { emoji: '📦', hue: 25 },
};
const ATT_STATUTS = ['À confirmer', 'Présent', 'Arrivé', 'Terminé', 'Absent', 'À valider', 'Validé'];
const DAY_KEYS = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];
const DAY_LABELS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

const MENU_CATEGORIES = CLUB.MENU_CATEGORIES;
const RDV_STATUTS = ['Nouvelle', 'En cours', 'Acceptée', 'Refusée', 'Terminée'];
/* Pièces jointes des fiches de l'équipe */
const PIECES = [
  { id: 'permis', label: 'Permis de conduire', icon: '🚗' },
  { id: 'identite', label: "Carte d'identité", icon: '🪪' },
  { id: 'arme', label: "Permis port d'arme", icon: '🔫' },
];
/* Types d'événements du planning et leur couleur par défaut (modifiables : DB.couleurs) */
const EVENT_CATS = [
  { id: 'grand', label: 'Grand événement', color: '#ff4f8b' },
  { id: 'classique', label: 'Soirée classique', color: '#8b84a6' },
  { id: 'reunion', label: 'Réunion', color: '#1fb5c1' },
  { id: 'rdv', label: 'Rendez-vous', color: '#ff8a3d' },
];
function eventCat(ev) { return (ev && ev.categorie) || (ev && ev.nom === 'Soirée classique' ? 'classique' : 'grand'); }
function catLabel(id) { return (EVENT_CATS.find((c) => c.id === id) || EVENT_CATS[0]).label; }
function catColor(id) {
  const custom = DB && Array.isArray(DB.couleurs) ? DB.couleurs.find((c) => c && c.id === id) : null;
  if (custom && /^#[0-9a-f]{6}$/i.test(custom.color)) return custom.color;
  return (EVENT_CATS.find((c) => c.id === id) || EVENT_CATS[0]).color;
}
/* Texte noir ou blanc selon la couleur de fond */
function inkOn(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.62 ? '#1c0b26' : '#ffffff';
}
/* Carte en vigueur : celle modifiée par la direction, sinon la carte par défaut */
function menuItems() { return (DB && Array.isArray(DB.menu) && DB.menu.length) ? CLUB.upgradeMenu(DB.menu) : CLUB.MENU; }
/* Nouvelle carte (club-data.js) : la carte enregistrée est remplacée une fois, à la connexion de la direction
   (en mode local, par n'importe quel compte : les données sont dans le navigateur) */
function upgradeCarte() {
  if (!DB || !Array.isArray(DB.menu) || !DB.menu.length) return;
  const up = CLUB.upgradeMenu(DB.menu);
  if (up === DB.menu || (isShared() && !isDirection())) return;
  DB.menu = up;
  logActivity('Carte mise à jour', 'Nouvelle carte du Pacific Bluffs');
  saveSoon();
}
/* Plus de danseuses : les postes « Danseuse » (« Danseuse 2 »…) deviennent « Agent d'accueil / Animateur »
   dans la liste des postes et dans les soirées à venir ; les soirées passées gardent leur historique.
   Enregistré à la connexion de la direction (en mode local, de n'importe quel compte), comme upgradeCarte. */
function renamedPoste(p) {
  const m = /^Danseuses?( \d+)?$/i.exec(String(p || '').trim());
  return m ? ACCUEIL_POSTE + (m[1] || '') : p;
}
function upgradePostes() {
  if (!DB || !Array.isArray(DB.postes) || (isShared() && !isDirection())) return;
  let n = 0;
  const postes = [];
  DB.postes.forEach((p) => { const q = renamedPoste(p); if (q !== p) n++; if (!postes.includes(q)) postes.push(q); });
  const today = todayISO();
  const futurs = new Set();
  DB.events.forEach((ev) => {
    if (!ev || !(ev.date >= today) || !Array.isArray(ev.assignments)) return;
    ev.assignments.forEach((a) => { const q = renamedPoste(a && a.poste); if (a && q !== a.poste) { a.poste = q; n++; futurs.add(ev.id); } });
  });
  DB.attendances.forEach((a) => {
    const q = a && futurs.has(a.eventId) ? renamedPoste(a.poste) : null;
    if (q && q !== a.poste) { a.poste = q; n++; }
  });
  if (!n) return;
  DB.postes = postes;
  logActivity('Postes mis à jour', `Danseuse → ${ACCUEIL_POSTE}`);
  saveSoon();
}
/* Cartes membres en vigueur (tarifs et avantages modifiables par la direction dans « La carte ») */
function membershipTiers() { return CLUB.membershipTiers(DB && DB.cartes); }
function cardPrice(key) { const t = membershipTiers().find((x) => x.key === key); return t ? Number(t.prix) || 0 : 0; }
/* Nom affiché d'une carte (clé Green / Gold / Platinum, ou ancien texte libre de la comptabilité) */
function tierName(key) {
  const k = String(key || '').toLowerCase();
  const t = membershipTiers().find((x) => x.key.toLowerCase() === k || (k.length >= 4 && x.key.toLowerCase().startsWith(k.slice(0, 4))));
  return t ? t.nom : String(key || '');
}
/* Cocons paradisiaques en vigueur (chambres pour 2 vendues sur la fiche hospitalité) */
function coconsList() { return (DB && Array.isArray(DB.cocons)) ? DB.cocons : CLUB.COCONS; }

/* =====================================================================
   TOPO (onglet « Topo », voir views/topo.js) : qui a quoi d'activé, pour apporter à chaque client
   les services adaptés. Un avantage = un enregistrement de DB.avantages :
   { id, type: 'vip' | 'escapade' | 'sejour' | 'bon' | 'soiree', origine: 'recompense' | 'vente' | 'compta',
     beneficiaire, beneficiaire2 (escapade / séjour : chambre pour 2), carte + duree ('semaine' | 'mois') pour
     une carte VIP, date (obtenu le), dateDebut / dateFin (validité ; séjour, escapade, soirée : date prévue),
     motif, note, utilise, par (compte qui l'a noté), saleId (carte vendue), createdAt }
   - « recompense » : offerte, notée par l'encadrement sur la fiche Récompenses de l'onglet Ventes :
     ni commission, ni recette (rien en comptabilité) ;
   - « vente » : carte VIP vendue sur la fiche Cartes VIP (ajoutée par le serveur, ou ici en mode local) ;
   - « compta » : ancien membre noté en comptabilité, repris une fois (la compta n'affiche plus la liste).
   Tout le staff lit le topo ; managers, comptabilité et direction l'ajoutent, le modifient et le retirent
   (revérifié par le serveur, cleanAvantage dans api.mjs).
   ===================================================================== */
const AV_TYPES = [
  { id: 'vip', label: 'Carte VIP', plural: 'Cartes VIP', emoji: '💳' },
  { id: 'escapade', label: 'Escapade enchantée', plural: 'Escapades enchantées', emoji: '✨' },
  { id: 'sejour', label: 'Séjour paradisiaque', plural: 'Séjours paradisiaques', emoji: '🌴' },
  { id: 'bon', label: 'Bon de réduction 25 %', plural: 'Bons de réduction 25 %', emoji: '🏷️' },
  { id: 'soiree', label: 'Soirée privée', plural: 'Soirées privées', emoji: '🥂' },
];
/* Récompenses proposées sur la fiche Récompenses (carte VIP : 1 mois ou 1 semaine, au choix parmi les 3 cartes) */
const REWARD_CHOICES = [
  { id: 'vip-mois', type: 'vip', duree: 'mois', label: 'Carte VIP — 1 mois' },
  { id: 'vip-semaine', type: 'vip', duree: 'semaine', label: 'Carte VIP — 1 semaine' },
  { id: 'escapade', type: 'escapade', label: 'Escapade enchantée' },
  { id: 'sejour', type: 'sejour', label: 'Séjour paradisiaque' },
  { id: 'bon', type: 'bon', label: 'Bon de réduction 25 %' },
  { id: 'soiree', type: 'soiree', label: 'Soirée privée' },
];
const AV_ORIGINE_LABEL = { recompense: 'Offert', vente: 'Carte achetée', compta: 'Carte notée en compta' };
function avType(id) { return AV_TYPES.find((t) => t.id === id) || AV_TYPES[0]; }
function avDuo(type) { return type === 'escapade' || type === 'sejour'; } // chambre pour 2 : deux noms
/* Le topo se tient par l'encadrement ; tout le monde le lit */
function canEditTopo() { return !!CURRENT_USER && [ROLES.MANAGER, ROLES.SECRETAIRE, ROLES.DIRECTION].includes(CURRENT_USER.role); }
/* « Carte Gold · 1 mois », « Séjour paradisiaque »… */
function avLabel(a) { return a.type === 'vip' ? `Carte ${tierName(a.carte)} · ${a.duree === 'mois' ? '1 mois' : '1 semaine'}` : avType(a.type).label; }
/* Fin d'une carte VIP : 7 jours (comme une carte vendue) ou un mois (du 15/11 au 14/12) */
function vipEnd(start, duree) {
  if (!start) return '';
  if (duree !== 'mois') return shiftISO(start, 6);
  const d = new Date(start + 'T00:00:00');
  const day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + 1);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  d.setDate(d.getDate() - 1);
  return isoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}
/* État d'un avantage à la journée de service en cours :
   'actif' (utilisable maintenant), 'prevu' (à une date à venir), 'utilise', 'expire' */
function avStatus(a, today) {
  today = today || serviceDay();
  if (a.utilise) return 'utilise';
  if (a.dateFin && a.dateFin < today) return 'expire';
  if (a.dateDebut && a.dateDebut > today) return 'prevu';
  if (a.type !== 'vip' && a.dateDebut && !a.dateFin && a.dateDebut < today) return 'expire'; // séjour / soirée passés sans être marqués
  return 'actif';
}
const AV_STATUS = {
  actif: { label: 'Actif', cls: 'good' }, prevu: { label: 'Prévu', cls: 'sun' },
  utilise: { label: 'Utilisé', cls: '' }, expire: { label: 'Expiré', cls: 'bad' },
};
/* Validité lisible : « jusqu'au 21/11/2026 », « le 18/11/2026 », « à utiliser » */
function avWhen(a) {
  if (a.type === 'vip') return a.dateFin ? `du ${fmtDateShort(a.dateDebut)} au ${fmtDateShort(a.dateFin)}` : 'durée non renseignée';
  if (a.dateDebut && a.dateFin && a.dateFin !== a.dateDebut) return `du ${fmtDateShort(a.dateDebut)} au ${fmtDateShort(a.dateFin)}`;
  if (a.dateDebut) return `le ${fmtDateShort(a.dateDebut)}`;
  return a.dateFin ? `à utiliser avant le ${fmtDateShort(a.dateFin)}` : 'à utiliser, sans date limite';
}
function avNames(a) { return a.beneficiaire + (a.beneficiaire2 ? ' & ' + a.beneficiaire2 : ''); }
/* Avantage d'une carte VIP vendue (mode local : en base partagée, c'est le serveur qui l'ajoute) */
function vipAvantageOf(s) {
  return { id: 'av_' + s.id, type: 'vip', origine: 'vente', saleId: s.id, beneficiaire: s.client || 'Client', carte: s.categorie, duree: 'semaine',
    date: s.date, dateDebut: s.date, dateFin: shiftISO(s.date, 6), motif: '', note: '', utilise: false, par: s.userId, createdAt: s.createdAt || new Date().toISOString() };
}
/* Mise à jour du 15/11/2026 en mode local (une seule fois, DB.avV) : cartes VIP déjà vendues et membres notés
   en comptabilité repris dans le topo (en base partagée : upgradeAvantages dans api.mjs) */
const AV_VERSION = 1;
function upgradeAvantages() {
  if (!DB || isShared() || (Number(DB.avV) || 0) >= AV_VERSION) return;
  DB.avantages = DB.avantages || [];
  const have = new Set(DB.avantages.map((x) => x && x.id));
  let n = 0;
  (DB.barSales || []).forEach((s) => {
    if (!s || s.type !== 'carteVip' || have.has('av_' + s.id)) return;
    DB.avantages.push(vipAvantageOf(s)); have.add('av_' + s.id); n++;
  });
  (DB.accountingWeeks || []).forEach((w) => (w.members || []).forEach((m, i) => {
    const id = 'av_m_' + String((m && m.id) || `${w.id}_${i}`).replace(/[^\w-]/g, '').slice(0, 60);
    if (!m || !String(m.nom || '').trim() || have.has(id)) return;
    const t = membershipTiers().find((x) => x.nom === tierName(m.type));
    DB.avantages.push({ id, type: 'vip', origine: 'compta', beneficiaire: String(m.nom).trim().slice(0, 60), carte: t ? t.key : 'Green', duree: 'semaine',
      date: m.dateDebut || w.dateDebut || '', dateDebut: m.dateDebut || '', dateFin: m.dateFin || '', motif: '', note: m.paiement ? 'Paiement : ' + m.paiement : '',
      utilise: false, par: null, createdAt: new Date().toISOString() });
    have.add(id); n++;
  }));
  DB.avV = AV_VERSION;
  if (n) logActivity('Onglet Topo', `${n} carte(s) VIP reprise(s) des ventes et de la comptabilité`);
  saveSoon();
}


function defaultRevenueRows() { return REVENUE_CATS.map((c) => ({ categorie: c, lun: 0, mar: 0, mer: 0, jeu: 0, ven: 0, sam: 0, dim: 0, autre: 0 })); }
function defaultExpenseRows() { return EXPENSE_CATS.map((c) => ({ categorie: c, montant: 0, observations: '' })); }

/* =====================================================================
   FICHES DE VENTES (onglet « Ventes », voir views/ventes.js)
   Une vente = un enregistrement de DB.barSales (nom de collection gardé pour la base) :
   { id, type: 'carte' | 'hospitalite' | 'carteVip' | 'export', date: journée de service (AAAA-MM-JJ), day, userId,
     itemId, nom, categorie, prix, qty, client (carte VIP, hébergement, cocon), client2 (cocon), heure, createdAt }
   Hospitalité : categorie = 'Entrée' (entrées en soirée) ou 'Cocon' (cocon paradisiaque : chambre
   pour 2, prix de la liste DB.cocons, deux noms de clients) ; 'Hébergement' : anciennes ventes seulement.
   Journée de service : de 6h à 6h le lendemain, heure de Paris (comme le serveur). À 6h la
   journée se ferme : ses ventes passent toutes seules dans la comptabilité (cases « Bar &
   boissons », « Entrées soirées », « Hébergements », « Cartes membres ») et dans le dossier salaires.
   Chaque vendeur touche une part de chaque vente : c'est son salaire de la semaine, du lundi 6h au
   lundi 6h suivant (= les journées de service du lundi au dimanche). Part = 35 % pour les managers,
   la comptabilité et la direction (ROLE_RATES), sinon le taux du grade de l'employé (GRADES : 35 %
   qualifié, 25 % non qualifié et recrue), COMMISSION_RATE (25 %) pour un employé sans grade.
   Salaire maximum de la semaine (plafond) : 14 000 $ managers et comptabilité, 12 000 $ employé qualifié,
   10 000 $ non qualifié, recrue et employé sans grade, pas de maximum pour la direction. Au-delà, la
   commission n'est pas versée : le surplus reste dans la compta (il n'entre pas dans la charge
   « Salaires staff »), sans commission.
   Le taux et le plafond sont gardés sur la vente (champs taux et plafond, fixés par le serveur ; plafond 0
   = sans maximum) : un changement de grade ou de rôle compte pour les ventes notées ensuite. Le plafond
   d'une semaine = le plus haut des plafonds de ses ventes. Les anciennes ventes sans taux restent à COMMISSION_RATE.
   Exceptions : l'encadrement (managers, comptabilité, direction) est passé à 45 % puis revenu à 35 %
   (14/11/2026), ventes déjà notées comprises, et les plafonds ont été posés sur les ventes déjà notées
   (une seule fois : upgradeTaux ici en mode local, upgradeRates dans api.mjs en base partagée).
   Exports (23/11/2026) : fiche « Export » ouverte à tout le staff, on note seulement le montant de l'export
   (type 'export', qty 1, prix = montant, categorie 'Export'). Pas de commission : 1/3 du montant va au
   salaire de la semaine (EXPORT_RATE, gardé sur la vente comme un taux, compté dans le salaire maximum),
   le montant entier va dans la ligne « Export » de la compta.
   ===================================================================== */
const SALE_TYPES = [
  { id: 'carte', label: 'Carte', long: 'Fiche des ventes de la carte', emoji: '🍹', compta: 'Bar & boissons' },
  { id: 'hospitalite', label: 'Hospitalité', long: 'Fiche hospitalité', emoji: '🛎️', compta: 'Entrées soirées / Hébergements (cocons)' },
  { id: 'carteVip', label: 'Cartes VIP', long: 'Fiche des ventes de cartes VIP', emoji: '💳', compta: 'Cartes membres' },
  { id: 'export', label: 'Export', long: 'Fiche des exports', emoji: '📦', compta: 'Export' },
];
/* Exports : 1/3 du montant au salaire de la semaine (même valeur que EXPORT_RATE dans api.mjs) */
const EXPORT_RATE = 1 / 3;
const EXPORT_SHARE = '1/3';
const EXPORT_RULE = `exports : ${EXPORT_SHARE} du montant de l'export va au salaire (pas de commission)`;
function isExportSale(s) { return !!s && s.type === 'export'; }
const COMMISSION_RATE = Number(CLUB.COMMISSION_VENTES) || 0.25;
const COMMISSION_PCT = Math.round(COMMISSION_RATE * 100);
const SERVICE_START_HOUR = 6;
const PARIS_FMT = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function shiftISO(iso, n) { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return isoDate(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
function parisNow(d) {
  const p = {};
  PARIS_FMT.formatToParts(d || new Date()).forEach((x) => { p[x.type] = x.value; });
  return { date: `${p.year}-${p.month}-${p.day}`, h: Number(p.hour) % 24, m: Number(p.minute) };
}
/* Journée de service en cours (avant 6h, c'est encore la soirée de la veille) */
function serviceDay(d) { const p = parisNow(d); return p.h < SERVICE_START_HOUR ? shiftISO(p.date, -1) : p.date; }
/* Minutes avant le prochain transfert de 6h */
function minutesToTransfer() {
  const p = parisNow();
  const now = p.h * 60 + p.m, t = SERVICE_START_HOUR * 60;
  return now < t ? t - now : 24 * 60 - now + t;
}
function dayKeyOf(iso) { return DAY_KEYS[(new Date(iso + 'T00:00:00').getDay() + 6) % 7]; }
function mondayOf(iso) { const d = new Date(iso + 'T00:00:00'); return shiftISO(iso, -((d.getDay() + 6) % 7)); }
/* Semaine de salaire : du lundi 6h au lundi 6h suivant (ex : « lun. 09/11 6h → lun. 16/11 6h ») */
function salaryWeekLabel(mon) { const f = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7); return `lun. ${f(mon)} 6h → lun. ${f(shiftISO(mon, 7))} 6h`; }
function saleType(s) { return (s && s.type) || 'carte'; }
function saleDayKey(s) { return s.date ? dayKeyOf(s.date) : s.day; }
function saleTotal(s) { return (Number(s.prix) || 0) * (Number(s.qty) || 0); }
function sumSales(list) { return list.reduce((t, s) => t + saleTotal(s), 0); }
/* Commissions : taux du grade du vendeur, gardé sur chaque vente */
const round2 = (n) => Math.round(n * 100) / 100;
function pctOf(rate) { return Math.round(rate * 100) + ' %'; }
/* Taux d'un vendeur aujourd'hui : rôle (35 % managers, comptabilité, direction), sinon grade de l'employé */
function sellerRate(u) {
  const r = u ? roleRate(u.role) : 0;
  if (r) return r;
  const g = GRADES.find((x) => x.id === gradeOf(u));
  return g ? g.taux : COMMISSION_RATE;
}
/* Salaire maximum de la semaine d'un vendeur aujourd'hui (0 = sans maximum : direction) */
function sellerCap(u) {
  if (!u) return 0;
  if (u.role === ROLES.EMPLOYE) { const g = GRADES.find((x) => x.id === gradeOf(u)); return g ? g.plafond : BASE_CAP; }
  return hasOwn(ROLE_CAPS, u.role) ? ROLE_CAPS[u.role] : 0;
}
function findSeller(userId) { return (DB && DB.users || []).find((u) => u.id === userId); }
function userRate(userId) { return sellerRate(findSeller(userId)); }
function userCap(userId) { return sellerCap(findSeller(userId)); }
function saleRate(s) { if (isExportSale(s)) return EXPORT_RATE; const t = Number(s && s.taux); return t > 0 && t < 1 ? t : COMMISSION_RATE; }
/* Part affichée d'une vente : « 35 % », ou « 1/3 » pour un export */
function rateLabel(s) { return isExportSale(s) ? EXPORT_SHARE : pctOf(saleRate(s)); }
/* Part d'une liste de ventes : « 35 % des ventes + 1/3 des exports » */
function shareText(list, fallback) {
  const ex = list.filter(isExportSale), rest = list.filter((s) => !isExportSale(s));
  const parts = [];
  if (rest.length || !ex.length) parts.push(ratesText(rest, fallback) + ' des ventes');
  if (ex.length) parts.push(EXPORT_SHARE + ' des exports');
  return parts.join(' + ');
}
/* Plafond gardé sur la vente (0 = sans maximum) ; vente plus ancienne que les plafonds : celui du vendeur aujourd'hui */
function saleCap(s) {
  if (s && s.plafond !== undefined && s.plafond !== null && Number.isFinite(Number(s.plafond))) return Math.max(0, Number(s.plafond));
  return userCap(s && s.userId);
}
function saleCommission(s) { return round2(saleTotal(s) * saleRate(s)); }
function commissionOfSales(list) { return round2(list.reduce((t, s) => t + saleTotal(s) * saleRate(s), 0)); }
/* Dépenses d'un export (18/12/2026) : notées avec le montant de l'export, elles vont à 6h dans la charge
   « Approvisionnement bar » de la comptabilité. Le salaire reste 1/3 du montant de l'export. */
function saleDepense(s) { return isExportSale(s) ? round2(Math.max(0, Number(s.depense) || 0)) : 0; }
function sumDepenses(list) { return round2(list.reduce((t, s) => t + saleDepense(s), 0)); }
/* Plafond d'une semaine de ventes d'un vendeur : le plus haut de ses ventes (0 = sans maximum) */
function capOfSales(list) {
  let m = -1;
  for (const s of list) { const c = saleCap(s); if (!c) return 0; m = Math.max(m, c); }
  return m < 0 ? 0 : m;
}
/* Salaire de la semaine d'UN vendeur : commission de ses ventes passées en compta (done) et de la soirée
   en cours (pend), plafonnée. salaire = done + pending ; surplus = ce qui dépasse le plafond (reste à la compta) */
function sellerPay(done, pend) {
  const all = done.concat(pend || []);
  const cap = capOfSales(all);
  const brut = commissionOfSales(all), brutDone = commissionOfSales(done);
  const lim = (x) => (cap ? Math.min(cap, x) : x);
  const salaire = round2(lim(brut)), verse = round2(lim(brutDone));
  return { cap, brut, salaire, done: verse, pending: round2(salaire - verse), surplus: round2(brut - salaire), surplusDone: round2(brutDone - verse) };
}
/* Même calcul pour des ventes de plusieurs vendeurs (une semaine) : chaque vendeur a son plafond */
function payOfSales(done, pend) {
  const ids = [...new Set(done.concat(pend || []).map((s) => s.userId))];
  const tot = { brut: 0, salaire: 0, done: 0, pending: 0, surplus: 0, surplusDone: 0, capped: [] };
  ids.forEach((id) => {
    const p = sellerPay(done.filter((s) => s.userId === id), (pend || []).filter((s) => s.userId === id));
    ['brut', 'salaire', 'done', 'pending', 'surplus', 'surplusDone'].forEach((k) => { tot[k] = round2(tot[k] + p[k]); });
    if (p.surplus > 0) tot.capped.push(id);
  });
  return tot;
}
/* Ventes de la même semaine de salaire (lundi → dimanche) qu'une date, pour un vendeur ou une liste de vendeurs */
function weekSalesOf(date, ids) { const mon = mondayOf(date); return salesInRange(mon, shiftISO(mon, 6)).filter((s) => !ids || ids.includes(s.userId)); }
/* Taux d'une liste de ventes : « 35 % », « 25 à 35 % » (taux mélangés), ou le taux par défaut si elle est vide */
function ratesText(list, fallback) {
  // les exports (1/3, pas une commission) ne comptent pas dans le taux affiché : voir shareText
  const r = [...new Set(list.filter((s) => !isExportSale(s)).map(saleRate))].sort((a, b) => a - b);
  if (!r.length) return typeof fallback === 'string' ? fallback : pctOf(fallback === undefined ? COMMISSION_RATE : fallback);
  return r.length === 1 ? pctOf(r[0]) : `${Math.round(r[0] * 100)} à ${pctOf(r[r.length - 1])}`;
}
/* Fourchette de tous les taux possibles : « 25 à 35 % » (tout le staff, avant la première vente) */
function allRatesRange() { const t = rateGroups().map((x) => x.taux); return `${Math.round(Math.min(...t) * 100)} à ${pctOf(Math.max(...t))}`; }
const joinFr = (list, last) => (list.length > 1 ? list.slice(0, -1).join(', ') + last + list[list.length - 1] : list[0] || '');
/* Taux groupés du plus haut au plus bas : [{ taux, roles: [...], grades: [...] }] */
function rateGroups() {
  const by = new Map();
  const add = (taux, k, v) => { if (!by.has(taux)) by.set(taux, { taux, roles: [], grades: [] }); by.get(taux)[k].push(v); };
  Object.keys(ROLE_RATES).forEach((r) => add(ROLE_RATES[r], 'roles', r));
  GRADES.forEach((g) => add(g.taux, 'grades', g.id));
  const last = (a, b) => (a === 'Recrue') - (b === 'Recrue'); // « non qualifié ou recrue »
  return [...by.values()].map((x) => ({ ...x, grades: x.grades.sort(last) })).sort((a, b) => b.taux - a.taux);
}
const GRADE_NAMES = { 'Qualifié': 'les employés qualifiés', 'Non qualifié': 'les employés non qualifiés', 'Recrue': 'les recrues' };
/* Règle complète : « 35 % pour les managers, la comptabilité, la direction et les employés qualifiés ;
   25 % pour les employés non qualifiés et les recrues » */
function commissionRule() {
  return rateGroups().map((x) => `${pctOf(x.taux)} pour ${joinFr(x.roles.map((r) => ROLE_RATE_NAMES[r]).concat(x.grades.map((g) => GRADE_NAMES[g])), ' et ')}`).join(' ; ');
}
/* Version courte (badges) : « 35 % encadrement et qualifiés · 25 % non qualifiés et recrues » */
function commissionRuleShort() {
  const short = { 'Qualifié': 'qualifiés', 'Non qualifié': 'non qualifiés', 'Recrue': 'recrues' };
  return rateGroups().map((x) => `${pctOf(x.taux)} ${joinFr((x.roles.length ? ['encadrement'] : []).concat(x.grades.map((g) => short[g])), ' et ')}`).join(' · ');
}
/* Salaires maximums : « 14 000 $ pour les managers et la comptabilité, 12 000 $ pour les employés qualifiés,
   10 000 $ pour les employés non qualifiés et les recrues ; pas de maximum pour la direction » */
function capRule() {
  const by = new Map();
  const add = (cap, name) => { if (!by.has(cap)) by.set(cap, []); by.get(cap).push(name); };
  Object.keys(ROLE_CAPS).forEach((r) => add(ROLE_CAPS[r], ROLE_RATE_NAMES[r]));
  GRADES.slice().sort((a, b) => (a.id === 'Recrue') - (b.id === 'Recrue')).forEach((g) => add(g.plafond, GRADE_NAMES[g.id]));
  const free = Object.keys(ROLE_RATES).filter((r) => r !== ROLES.EMPLOYE && !hasOwn(ROLE_CAPS, r)).map((r) => ROLE_RATE_NAMES[r]);
  return [...by].sort((a, b) => b[0] - a[0]).map(([cap, names]) => `${fmtMoney(cap)} pour ${joinFr(names, ' et ')}`).join(', ')
    + (free.length ? ` ; pas de maximum pour ${joinFr(free, ' et ')}` : '');
}
/* Ce que devient le surplus (texte commun) */
const SURPLUS_RULE = 'au-delà, la commission n\'est pas versée : le surplus reste dans la compta, sans commission';
/* « max 12 000 $ » / « sans max » (0 = sans maximum) */
function capShort(c) { return c ? `max ${fmtMoney(c)}` : 'sans max'; }
/* Mise à jour des ventes déjà notées, une seule fois (version 3 du 14/11/2026) : l'encadrement (managers,
   comptabilité, direction) au taux de son rôle (35 %), et le plafond posé sur les ventes qui n'en ont pas.
   Mode local seulement : en base partagée, c'est le serveur (upgradeRates dans api.mjs). */
const TAUX_VERSION = 3;
function upgradeTaux() {
  if (!DB || isShared() || (Number(DB.tauxV) || 0) >= TAUX_VERSION) return;
  const byId = new Map((DB.users || []).map((u) => [u && u.id, u]));
  let n = 0;
  (DB.barSales || []).forEach((s) => {
    if (!s) return;
    const u = byId.get(s.userId);
    const r = u ? roleRate(u.role) : 0;
    if (r && !isExportSale(s) && s.taux !== r) { s.taux = r; n++; }
    if (s.plafond === undefined || s.plafond === null) s.plafond = sellerCap(u);
  });
  DB.tauxV = TAUX_VERSION;
  if (n) logActivity('Commissions mises à jour', `${n} vente(s) de l'encadrement passée(s) à ${pctOf(ROLE_RATES[ROLES.DIRECTION])}`);
  saveSoon();
}
/* Une journée est transférée en comptabilité dès 6h le lendemain (les anciennes ventes sans date le sont) */
function isDayTransferred(date) { return !date || date < serviceDay(); }
function isSaleTransferred(s) { return isDayTransferred(s.date); }
function allSales() { return (DB && DB.barSales) || []; }
function salesInRange(from, to) { return allSales().filter((s) => s.date && s.date >= from && s.date <= to); }
function saleInWeek(s, week) { return s.date ? !!(week.dateDebut && week.dateFin && s.date >= week.dateDebut && s.date <= week.dateFin) : s.weekId === week.id; }
/* Ventes passées en comptabilité pour une semaine (option : type de fiche, jour) */
function comptaSales(week, type, day) {
  return allSales().filter((s) => saleInWeek(s, week) && isSaleTransferred(s) && (!type || saleType(s) === type) && (!day || saleDayKey(s) === day));
}
/* Fiche hospitalité : une entrée en soirée ou un cocon paradisiaque (HOSP_CHOICES, ce qu'on peut noter).
   « Hébergement » n'est plus proposé (09/11/2026) mais reste connu pour les ventes déjà notées. */
const HOSP_KINDS = ['Entrée', 'Hébergement', 'Cocon'];
const HOSP_CHOICES = ['Entrée', 'Cocon'];
const HOSP_TAGS = { 'Entrée': '🎟️ Entrée', 'Hébergement': '🏨 Hébergement', 'Cocon': '🌺 Cocon' };
function hospKind(s) { return s && HOSP_KINDS.includes(s.categorie) ? s.categorie : 'Entrée'; }
/* Noms des clients d'une vente (un cocon en a deux) */
function saleClients(s) { return [s && s.client, s && s.client2].filter(Boolean).join(' & '); }
/* Ligne de revenus alimentée par une fiche (la première ligne de chaque sorte seulement) :
   « Bar & boissons » ← carte · « Entrées soirées » et « Hébergements » ← hospitalité · « Cartes membres » ← cartes VIP */
function revenueKind(r) {
  const c = String((r && r.categorie) || '').toLowerCase();
  if (/bar/.test(c) && /boisson/.test(c)) return 'carte';
  if (/h[ée]bergement/.test(c)) return 'hebergement';
  if (/entr[ée]e/.test(c)) return 'entrees';
  if (/carte/.test(c) && /membre/.test(c)) return 'carteVip';
  if (/export/.test(c)) return 'export';
  return null;
}
function autoKind(week, r) {
  const k = revenueKind(r);
  return k && (week.revenues || []).find((x) => revenueKind(x) === k) === r ? k : null;
}
function hasRevenueKind(week, k) { return (week.revenues || []).some((x) => revenueKind(x) === k); }
/* Case où va une vente : hébergements et cocons → « Hébergements » (ou « Entrées soirées » si la semaine
   n'a pas de ligne « Hébergements ») */
function saleBucket(s, week) {
  const t = saleType(s);
  if (t === 'hospitalite') return hospKind(s) !== 'Entrée' && (!week || hasRevenueKind(week, 'hebergement')) ? 'hebergement' : 'entrees';
  return t;
}
function bucketSales(week, bucket, day) { return comptaSales(week, null, day).filter((s) => saleBucket(s, week) === bucket); }
function bucketType(bucket) { return bucket === 'entrees' || bucket === 'hebergement' ? 'hospitalite' : bucket; }
function revCell(week, r, d) {
  const kind = week && autoKind(week, r);
  if (kind) { const list = bucketSales(week, kind, d); if (list.length) return sumSales(list); }
  return Number(r[d]) || 0;
}
function revenueRowTotal(r, week) { return DAY_KEYS.reduce((a, d) => a + revCell(week, r, d), 0) + (Number(r.autre) || 0); }
/* Salaires : commission de chaque vendeur sur les ventes d'UNE semaine (list = ses ventes passées en compta,
   pend = celles de la soirée en cours, pas encore passées), plafonnée au salaire maximum du vendeur.
   commission = salaire versé (passé en compta) ; brut = commission avant plafond ; surplus = ce qui reste à la compta */
function salesBySeller(list, pend) {
  const map = new Map();
  const row = (id) => map.get(id) || { userId: id, carte: 0, hospitalite: 0, carteVip: 0, export: 0, total: 0, count: 0, list: [], pend: [] };
  list.forEach((s) => {
    const x = row(s.userId);
    const t = saleTotal(s);
    x[saleType(s)] = (x[saleType(s)] || 0) + t; x.total += t; x.count += 1;
    x.list.push(s);
    map.set(s.userId, x);
  });
  (pend || []).forEach((s) => { const x = row(s.userId); x.pend.push(s); map.set(s.userId, x); });
  // taux : « 35 % » (ou « 25 à 35 % » après un changement de grade ou de rôle) ; plafond : 0 = sans maximum
  return [...map.values()].map(({ list: done, pend: p, ...x }) => {
    const pay = sellerPay(done, p);
    return { ...x, commission: pay.done, brut: commissionOfSales(done), surplus: pay.surplusDone, plafond: pay.cap, pay, taux: ratesText(done.concat(p), userRate(x.userId)) };
  }).sort((a, b) => b.total - a.total || b.pay.pending - a.pay.pending);
}
function weekCommissionRows(week) { return salesBySeller(comptaSales(week)); }
/* Charge « Salaires staff » : salaires plafonnés (le surplus des plafonds reste dans la compta) */
function weekCommissionTotal(week) { return round2(weekCommissionRows(week).reduce((t, x) => t + x.commission, 0)); }
function weekSurplusTotal(week) { return round2(weekCommissionRows(week).reduce((t, x) => t + x.surplus, 0)); }
/* ---------- Primes et salaires en plus (23/11/2026) ----------
   En plus des commissions des fiches de ventes, la direction et la comptabilité donnent une prime ou un salaire
   en plus à n'importe quel membre du staff (ex : un manager qui gère tout l'établissement et vend peu au bar).
   Gardée par semaine dans week.commissionPay[userId] (avec le versement) : prime ($), primeMotif, primeFixe
   (reconduite toute seule dans la semaine suivante, le lundi à 6h : salaire fixe). Pas de salaire maximum sur la
   prime (le maximum ne concerne que les commissions) ; comptée dans la charge « Salaires staff ». */
const PRIME_MAX = 1000000;
function primeOf(week, userId) { const p = week && week.commissionPay && week.commissionPay[userId]; const v = Number(p && p.prime) || 0; return v > 0 ? round2(Math.min(v, PRIME_MAX)) : 0; }
function weekPrimeRows(week) {
  const pay = (week && week.commissionPay) || {};
  return Object.keys(pay).filter((id) => primeOf(week, id) > 0)
    .map((id) => ({ userId: id, prime: primeOf(week, id), motif: String(pay[id].primeMotif || ''), fixe: !!pay[id].primeFixe }));
}
function weekPrimeTotal(week) { return round2(weekPrimeRows(week).reduce((t, x) => t + x.prime, 0)); }
/* Salaires de la semaine, une ligne par personne : commission des ventes (plafonnée) + prime */
function weekPayRows(week) {
  const comm = weekCommissionRows(week);
  const rows = comm.map((x) => ({ userId: x.userId, comm: x, commission: x.commission, prime: primeOf(week, x.userId) }));
  weekPrimeRows(week).forEach((p) => { if (!rows.some((r) => r.userId === p.userId)) rows.push({ userId: p.userId, comm: null, commission: 0, prime: p.prime }); });
  return rows.map((r) => ({ ...r, salaire: round2(r.commission + r.prime) }));
}
/* Primes reconduites dans une nouvelle semaine (salaire fixe), seulement pour les comptes encore actifs */
function carryPrimes(prev, activeIds) {
  const out = {};
  const pay = (prev && prev.commissionPay) || {};
  Object.keys(pay).forEach((id) => {
    const p = pay[id];
    if (!p || !p.primeFixe || !(primeOf(prev, id) > 0) || (activeIds && !activeIds.includes(id))) return;
    out[id] = { prime: primeOf(prev, id), primeMotif: String(p.primeMotif || '').slice(0, 80), primeFixe: true };
  });
  return out;
}

/* Charge « Salaires staff » : saisie manuelle + commissions calculées + primes */
function isSalaryExpense(week, e) { return (week.expenses || []).find((x) => /salaire/i.test(x.categorie || '')) === e; }
function salaryAutoTotal(week) { return round2(weekCommissionTotal(week) + weekPrimeTotal(week)); }
/* Charge « Approvisionnement bar » : saisie manuelle + dépenses des exports passés en compta (6h).
   Sans ligne « Approvisionnement », elles vont dans « Autres dépenses » (ou la dernière ligne) pour ne pas se perdre. */
function supplyExpenseRow(week) {
  const list = (week && week.expenses) || [];
  return list.find((x) => /approvisionnement/i.test(x.categorie || '')) || list.find((x) => /autres?\s+d[ée]penses?/i.test(x.categorie || '')) || list[list.length - 1] || null;
}
function isSupplyExpense(week, e) { return !!e && supplyExpenseRow(week) === e; }
function weekExportDepenses(week) { return sumDepenses(comptaSales(week, 'export')); }
function expenseValue(week, e) {
  return (Number(e.montant) || 0) + (isSalaryExpense(week, e) ? salaryAutoTotal(week) : 0) + (isSupplyExpense(week, e) ? weekExportDepenses(week) : 0);
}
function weekTotals(week) {
  const recettes = (week.revenues || []).reduce((s, r) => s + revenueRowTotal(r, week), 0);
  const charges = (week.expenses || []).reduce((s, e) => s + expenseValue(week, e), 0);
  const benefice = recettes - charges;
  const nouveauSolde = soldePrecedentOf(week) + benefice;
  return { recettes, charges, benefice, nouveauSolde };
}
/* Semaine comptable d'avant (numéro précédent) */
function previousWeek(week) {
  const n = Number(week && week.numero) || 0;
  return (DB.accountingWeeks || []).filter((w) => w && w !== week && !w.resume && (Number(w.numero) || 0) < n)
    .sort((a, b) => b.numero - a.numero)[0] || null;
}
/* Solde précédent du coffre : reporté tout seul depuis le nouveau solde de la semaine d'avant (soldeAuto :
   semaines ouvertes automatiquement le lundi à 6h), même si on modifie encore la semaine d'avant ; sinon le
   montant saisi. Calcul gardé le temps d'un affichage (les semaines s'enchaînent). */
let SOLDE_MEMO = null;
function soldePrecedentOf(week) {
  const typed = Number(week && week.soldePrecedent) || 0;
  if (!week || !week.soldeAuto) return typed;
  if (!SOLDE_MEMO) { SOLDE_MEMO = new Map(); setTimeout(() => { SOLDE_MEMO = null; }, 0); }
  if (SOLDE_MEMO.has(week)) return SOLDE_MEMO.get(week);
  SOLDE_MEMO.set(week, typed); // garde-fou
  const prev = previousWeek(week);
  const v = prev ? round2(weekTotals(prev).nouveauSolde) : typed;
  SOLDE_MEMO.set(week, v);
  return v;
}
/* Semaine comptable de la soirée en cours (sinon la dernière) */
function liveWeek() {
  const d = serviceDay();
  const weeks = [...(DB.accountingWeeks || [])].sort((a, b) => a.numero - b.numero);
  return weeks.find((w) => w.dateDebut && w.dateFin && w.dateDebut <= d && d <= w.dateFin) || weeks[weeks.length - 1] || null;
}
/* Semaines à créer pour que la soirée `today` ait sa semaine : du lundi au dimanche, numéro suivant, mêmes
   lignes que la semaine d'avant (à 0), coffre reporté (soldeAuto), primes « chaque semaine » reconduites.
   Même calcul que weeksToCreate dans api.mjs. */
function weeksToCreate(weeks, today, activeIds) {
  const dated = weeks.filter((w) => w && /^\d{4}-\d{2}-\d{2}$/.test(w.dateDebut || '') && /^\d{4}-\d{2}-\d{2}$/.test(w.dateFin || ''));
  if (dated.some((w) => w.dateDebut <= today && today <= w.dateFin)) return [];
  const before = dated.filter((w) => w.dateFin < today).sort((a, b) => a.dateFin.localeCompare(b.dateFin));
  const prev = before[before.length - 1] || null;
  let start = prev ? shiftISO(prev.dateFin, 1) : mondayOf(today);
  const floor = shiftISO(mondayOf(today), -7 * 52);
  if (start < floor) start = floor;
  const later = dated.map((w) => w.dateDebut).filter((d) => d > today).sort()[0];
  const revRows = prev && (prev.revenues || []).length ? prev.revenues.map((r) => String((r && r.categorie) || '').trim()).filter(Boolean) : REVENUE_CATS;
  const expRows = prev && (prev.expenses || []).length ? prev.expenses.map((e) => String((e && e.categorie) || '').trim()).filter(Boolean) : EXPENSE_CATS;
  let num = weeks.reduce((m, w) => Math.max(m, Number(w && w.numero) || 0), 0);
  const primes = carryPrimes(prev, activeIds);
  const out = [];
  while (start <= today && out.length < 60) {
    let end = shiftISO(mondayOf(start), 6);
    if (later && end >= later) end = shiftISO(later, -1);
    out.push({
      id: 'wk_' + start, numero: ++num, dateDebut: start, dateFin: end, soldePrecedent: 0, soldeAuto: true, auto: true,
      statutValidation: 'À valider', valideParId: null, dateValidation: '',
      revenues: revRows.map((c) => ({ categorie: c, lun: 0, mar: 0, mer: 0, jeu: 0, ven: 0, sam: 0, dim: 0, autre: 0 })),
      expenses: expRows.map((c) => ({ categorie: c, montant: 0, observations: '' })),
      salaries: [], members: [], menuSales: {}, observations: '', documentSource: '',
      commissionPay: JSON.parse(JSON.stringify(primes)),
    });
    start = shiftISO(end, 1);
  }
  return out;
}
/* Mode local : chaque lundi à 6h, la nouvelle semaine comptable s'ouvre (à la connexion et pendant que l'espace
   est ouvert). En base partagée, c'est le serveur (ensureWeeks dans api.mjs). Renvoie le nombre de semaines créées. */
function autoWeeks() {
  if (!DB || isShared()) return 0;
  DB.accountingWeeks = DB.accountingWeeks || [];
  const add = weeksToCreate(DB.accountingWeeks, serviceDay(), (DB.users || []).filter((u) => u && u.statut === 'Actif').map((u) => u.id));
  if (!add.length) return 0;
  DB.accountingWeeks.push(...add);
  logActivity('Nouvelle semaine comptable', add.map((w) => `Semaine ${w.numero} (${fmtDateShort(w.dateDebut)} → ${fmtDateShort(w.dateFin)})`).join(', ') + (add.length > 1 ? ' — ouvertes' : ' — ouverte') + ' automatiquement (lundi 6h)');
  saveSoon();
  return add.length;
}
function menuSalesTotal(week) {
  const sales = week.menuSales || {};
  return Object.keys(sales).reduce((sum, id) => {
    const item = menuItems().find((m) => m.id === id);
    return sum + (item ? (Number(sales[id]) || 0) * item.prix : 0);
  }, 0);
}

function daysInMonth(year, month) { return new Date(year, month, 0).getDate(); }
function isoDate(y, m, d) { return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
/* Une soirée classique par jour sans soirée (une réunion ou un rendez-vous n'empêche pas la soirée) ; fromDate : pas avant ce jour */
function buildClassicEvents(year, month, existingEvents, postesList, fromDate) {
  const created = [];
  const isSoiree = (e, date) => e.date === date && !['reunion', 'rdv'].includes(eventCat(e));
  for (let d = 1; d <= daysInMonth(year, month); d++) {
    const date = isoDate(year, month, d);
    if (fromDate && date < fromDate) continue;
    if (existingEvents.some((e) => isSoiree(e, date)) || created.some((e) => e.date === date)) continue;
    created.push({
      id: uid('ev'), nom: 'Soirée classique', categorie: 'classique', date, heureDebut: '23:00', heureFin: '',
      description: 'Soirée classique — générée automatiquement, à modifier ou renommer si besoin.', statut: 'À venir',
      assignments: postesList.map((p) => ({ poste: p, userId: null, heureArriveePrevue: '', heureDepartPrevue: '' })),
    });
  }
  return created;
}

/* Semaine comptable 1 : du lundi au dimanche de la semaine en cours, coffre à 0 */
function firstAccountingWeek(now) {
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
  return {
    id: 'wk1', numero: 1, dateDebut: isoDate(mon.getFullYear(), mon.getMonth() + 1, mon.getDate()), dateFin: isoDate(sun.getFullYear(), sun.getMonth() + 1, sun.getDate()),
    soldePrecedent: 0, statutValidation: 'À valider', valideParId: null, dateValidation: '',
    revenues: defaultRevenueRows(), expenses: defaultExpenseRows(), salaries: [], members: [], menuSales: {}, observations: '', documentSource: '',
  };
}

function seedData() {
  const now = new Date();
  const postes = DEFAULT_POSTES.slice();
  const events = [];
  // Soirées classiques du mois en cours (les mois suivants se remplissent à la connexion de la direction)
  events.push(...buildClassicEvents(now.getFullYear(), now.getMonth() + 1, events, postes, todayISO()));

  return {
    users: [],
    postes,
    events,
    attendances: [],
    accountingWeeks: [firstAccountingWeek(now)],
    documents: [],
    activityLogs: [{ id: 'log1', userId: null, action: 'Création du système', objet: 'Pacific Bluffs — Espace interne', date: todayISO(), heure: nowHM() }],
    notifications: [],
    rdv: [],
    barSales: [],
    joursSansSoiree: [], // jours dont la soirée a été retirée à la main
    avantages: [],       // topo : cartes VIP et récompenses des clients (pas de avV ici : une ancienne sauvegarde doit être reprise)
    menu: JSON.parse(JSON.stringify(CLUB.MENU)),
  };
}
