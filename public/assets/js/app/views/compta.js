/* =====================================================================
   PACIFIC BLUFFS — Comptabilité hebdomadaire
   Droits :
   - Direction + Comptabilité : structure (lignes, semaines, salaires)
   - Cartes membres actives : plus ici, dans l'onglet Topo (topo.js) depuis le 15/11/2026
   - Managers : saisie des montants
   - Gouvernement / Fisc : lecture seule (contrôle fiscal)
   - Employés : pas d'accès (ils voient leurs ventes et leur salaire dans l'onglet Ventes ;
     le serveur ne leur envoie qu'un résumé des semaines, sans les montants)
   Semaines : du lundi au dimanche. Chaque lundi à 6h, la semaine suivante s'ouvre toute seule
   (serveur : ensureWeeks dans api.mjs ; mode local : autoWeeks dans data.js), avec le coffre reporté
   de la semaine d'avant (soldeAuto). Les semaines d'avant restent modifiables.
   Salaires versés : une ligne par personne = commissions des fiches de ventes (automatiques, plafonnées) +
   prime / salaire en plus (direction et comptabilité, sans maximum, option « chaque semaine » reconduite le
   lundi à 6h) ; le tout compté dans la charge « Salaires staff ». Les anciennes lignes libres restent affichées.
   Heures effectuées (semaine 5 et suivantes) : récap des pointages de Présences sous les salaires.
   ===================================================================== */

let currentWeekId = null;
let weekFollow = true; // on suit la semaine en cours (passe toute seule à la nouvelle le lundi à 6h)
function weekById(id) { return DB.accountingWeeks.find((w) => w.id === id); }
/* Semaine choisie à la main : on y reste (sauf si c'est la semaine en cours, qu'on continue de suivre) */
function pickWeek(id) { currentWeekId = id; const live = liveWeek(); weekFollow = !!live && live.id === id; }

function renderComptabilite() {
  const weeks = [...DB.accountingWeeks].sort((a, b) => a.numero - b.numero);
  const curWeek = liveWeek();
  if (!currentWeekId || !weekById(currentWeekId) || weekFollow) { currentWeekId = curWeek ? curWeek.id : null; weekFollow = true; }
  const week = weekById(currentWeekId);
  const isLive = !!(week && curWeek && week.id === curWeek.id);
  const ended = !!(week && week.dateFin && week.dateFin < serviceDay());
  const editStruct = canEditFinance();
  const canFill = canFillFinance();
  // Ligne « Hébergements » (fiche hospitalité) ajoutée aux semaines créées avant elle, juste sous « Entrées soirées »
  if (week && editStruct && !hasRevenueKind(week, 'hebergement')) {
    const at = week.revenues.findIndex((r) => revenueKind(r) === 'entrees');
    week.revenues.splice(at + 1, 0, { categorie: 'Hébergements', lun: 0, mar: 0, mer: 0, jeu: 0, ven: 0, sam: 0, dim: 0, autre: 0 });
    saveSoon();
  }

  let actions = '';
  if (week && canSeeFinance()) actions += `<button class="btn btn-sm" type="button" onclick="exportWeekCSV('${week.id}')">${icon('download', 'sm')}Export CSV</button><button class="btn btn-sm" type="button" onclick="window.print()">${icon('printer', 'sm')}Imprimer</button>`;
  if (isDirection()) actions += `<button class="btn btn-sm btn-sun" type="button" onclick="openCreateWeekModal()" data-magnetic="0.2">${icon('plus', 'sm')}Nouvelle semaine</button>`;

  const when = !week ? '' : isLive
    ? ` · <b>semaine en cours</b> : la suivante s'ouvre toute seule lundi à 6h.`
    : ended ? ` · semaine terminée, toujours modifiable (les soirées se corrigent aussi dans l'onglet Ventes).` : '';
  let html = pageHead('Comptabilité', week ? `Semaine ${week.numero}` : 'Comptabilité',
    week ? `Du ${fmtDateShort(week.dateDebut)} au ${fmtDateShort(week.dateFin)}${when || '.'} Remplissez les cases, les totaux se calculent automatiquement — comme sur le fichier Excel.` : '', actions);

  html += `<div class="pill-row" role="tablist" aria-label="Semaines comptables">${weeks.map((w) => `<button class="pill plain ${w.id === currentWeekId ? 'is-active' : ''}" type="button" role="tab" aria-selected="${w.id === currentWeekId}" onclick="selectWeek('${w.id}')">S${w.numero}${curWeek && w.id === curWeek.id ? ' · en cours' : w.statutValidation === 'Validé' ? '' : ' •'}</button>`).join('')}</div>`;
  if (!week) return html + emptyState('📊', 'Aucune semaine comptable', 'Créez une première semaine comptable pour commencer.');

  if (!editStruct && canFill) html += `<div class="hint">${icon('sun', 'sm')}<span>Vous pouvez remplir les montants. L'ajout de lignes, la validation et la création d'une semaine restent réservés à la direction et à la comptabilité.</span></div>`;
  if (!canFill) html += `<div class="hint">${icon('eye', 'sm')}<span>Consultation en lecture seule, à titre de contrôle fiscal.</span></div>`;

  const t = weekTotals(week);
  html += `<div class="stats-row stagger">
    ${statTile('Total recettes', 'trend', t.recettes, { money: true })}
    ${statTile('Total charges', 'coins', t.charges, { money: true })}
    ${statTile('Bénéfice net', 'sun', t.benefice, { money: true, tone: t.benefice >= 0 ? 'pos' : 'neg' })}
    ${statTile('Solde du coffre', 'wallet', t.nouveauSolde, { money: true, cls: 'dark', foot: `précédent : ${fmtMoney(soldePrecedentOf(week))}` })}
  </div>`;

  // Graphiques de la semaine
  const perDay = DAY_KEYS.map((d) => week.revenues.reduce((s, r) => s + revCell(week, r, d), 0));
  const autre = week.revenues.reduce((s, r) => s + (Number(r.autre) || 0), 0);
  const dayLabels = autre ? DAY_LABELS.concat('Autre') : DAY_LABELS;
  const dayVals = autre ? perDay.concat(autre) : perDay;
  const bySource = week.revenues.map((r) => ({ l: r.categorie, v: revenueRowTotal(r, week) })).filter((x) => x.v).sort((a, b) => b.v - a.v);
  html += `<div class="grid-2c even stagger">
    <div class="card chart-card"><div class="chart-h"><div><h3>Recettes par jour</h3><p>Toutes sources confondues</p></div></div>
      <div class="chart" id="chDays"></div>${Charts.dataTable(dayLabels, [{ name: 'Recettes', values: dayVals }])}</div>
    <div class="card chart-card"><div class="chart-h"><div><h3>Recettes par source</h3><p>Classées de la plus forte à la plus faible</p></div></div>
      <div id="chSources">${bySource.length ? '' : '<p class="sr-empty">Aucune recette saisie pour cette semaine.</p>'}</div></div>
  </div>`;
  Charts.add((a) => Charts.columns(document.getElementById('chDays'), { labels: dayLabels, series: [{ name: 'Recettes', cls: 's1', values: dayVals }], label: 'Recettes par jour', height: 230 }, a));
  if (bySource.length) Charts.add((a) => Charts.hbars(document.getElementById('chSources'), { labels: bySource.map((x) => x.l), values: bySource.map((x) => x.v) }, a));

  // Revenus (les fiches de ventes de l'onglet Ventes arrivent toutes seules à 6h)
  const tonight = serviceDay();
  const live = tonight >= (week.dateDebut || '') && tonight <= (week.dateFin || '') ? allSales().filter((s) => s.date === tonight) : [];
  html += `<section class="section">${sectionHead('Revenus hebdomadaires', null, `<button class="btn btn-xs" type="button" onclick="openVentesDay(null,null)">${icon('receipt', 'sm')}Fiches de ventes</button>${editStruct ? `<button class="btn btn-xs" type="button" onclick="addRevenueRow('${week.id}')">${icon('plus', 'sm')}Ligne</button>` : ''}`)}
    <p class="field-hint" style="margin:-6px 0 12px">Les cases marquées ${icon('receipt', 'sm')} se remplissent toutes seules avec les fiches de ventes de l'onglet Ventes, chaque matin à 6h ; les dépenses notées sur la fiche Export s'ajoutent à « Approvisionnement bar ».${live.length ? ` Ce soir : <b>${fmtMoney(sumSales(live))}</b> de ventes en cours, ajoutées à 6h.` : ''} Les clients qui ont une carte VIP sont dans l'onglet <button class="link-btn" type="button" onclick="goPage('topo')">Topo</button> ; les récompenses offertes n'entrent pas en comptabilité.</p>
    ${renderRevenueTable(week, editStruct, canFill)}</section>`;
  // Charges
  html += `<section class="section">${sectionHead('Charges &amp; dépenses', null, editStruct ? `<button class="btn btn-xs" type="button" onclick="addExpenseRow('${week.id}')">${icon('plus', 'sm')}Ligne</button>` : '')}${renderExpenseTable(week, editStruct, canFill)}</section>`;
  // Coffre (solde précédent reporté tout seul de la semaine d'avant, ou saisi à la main)
  const prevWeek = previousWeek(week);
  const solde = soldePrecedentOf(week);
  const soldeNote = week.soldeAuto && prevWeek
    ? `<small class="coffre-note">${icon('refresh', 'sm')}Reporté de la semaine ${prevWeek.numero}</small>`
    : (editStruct && prevWeek ? `<button class="link-btn coffre-note" type="button" onclick="resumeSoldeAuto('${week.id}')">Reprendre le solde de la semaine ${prevWeek.numero}</button>` : '');
  html += `<section class="section">${sectionHead('Coffre')}<div class="coffre stagger">
    <div class="card"><span class="lbl">Solde précédent</span>${editStruct ? `<input class="cell-in" type="number" step="0.01" value="${solde}" onchange="updateSoldePrecedent('${week.id}',this.value)" onfocus="this.select()" aria-label="Solde précédent du coffre">` : `<span class="v">${fmtMoney(solde)}</span>`}${soldeNote}</div>
    <div class="card"><span class="lbl">+ Recettes</span><span class="v">${fmtMoney(t.recettes)}</span></div>
    <div class="card"><span class="lbl">− Charges</span><span class="v">${fmtMoney(t.charges)}</span></div>
    <div class="card"><span class="lbl">= Nouveau solde</span><span class="v" style="color:var(--sun-text)">${fmtMoney(t.nouveauSolde)}</span></div>
  </div></section>`;
  // Salaires : commissions des fiches de ventes (automatiques) + primes / salaires en plus (direction, comptabilité)
  html += `<section class="section" id="salSection">${sectionHead('Salaires versés', weekPayRows(week).length + (week.salaries || []).length, editStruct ? `<button class="btn btn-xs btn-sun" type="button" onclick="openPrimeModal('${week.id}')">${icon('plus', 'sm')}Prime / salaire en plus</button>` : '')}
    <p class="field-hint" style="margin:-6px 0 12px">${icon('receipt', 'sm')} <b>Commissions</b> : ajoutées toutes seules depuis les fiches de ventes de l'onglet Ventes (${commissionRule()} ; ${EXPORT_RULE} ; salaire maximum par semaine : ${capRule()} ; ${SURPLUS_RULE}). <b>Prime / salaire en plus</b> : la direction et la comptabilité peuvent ajouter un montant en plus des commissions à n'importe qui, même sans ventes — par exemple un manager qui gère tout l'établissement et n'est pas souvent au bar. La prime n'a pas de maximum ; cochez « chaque semaine » pour un salaire fixe reconduit tout seul le lundi à 6h. Tout est compté dans la charge « Salaires staff ».</p>
    ${renderSalaryTable(week, editStruct)}</section>`;
  // Récap des heures effectuées (pointages de Présences), à côté des salaires — à partir de la semaine 5
  if (showsHoursRecap(week)) {
    const mon = week.dateDebut ? mondayOf(week.dateDebut) : '';
    html += `<section class="section" id="hoursSection">${sectionHead('Heures effectuées', null, navAllowed('presences') ? `<button class="btn btn-xs" type="button" onclick="HOURS_WEEK='${mon}';goPage('presences')">${icon('clock', 'sm')}Présences</button>` : '')}
      ${renderHoursRecap(week)}</section>`;
  }
  // Ventes de la carte
  html += `<section class="section">${sectionHead('Ventes de la carte — récap de la semaine', null, `<span class="badge nodot">${comptaSales(week, 'carte').length ? 'calculé' : 'informatif'}</span>`)}${renderMenuSales(week, canFill)}</section>`;
  // Les cartes membres actives (qui a quelle carte VIP) ne sont plus ici mais dans l'onglet Topo (15/11/2026) ;
  // la recette des cartes vendues reste dans « Cartes membres » ci-dessus.
  // Observations
  html += `<section class="section">${sectionHead('Observations', null, isDirection() ? `<button class="btn btn-xs" type="button" onclick="editObservations('${week.id}')">${icon('edit', 'sm')}Modifier</button>` : '')}
    <div class="card obs">${esc(week.observations) || '<span class="muted">Aucune observation.</span>'}
      ${week.documentSource ? `<div class="obs-src">${icon('file', 'sm')}Document source : <b>${esc(week.documentSource)}</b>${navAllowed('documents') ? `<button class="btn btn-xs" type="button" onclick="goPage('documents')">Documents</button>` : ''}</div>` : ''}
    </div></section>`;
  // Validation
  html += `<section class="section">${sectionHead('Validation')}<div class="card obs">
    ${week.statutValidation === 'Validé'
      ? `<span class="badge good">Validé par la direction</span> <span class="muted">— ${esc(week.valideParId ? userLabel(week.valideParId) : (week.valideParNom || 'Direction'))} · ${fmtDateShort(week.dateValidation)}</span>`
      : `<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">Statut : ${statusBadge('À valider')}${isDirection() ? `<button class="btn btn-sm btn-sun" type="button" onclick="validateWeek('${week.id}')">${icon('check', 'sm')}Valider la comptabilité</button>` : ''}</div>`}
  </div></section>`;
  return html;
}
function selectWeek(id) { pickWeek(id); renderPage(true); }

/* ---------- Tableaux ---------- */
function renderRevenueTable(week, editStruct, canFill) {
  let grand = 0;
  const colTotals = DAY_KEYS.map(() => 0);
  let autreTotal = 0;
  const rows = week.revenues.map((r, i) => {
    const rowTotal = revenueRowTotal(r, week);
    grand += rowTotal;
    DAY_KEYS.forEach((d, k) => { colTotals[k] += revCell(week, r, d); });
    autreTotal += Number(r.autre) || 0;
    const kind = autoKind(week, r);
    const sheet = kind && SALE_TYPES.find((t) => t.id === bucketType(kind));
    // Les jours qui ont des ventes transférées (6h) : montant calculé, non modifiable à la main
    const cell = (d) => {
      const list = kind ? bucketSales(week, kind, d) : [];
      if (list.length) return `<button class="bar-auto" type="button" onclick="openVentesDay('${list[0].date || ''}','${bucketType(kind)}')" title="Total des fiches de ventes, transféré à 6h">${fmtMoney(sumSales(list))}</button>`;
      return canFill ? moneyInput(r[d], `updateRevenueCell('${week.id}',${i},'${d}',this.value)`) : (r[d] ? fmtMoney(r[d]) : '—');
    };
    return `<tr${kind ? ' class="bar-row"' : ''}>
      <td>${editStruct ? textInput(r.categorie, `updateRevenueCell('${week.id}',${i},'categorie',this.value)`, 160) : `<span class="strong">${esc(r.categorie)}</span>`}
        ${sheet ? `<span class="auto-tag" title="Rempli par la ${esc(sheet.long.toLowerCase())}">${icon('receipt', 'sm')}Fiche ${esc(sheet.label)}${kind === 'entrees' ? ' · entrées' : kind === 'hebergement' ? ' · hébergements' : ''}</span>` : ''}</td>
      ${DAY_KEYS.map((d) => `<td class="num">${cell(d)}</td>`).join('')}
      <td class="num">${canFill ? moneyInput(r.autre, `updateRevenueCell('${week.id}',${i},'autre',this.value)`) : (r.autre ? fmtMoney(r.autre) : '—')}</td>
      <td class="num strong">${fmtMoney(rowTotal)}</td>
      ${editStruct ? `<td><button class="icon-btn xs" type="button" onclick="removeRevenueRow('${week.id}',${i})" aria-label="Supprimer la ligne">${icon('x', 'sm')}</button></td>` : ''}
    </tr>`;
  }).join('');
  return `<div class="card table-card"><div class="table-scroll rev-scroll"><table class="tbl"><thead><tr><th>Source</th>${DAY_LABELS.map((l) => `<th class="num">${l}</th>`).join('')}<th class="num">Autre</th><th class="num">Total</th>${editStruct ? '<th></th>' : ''}</tr></thead><tbody>
    ${rows}
    <tr class="total"><td>Total recettes</td>${colTotals.map((v) => `<td class="num">${v ? fmtMoney(v) : '—'}</td>`).join('')}<td class="num">${autreTotal ? fmtMoney(autreTotal) : '—'}</td><td class="num">${fmtMoney(grand)}</td>${editStruct ? '<td></td>' : ''}</tr>
  </tbody></table></div></div>`;
}
function renderExpenseTable(week, editStruct, canFill) {
  let total = 0;
  const rows = week.expenses.map((e, i) => {
    total += expenseValue(week, e);
    // « Salaires staff » : la saisie + les commissions des fiches de ventes + les primes / salaires en plus
    const isSal = isSalaryExpense(week, e);
    const comm = isSal ? weekCommissionTotal(week) : 0;
    const primes = isSal ? weekPrimeTotal(week) : 0;
    // « Approvisionnement bar » : la saisie + les dépenses des exports (fiche Export, à 6h)
    const dep = isSupplyExpense(week, e) ? weekExportDepenses(week) : 0;
    const salAuto = round2(comm + primes);
    // commissions au-delà des salaires maximums : pas comptées en charge, elles restent dans le bénéfice
    const surplus = comm ? weekSurplusTotal(week) : 0;
    const manual = canFill ? moneyInput(e.montant, `updateExpenseCell('${week.id}',${i},'montant',this.value)`) : fmtMoney(Number(e.montant) || 0);
    const tags = [];
    if (salAuto) tags.push(`<span class="auto-tag">${icon('receipt', 'sm')}+ ${[comm ? 'commissions des ventes' : '', primes ? 'primes' : ''].filter(Boolean).join(' et ')}${surplus ? ` · ${fmtMoney(surplus)} au-delà des max restent à la compta` : ''}</span>`);
    if (dep) tags.push(`<span class="auto-tag">${icon('receipt', 'sm')}+ dépenses des exports</span>`);
    const btns = [];
    if (salAuto) btns.push(`<button class="bar-auto" type="button" onclick="document.getElementById('salSection')?.scrollIntoView({behavior:'smooth',block:'start'})" title="${comm ? `Commissions des fiches de ventes : ${esc(fmtMoney(comm))}` : ''}${comm && primes ? ' · ' : ''}${primes ? `Primes et salaires en plus : ${esc(fmtMoney(primes))}` : ''}">+ ${fmtMoney(salAuto)}</button>`);
    if (dep) {
      // ouvre la fiche Export du dernier jour qui a des dépenses
      const day = comptaSales(week, 'export').filter((s) => saleDepense(s) && s.date).map((s) => s.date).sort().pop();
      btns.push(`<button class="bar-auto" type="button" onclick="openVentesDay(${day ? `'${day}'` : 'null'},'export')" title="Dépenses notées sur la fiche Export (transférées à 6h)">+ ${fmtMoney(dep)}</button>`);
    }
    return `<tr${btns.length ? ' class="bar-row"' : ''}>
      <td>${editStruct ? textInput(e.categorie, `updateExpenseCell('${week.id}',${i},'categorie',this.value)`, 190) : `<span class="strong">${esc(e.categorie)}</span>`}${tags.join('')}</td>
      <td class="num">${btns.length ? `<span class="auto-sum">${manual}${btns.join('')}</span>` : manual}</td>
      <td class="wrap-cell">${canFill ? `<input class="cell-in wide" type="text" value="${esc(e.observations || '')}" onchange="updateExpenseCell('${week.id}',${i},'observations',this.value)">` : esc(e.observations || '—')}</td>
      ${editStruct ? `<td><button class="icon-btn xs" type="button" onclick="removeExpenseRow('${week.id}',${i})" aria-label="Supprimer la ligne">${icon('x', 'sm')}</button></td>` : ''}
    </tr>`;
  }).join('');
  return `<div class="card table-card"><div class="table-scroll"><table class="tbl"><thead><tr><th>Poste de dépense</th><th class="num">Montant</th><th>Observations</th>${editStruct ? '<th></th>' : ''}</tr></thead><tbody>
    ${rows}<tr class="total"><td>Total charges</td><td class="num">${fmtMoney(total)}</td><td></td>${editStruct ? '<td></td>' : ''}</tr>
  </tbody></table></div></div>`;
}
/* Détail d'une commission : « Commission 35 % · 5 000 $ de ventes · 1/3 de 3 000 $ d'export · max atteint » */
function commissionDetail(x) {
  return `${x.total - x.export ? `Commission ${esc(x.taux)} · ${fmtMoney(x.total - x.export)} de ventes` : ''}${x.export ? `${x.total - x.export ? ' · ' : ''}${EXPORT_SHARE} de ${fmtMoney(x.export)} d'export` : ''}${x.surplus ? ` · <b>max ${fmtMoney(x.plafond)} atteint</b> : ${fmtMoney(x.surplus)} restent à la compta` : ''}`;
}
function renderSalaryTable(week, editStruct) {
  const list = week.salaries || [];
  const payRows = weekPayRows(week);
  const pay = week.commissionPay || {};
  const totComm = round2(payRows.reduce((s, x) => s + x.commission, 0));
  const totPrime = round2(payRows.reduce((s, x) => s + x.prime, 0));
  const totFree = list.reduce((s, x) => s + (Number(x.montant) || 0), 0);
  const total = round2(totComm + totPrime + totFree);
  // Une ligne par personne : commission (fiches de ventes, automatique) + prime / salaire en plus
  const autoRows = payRows.map((x) => {
    const p = pay[x.userId] || {};
    const u = findUser(x.userId);
    const motif = x.prime ? `<span class="prime-tag${p.primeFixe ? ' fixe' : ''}">${icon(p.primeFixe ? 'refresh' : 'star', 'sm')}${esc(p.primeMotif || 'Prime')}${p.primeFixe ? ' · chaque semaine' : ''}</span>` : '';
    const primeCell = editStruct
      ? `<button class="prime-btn${x.prime ? ' has' : ''}" type="button" onclick="openPrimeModal('${week.id}','${x.userId}')" aria-label="${x.prime ? 'Modifier la prime' : 'Ajouter une prime'} de ${esc(userLabel(x.userId))}">${x.prime ? '+ ' + fmtMoney(x.prime) : `${icon('plus', 'sm')}Prime`}</button>`
      : (x.prime ? '+ ' + fmtMoney(x.prime) : '—');
    return `<tr${x.comm ? ' class="bar-row"' : ''}>
    <td><span class="strong">${esc(userLabel(x.userId))}</span>${u ? `<small class="muted sal-role">${esc(roleLabel(u))}</small>` : ''}</td>
    <td>${x.comm ? `${commissionDetail(x.comm)}<span class="auto-tag">${icon('receipt', 'sm')}Fiches de ventes</span>` : '<span class="muted">Pas de ventes cette semaine</span>'}${motif}</td>
    <td class="num">${x.comm ? fmtMoney(x.commission) : '—'}</td>
    <td class="num">${primeCell}</td>
    <td class="num strong">${fmtMoney(x.salaire)}</td>
    <td>${editStruct ? `<input class="cell-in" type="date" value="${esc(p.dateVersement || '')}" onchange="updateCommissionPay('${week.id}','${x.userId}','dateVersement',this.value)">` : (p.dateVersement ? fmtDateShort(p.dateVersement) : 'Non renseigné')}</td>
    <td>${editStruct ? `<input class="tick" type="checkbox" ${p.valide ? 'checked' : ''} onchange="updateCommissionPay('${week.id}','${x.userId}','valide',this.checked)" aria-label="Salaire validé">` : statusBadge(p.valide ? 'Validé' : 'À valider')}</td>
    ${editStruct ? `<td>${x.prime ? `<button class="icon-btn xs" type="button" onclick="removePrime('${week.id}','${x.userId}')" aria-label="Retirer la prime" title="Retirer la prime">${icon('x', 'sm')}</button>` : ''}</td>` : ''}
  </tr>`;
  }).join('');
  // Anciennes lignes libres (avant les primes du 23/11/2026) : gardées telles quelles
  const rows = autoRows + list.map((s, i) => `<tr>
    <td>${editStruct ? textInput(s.nom, `updateSalaryCell('${week.id}',${i},'nom',this.value)`, 170) : `<span class="strong">${esc(s.nom)}</span>`}</td>
    <td>${editStruct ? textInput(s.poste, `updateSalaryCell('${week.id}',${i},'poste',this.value)`, 170) : esc(s.poste)}<span class="auto-tag muted-tag">Ligne libre</span></td>
    <td class="num">—</td><td class="num">—</td>
    <td class="num">${editStruct ? moneyInput(s.montant, `updateSalaryCell('${week.id}',${i},'montant',this.value)`) : fmtMoney(s.montant)}</td>
    <td>${editStruct ? `<input class="cell-in" type="date" value="${esc(s.dateVersement || '')}" onchange="updateSalaryCell('${week.id}',${i},'dateVersement',this.value)">` : (s.dateVersement ? fmtDateShort(s.dateVersement) : 'Non renseigné')}</td>
    <td>${editStruct ? `<input class="tick" type="checkbox" ${s.valide ? 'checked' : ''} onchange="updateSalaryCell('${week.id}',${i},'valide',this.checked)" aria-label="Salaire validé">` : statusBadge(s.valide ? 'Validé' : 'À valider')}</td>
    ${editStruct ? `<td><button class="icon-btn xs" type="button" onclick="removeSalaryRow('${week.id}',${i})" aria-label="Supprimer la ligne">${icon('x', 'sm')}</button></td>` : ''}
  </tr>`).join('');
  return `<div class="card table-card"><div class="table-scroll"><table class="tbl sal-tbl"><thead><tr><th>Nom</th><th>Détail</th><th class="num">Commissions</th><th class="num">Prime / en plus</th><th class="num">Salaire</th><th>Date de versement</th><th>Validé</th>${editStruct ? '<th></th>' : ''}</tr></thead><tbody>
    ${rows || `<tr><td colspan="${editStruct ? 8 : 7}" class="muted">Aucun salaire cette semaine.${editStruct ? ' Les commissions arrivent toutes seules avec les fiches de ventes ; « Prime / salaire en plus » pour payer quelqu\'un en plus.' : ''}</td></tr>`}
    <tr class="total"><td>Total salaires</td><td></td><td class="num">${fmtMoney(totComm)}</td><td class="num">${totPrime ? '+ ' + fmtMoney(totPrime) : '—'}</td><td class="num">${fmtMoney(total)}</td><td></td><td></td>${editStruct ? '<td></td>' : ''}</tr>
  </tbody></table></div></div>`;
}
/* ---------- Récap des heures effectuées (14/12/2026) ----------
   Sous « Salaires versés » : les heures de chacun sur la semaine comptable, d'après les pointages (Présences :
   arrivée et départ notés, absences non comptées ; une soirée compte le jour où elle commence), avec le salaire
   de la semaine (commissions + prime) à côté. Demandé pour la semaine 5 et les suivantes : rien avant. */
const HOURS_RECAP_FROM = 5;
function showsHoursRecap(week) { return !!week && !week.resume && (Number(week.numero) || 0) >= HOURS_RECAP_FROM; }
function accountingDays(week) {
  const out = [];
  if (!week || !week.dateDebut || !week.dateFin) return out;
  for (let d = week.dateDebut; d <= week.dateFin && out.length < 31; d = addDays(d, 1)) out.push(d);
  return out;
}
const dayLabelOf = (iso) => DAY_LABELS[(new Date(iso + 'T12:00:00').getDay() + 6) % 7];
const hoursNum = (m) => hoursDec(m).toFixed(2).replace('.', ',');
/* Une ligne par personne qui a des heures ou un salaire cette semaine */
function weekHoursRecap(week) {
  const days = accountingDays(week);
  const { rows } = hoursOfDays(days);
  const pay = weekPayRows(week);
  const out = rows.map((r) => ({ ...r, salaire: (pay.find((p) => p.userId === r.userId) || {}).salaire || 0 }));
  pay.forEach((p) => { if (!out.some((r) => r.userId === p.userId)) out.push({ userId: p.userId, days: Array(days.length).fill(0), total: 0, services: 0, pending: 0, salaire: p.salaire }); });
  return { days, rows: out.sort((a, b) => b.total - a.total || userLabel(a.userId).localeCompare(userLabel(b.userId))) };
}
function renderHoursRecap(week) {
  const { days, rows } = weekHoursRecap(week);
  if (!days.length) return '<p class="muted" style="font-size:13.5px">Indiquez les dates de la semaine pour voir les heures.</p>';
  const total = rows.reduce((s, r) => s + r.total, 0);
  const pending = rows.reduce((s, r) => s + r.pending, 0);
  const services = rows.reduce((s, r) => s + r.services, 0);
  const sal = rows.reduce((s, r) => s + r.salaire, 0);
  const people = rows.filter((r) => r.total).length;
  const head = `<div class="hr-sum"><span><b>${fmtHours(total)}</b> au total</span><span>${people} personne${people > 1 ? 's' : ''} · ${services} service${services > 1 ? 's' : ''}</span>${pending ? `<span class="badge warn">${pending} service${pending > 1 ? 's' : ''} à valider</span>` : (services ? '<span class="badge good">Tout est validé</span>' : '')}</div>`;
  if (!rows.length) return `<div class="card hours-recap">${head}<p class="muted" style="font-size:13.5px;padding:2px 4px">Aucune heure pointée cette semaine pour l'instant (il faut une heure d'arrivée et une heure de départ dans Présences).</p></div>`;
  return `<div class="card hours-recap">${head}
    <div class="table-scroll"><table class="tbl compact wh-tbl"><thead><tr><th>Nom</th>${days.map((d) => `<th class="num">${dayLabelOf(d)} ${Number(d.slice(8))}</th>`).join('')}<th class="num">Total</th><th class="num">Services</th><th>Validation</th><th class="num">Salaire de la semaine</th></tr></thead><tbody>
      ${rows.map((r) => { const u = findUser(r.userId); return `<tr><td><span class="strong">${esc(userLabel(r.userId))}</span>${u ? `<small class="muted sal-role">${esc(roleLabel(u))}</small>` : ''}</td>${r.days.map((m) => `<td class="num${m ? '' : ' muted'}">${m ? hoursNum(m) : '—'}</td>`).join('')}
        <td class="num strong">${r.total ? fmtHours(r.total) : '—'}</td><td class="num">${r.services || '—'}</td><td>${!r.services ? '<span class="muted">Pas d\'heures</span>' : r.pending ? `<span class="badge warn">${r.pending} à valider</span>` : '<span class="badge good">Validé</span>'}</td>
        <td class="num">${r.salaire ? fmtMoney(r.salaire) : '—'}</td></tr>`; }).join('')}
    </tbody><tfoot><tr><td class="strong">Total</td>${days.map((d, i) => { const m = rows.reduce((s, r) => s + r.days[i], 0); return `<td class="num">${m ? hoursNum(m) : '—'}</td>`; }).join('')}<td class="num strong">${fmtHours(total)}</td><td class="num">${services}</td><td></td><td class="num">${fmtMoney(sal)}</td></tr></tfoot></table></div>
    <p class="field-hint" style="margin-top:10px">D'après les pointages de Présences (arrivée et départ notés ; les absences ne comptent pas). Heures en centièmes : 60 min = 1,00 h (1 h 45 = 1,75 h) ; une soirée compte le jour où elle commence (23 h → 4 h = le jour de 23 h). « Salaire de la semaine » = commissions + prime, comme dans « Salaires versés ».</p></div>`;
}

function renderMenuSales(week, editable) {
  // Semaine avec fiches de ventes : récapitulatif calculé à partir des ventes transférées
  const fiche = comptaSales(week, 'carte');
  if (fiche.length) {
    let grand = 0;
    // catégories de la carte + celles d'anciennes ventes (ex : « Softs » de l'ancienne carte)
    const cats = MENU_CATEGORIES.concat([...new Set(fiche.map((s) => s.categorie).filter((c) => c && !MENU_CATEGORIES.includes(c)))]);
    const cards = cats.map((cat) => {
      const per = new Map();
      fiche.filter((s) => s.categorie === cat).forEach((s) => {
        const it = per.get(s.nom) || { nom: s.nom, prix: s.prix, qty: 0, total: 0 };
        it.qty += Number(s.qty) || 0; it.total += saleTotal(s); per.set(s.nom, it);
      });
      if (!per.size) return '';
      const list = [...per.values()].sort((a, b) => b.qty - a.qty);
      const sub = list.reduce((t, x) => t + x.total, 0);
      grand += sub;
      return `<div class="card ms-card"><div class="ms-head"><b>${CLUB.MENU_ICONS[cat] || ''} ${esc(cat)}</b><span>${fmtMoney(sub)}</span></div>
        ${list.map((x) => `<div class="ms-row"><span>${esc(x.nom)}<small>${fmtMoney(x.prix)}</small></span><span class="tnum">× ${x.qty}</span><span class="ms-sub">${fmtMoney(x.total)}</span></div>`).join('')}</div>`;
    }).join('');
    return `<div class="menu-sales stagger">${cards}</div>
      <p class="field-hint" style="margin-top:12px">Total de la semaine d'après les fiches de ventes de la carte : <b>${fmtMoney(grand)}</b> (déjà reporté jour par jour dans « Bar &amp; boissons »).</p>`;
  }
  if (!week.menuSales) week.menuSales = {};
  let grand = 0;
  const cards = MENU_CATEGORIES.map((cat) => {
    const items = menuItems().filter((m) => m.categorie === cat);
    if (!items.length) return '';
    let sub = 0;
    const rows = items.map((it) => {
      const qty = Number(week.menuSales[it.id]) || 0;
      sub += qty * it.prix;
      return `<div class="ms-row"><span>${esc(it.nom)}<small>${fmtMoney(it.prix)}</small></span>
        ${editable ? `<input class="cell-in qty" type="number" min="0" step="1" value="${qty}" onchange="updateMenuSale('${week.id}','${it.id}',this.value)" onfocus="this.select()" aria-label="Quantité vendue — ${esc(it.nom)}">` : `<span class="tnum">× ${qty}</span>`}
        <span class="ms-sub">${fmtMoney(qty * it.prix)}</span></div>`;
    }).join('');
    grand += sub;
    return `<div class="card ms-card"><div class="ms-head"><b>${CLUB.MENU_ICONS[cat] || ''} ${esc(cat)}</b><span>${fmtMoney(sub)}</span></div>${rows}</div>`;
  }).join('');
  return `<div class="menu-sales stagger">${cards}</div>
    <p class="field-hint" style="margin-top:12px">Chiffre d'affaires implicite du menu détaillé : <b>${fmtMoney(grand)}</b>. Pour que les montants se calculent et se reportent tout seuls, notez plutôt les ventes sur la <b>fiche des ventes de la carte</b> (onglet Ventes) : elles arrivent ici chaque matin à 6h.</p>`;
}

/* ---------- Mises à jour ---------- */
function updateRevenueCell(weekId, idx, field, value) {
  const w = weekById(weekId);
  w.revenues[idx][field] = field === 'categorie' ? value : (Number(value) || 0);
  logActivity('Comptabilité modifiée', `Recette « ${w.revenues[idx].categorie} » — Semaine ${w.numero}`);
  refresh();
}
function updateExpenseCell(weekId, idx, field, value) {
  const w = weekById(weekId);
  w.expenses[idx][field] = field === 'montant' ? (Number(value) || 0) : value;
  logActivity('Comptabilité modifiée', `Charge « ${w.expenses[idx].categorie} » — Semaine ${w.numero}`);
  refresh();
}
function updateSoldePrecedent(weekId, value) {
  const w = weekById(weekId);
  w.soldePrecedent = Number(value) || 0;
  w.soldeAuto = false; // saisi à la main : il ne suit plus la semaine d'avant
  logActivity('Solde précédent modifié', 'Semaine ' + w.numero);
  refresh();
}
/* Revenir au report automatique du solde de la semaine d'avant */
function resumeSoldeAuto(weekId) {
  const w = weekById(weekId);
  if (!w || !canEditFinance()) return;
  w.soldeAuto = true;
  logActivity('Solde précédent modifié', `Semaine ${w.numero} — reporté de la semaine d'avant`);
  toast(`Le solde précédent suit de nouveau la semaine d'avant (${fmtMoney(soldePrecedentOf(w))}).`, 'success');
  refresh();
}
function updateMenuSale(weekId, itemId, value) {
  const w = weekById(weekId);
  if (!w.menuSales) w.menuSales = {};
  w.menuSales[itemId] = Math.max(0, Number(value) || 0);
  saveSoon(); refresh();
}
function updateSalaryCell(weekId, idx, field, value) {
  const w = weekById(weekId);
  w.salaries[idx][field] = field === 'montant' ? (Number(value) || 0) : value;
  logActivity('Salaire modifié', `${w.salaries[idx].nom} — Semaine ${w.numero}`);
  refresh();
}
/* Versement d'une commission (calculée depuis les fiches de ventes) : date et validation */
function updateCommissionPay(weekId, userId, field, value) {
  const w = weekById(weekId);
  if (!w || !canEditFinance()) return;
  w.commissionPay = w.commissionPay || {};
  w.commissionPay[userId] = { ...(w.commissionPay[userId] || {}), [field]: field === 'valide' ? !!value : value };
  logActivity('Salaire modifié', `${userLabel(userId)} (commission) — Semaine ${w.numero}`);
  refresh();
}
/* ---------- Prime / salaire en plus (direction et comptabilité) ---------- */
const PRIME_MOTIFS = ['Salaire fixe — gestion de l\'établissement', 'Prime de soirée', 'Prime exceptionnelle', 'Gestion de l\'équipe', 'Événement privé'];
function primeCandidates() {
  const order = [ROLES.DIRECTION, ROLES.SECRETAIRE, ROLES.MANAGER, ROLES.EMPLOYE];
  return DB.users.filter((u) => u && u.statut === 'Actif' && order.includes(u.role))
    .sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role) || fullName(a).localeCompare(fullName(b)));
}
function openPrimeModal(weekId, userId) {
  const w = weekById(weekId);
  if (!w || !canEditFinance()) return;
  const people = primeCandidates();
  const cur = userId ? findUser(userId) : null;
  if (cur && !people.includes(cur)) people.unshift(cur); // compte désactivé qui avait déjà une prime
  if (!people.length) { toast('Aucun membre du staff actif.', 'error'); return; }
  const first = cur || people.find((u) => u.role === ROLES.MANAGER && !primeOf(w, u.id)) || people[0];
  const p = (w.commissionPay || {})[first.id] || {};
  openModal(userId && primeOf(w, userId) ? 'Modifier la prime' : 'Prime / salaire en plus', `
    <div class="field"><label for="prUser">Pour</label><select class="input" id="prUser" onchange="fillPrimeForm('${w.id}')" ${userId ? 'disabled' : ''}>${people.map((u) => `<option value="${u.id}" ${u.id === first.id ? 'selected' : ''}>${esc(fullName(u))} — ${esc(roleLabel(u))}${primeOf(w, u.id) ? ` (prime : ${esc(fmtMoney(primeOf(w, u.id)))})` : ''}</option>`).join('')}</select></div>
    <div class="grid-2">
      <div class="field"><label for="prAmount">Montant ($)</label><input class="input" id="prAmount" type="number" min="1" step="1" inputmode="decimal" value="${primeOf(w, first.id) || ''}" placeholder="ex : 3000"></div>
      <div class="field"><label for="prMotif">Motif</label><input class="input" id="prMotif" maxlength="80" list="prMotifs" value="${esc(p.primeMotif || '')}" placeholder="ex : gestion de la soirée"><datalist id="prMotifs">${PRIME_MOTIFS.map((m) => `<option value="${esc(m)}"></option>`).join('')}</datalist></div>
    </div>
    <label class="check-row"><input class="tick" type="checkbox" id="prFixe" ${p.primeFixe ? 'checked' : ''}><span><b>Chaque semaine (salaire fixe)</b><small>Reconduite toute seule dans la semaine suivante, le lundi à 6h. Décochez ou retirez la prime pour arrêter.</small></span></label>
    <p class="field-hint">Semaine ${w.numero} (${fmtDateShort(w.dateDebut)} → ${fmtDateShort(w.dateFin)}). La prime s'ajoute aux commissions des fiches de ventes, <b>sans salaire maximum</b>, et compte dans la charge « Salaires staff ». La personne la voit avec son salaire de la semaine.</p>`,
    `<button class="btn btn-sm btn-ghost" type="button" data-close-modal>Annuler</button><button class="btn btn-sm btn-sun" type="button" onclick="savePrime('${w.id}')">Enregistrer</button>`);
  setTimeout(() => { const el = document.getElementById('prAmount'); if (el) el.focus(); }, 60);
}
/* Changement de personne dans la fenêtre : reprend sa prime de la semaine s'il en a une */
function fillPrimeForm(weekId) {
  const w = weekById(weekId);
  const id = document.getElementById('prUser').value;
  const p = (w && w.commissionPay && w.commissionPay[id]) || {};
  document.getElementById('prAmount').value = primeOf(w, id) || '';
  document.getElementById('prMotif').value = p.primeMotif || '';
  document.getElementById('prFixe').checked = !!p.primeFixe;
}
function savePrime(weekId) {
  const w = weekById(weekId);
  if (!w || !canEditFinance()) return;
  const userId = document.getElementById('prUser').value;
  const u = findUser(userId);
  if (!u) { toast('Choisissez la personne.', 'error'); return; }
  const montant = Math.round(Number(document.getElementById('prAmount').value) * 100) / 100;
  if (!(montant > 0 && montant <= PRIME_MAX)) { toast('Indiquez le montant de la prime (en $).', 'error'); document.getElementById('prAmount').focus(); return; }
  const motif = document.getElementById('prMotif').value.trim().slice(0, 80);
  const fixe = document.getElementById('prFixe').checked;
  const old = primeOf(w, userId);
  w.commissionPay = w.commissionPay || {};
  w.commissionPay[userId] = { ...(w.commissionPay[userId] || {}), prime: montant, primeMotif: motif, primeFixe: fixe };
  logActivity(old ? 'Prime modifiée' : 'Prime ajoutée', `${fullName(u)} : ${fmtMoney(montant)}${motif ? ' — ' + motif : ''}${fixe ? ' (chaque semaine)' : ''} — Semaine ${w.numero}`);
  toast(`${old ? 'Prime modifiée' : 'Prime ajoutée'} : ${fullName(u)} + ${fmtMoney(montant)}${fixe ? ', chaque semaine' : ''}.`, 'success');
  closeModal(); refresh();
}
function removePrime(weekId, userId) {
  const w = weekById(weekId);
  if (!w || !canEditFinance() || !primeOf(w, userId)) return;
  const p = w.commissionPay[userId];
  confirmAction(`Retirer la prime de ${esc(userLabel(userId))} (${fmtMoney(primeOf(w, userId))}) pour la semaine ${w.numero} ?${p.primeFixe ? ' Elle ne sera plus reconduite les semaines suivantes.' : ''}`, () => {
    const { prime, primeMotif, primeFixe, ...rest } = w.commissionPay[userId];
    if (Object.keys(rest).length) w.commissionPay[userId] = rest; else delete w.commissionPay[userId];
    logActivity('Prime retirée', `${userLabel(userId)} — Semaine ${w.numero}`);
    toast('Prime retirée.', 'success'); refresh();
  }, 'Retirer');
}
function addRevenueRow(weekId) { weekById(weekId).revenues.push({ categorie: 'Nouvelle catégorie', lun: 0, mar: 0, mer: 0, jeu: 0, ven: 0, sam: 0, dim: 0, autre: 0 }); saveSoon(); refresh(); }
function addExpenseRow(weekId) { weekById(weekId).expenses.push({ categorie: 'Nouveau poste', montant: 0, observations: '' }); saveSoon(); refresh(); }
function removeRow(weekId, key, idx, label) {
  confirmAction(`Supprimer cette ligne (${label}) ?`, () => {
    weekById(weekId)[key].splice(idx, 1);
    saveSoon(); toast('Ligne supprimée.', 'success'); refresh();
  }, 'Supprimer');
}
function removeRevenueRow(w, i) { removeRow(w, 'revenues', i, 'revenu'); }
function removeExpenseRow(w, i) { removeRow(w, 'expenses', i, 'dépense'); }
function removeSalaryRow(w, i) { removeRow(w, 'salaries', i, 'salaire'); }

function openCreateWeekModal() {
  const weeks = [...DB.accountingWeeks].sort((a, b) => a.numero - b.numero);
  const last = weeks[weeks.length - 1];
  const nextNum = Math.max(0, ...DB.accountingWeeks.map((w) => w.numero)) + 1;
  const prev = last ? weekTotals(last).nouveauSolde : 0;
  let start = '', end = '';
  if (last && last.dateFin) {
    const s = new Date(last.dateFin + 'T00:00:00'); s.setDate(s.getDate() + 1);
    const e = new Date(s); e.setDate(e.getDate() + 6);
    start = isoDate(s.getFullYear(), s.getMonth() + 1, s.getDate());
    end = isoDate(e.getFullYear(), e.getMonth() + 1, e.getDate());
  }
  openModal('Nouvelle semaine comptable', `
    <div class="field"><label for="nWkNum">Numéro de semaine</label><input class="input" id="nWkNum" type="number" value="${nextNum}"></div>
    <div class="grid-2">
      <div class="field"><label for="nWkStart">Date de début</label><input class="input" id="nWkStart" type="date" value="${start}"></div>
      <div class="field"><label for="nWkEnd">Date de fin</label><input class="input" id="nWkEnd" type="date" value="${end}"></div>
    </div>
    <div class="field"><label for="nWkPrev">Solde précédent du coffre ($)</label><input class="input" id="nWkPrev" type="number" value="" placeholder="Reporté tout seul : ${esc(fmtMoney(prev))}"></div>
    <p class="field-hint">Les semaines s'ouvrent déjà toutes seules chaque lundi à 6h : créez-en une à la main seulement pour une période particulière. Laissez le solde vide pour qu'il suive la semaine d'avant. Les catégories habituelles de revenus et de charges seront pré-remplies à 0 : il ne restera plus qu'à remplir les cases.</p>`,
    `<button class="btn btn-sm btn-ghost" type="button" data-close-modal>Annuler</button><button class="btn btn-sm btn-sun" type="button" onclick="createWeek()">Créer la semaine</button>`);
}
function createWeek() {
  const numero = Number(document.getElementById('nWkNum').value);
  if (!numero) { toast('Indiquez un numéro de semaine.', 'error'); return; }
  if (DB.accountingWeeks.some((w) => w.numero === numero)) { toast(`La semaine ${numero} existe déjà.`, 'error'); return; }
  const prevRaw = document.getElementById('nWkPrev').value.trim();
  const w = {
    id: uid('wk'), numero, dateDebut: document.getElementById('nWkStart').value, dateFin: document.getElementById('nWkEnd').value,
    soldePrecedent: Number(prevRaw) || 0, soldeAuto: prevRaw === '', statutValidation: 'À valider', valideParId: null, dateValidation: '',
    revenues: defaultRevenueRows(), expenses: defaultExpenseRows(), salaries: [], members: [], menuSales: {}, observations: '', documentSource: '',
    // primes « chaque semaine » (salaires fixes) de la dernière semaine reconduites
    commissionPay: carryPrimes([...DB.accountingWeeks].sort((a, b) => a.numero - b.numero).pop(), DB.users.filter((u) => u.statut === 'Actif').map((u) => u.id)),
  };
  DB.accountingWeeks.push(w);
  pickWeek(w.id);
  logActivity('Comptabilité créée', 'Semaine ' + numero);
  toast('Semaine comptable créée. Remplissez les cases.', 'success'); closeModal(); renderPage(true);
}
function editObservations(weekId) {
  const w = weekById(weekId);
  openModal('Modifier les observations', `<div class="field"><textarea class="input" id="obsTxt" style="min-height:180px" aria-label="Observations">${esc(w.observations)}</textarea></div>`,
    `<button class="btn btn-sm btn-ghost" type="button" data-close-modal>Annuler</button><button class="btn btn-sm btn-sun" type="button" onclick="saveObservations('${weekId}')">Enregistrer</button>`);
}
function saveObservations(weekId) {
  const w = weekById(weekId);
  w.observations = document.getElementById('obsTxt').value;
  logActivity('Comptabilité modifiée', 'Observations — Semaine ' + w.numero);
  toast('Observations enregistrées.', 'success'); closeModal(); refresh();
}
function validateWeek(weekId) {
  confirmAction('Valider la comptabilité de cette semaine ?', () => {
    const w = weekById(weekId);
    w.statutValidation = 'Validé'; w.valideParId = CURRENT_USER.id; w.dateValidation = todayISO();
    logActivity('Comptabilité validée', 'Semaine ' + w.numero);
    toast('Comptabilité validée.', 'success'); refresh();
  }, 'Valider');
}

/* ---------- Export CSV (ouvrable dans Excel / Google Sheets) ---------- */
function exportWeekCSV(weekId) {
  const w = weekById(weekId);
  const t = weekTotals(w);
  const q = (v) => `"${String(v === undefined || v === null ? '' : v).replace(/"/g, '""')}"`;
  const lines = [];
  lines.push([q(`Pacific Bluffs — Comptabilité semaine ${w.numero}`), q(`${w.dateDebut} → ${w.dateFin}`)].join(';'));
  lines.push('');
  lines.push(['Source', ...DAY_LABELS, 'Autre', 'Total'].map(q).join(';'));
  w.revenues.forEach((r) => lines.push([q(r.categorie), ...DAY_KEYS.map((d) => revCell(w, r, d)), Number(r.autre) || 0, revenueRowTotal(r, w)].join(';')));
  lines.push([q('TOTAL RECETTES'), '', '', '', '', '', '', '', '', t.recettes].join(';'));
  lines.push('');
  lines.push(['Poste de dépense', 'Montant', 'Observations'].map(q).join(';'));
  w.expenses.forEach((e) => {
    const sal = isSalaryExpense(w, e);
    const comm = sal ? weekCommissionTotal(w) : 0, primes = sal ? weekPrimeTotal(w) : 0;
    const dep = isSupplyExpense(w, e) ? weekExportDepenses(w) : 0;
    const note = [comm ? `${comm} $ de commissions des ventes${weekSurplusTotal(w) ? ` (plafonnées : ${weekSurplusTotal(w)} $ au-delà des salaires maximums restent à la compta)` : ''}` : '', primes ? `${primes} $ de primes et salaires en plus` : '', dep ? `${dep} $ de dépenses des exports` : ''].filter(Boolean).join(' + ');
    lines.push([q(e.categorie), expenseValue(w, e), q((note ? `dont ${note}. ` : '') + (e.observations || ''))].join(';'));
  });
  lines.push([q('TOTAL CHARGES'), t.charges].join(';'));
  lines.push('');
  lines.push([q('Solde précédent'), soldePrecedentOf(w)].join(';'));
  lines.push([q('Bénéfice net'), t.benefice].join(';'));
  lines.push([q('Nouveau solde'), t.nouveauSolde].join(';'));
  lines.push('');
  lines.push(['Salarié', 'Détail', 'Commissions', 'Prime / en plus', 'Motif de la prime', 'Salaire', 'Date de versement', 'Validé'].map(q).join(';'));
  const pay = w.commissionPay || {};
  weekPayRows(w).forEach((x) => {
    const p = pay[x.userId] || {};
    const c = x.comm;
    const detail = c ? `Commission ${c.taux} sur ${c.total - c.export} $ de ventes${c.export ? ` + ${EXPORT_SHARE} de ${c.export} $ d'export` : ''}${c.surplus ? ` (max ${c.plafond} $ atteint : ${c.surplus} $ restent à la compta)` : ''}` : 'Pas de ventes';
    lines.push([q(userLabel(x.userId)), q(detail), x.commission, x.prime, q(x.prime ? (p.primeMotif || 'Prime') + (p.primeFixe ? ' (chaque semaine)' : '') : ''), x.salaire, q(p.dateVersement), q(p.valide ? 'Oui' : 'Non')].join(';'));
  });
  (w.salaries || []).forEach((s) => lines.push([q(s.nom), q(s.poste), '', '', '', Number(s.montant) || 0, q(s.dateVersement), q(s.valide ? 'Oui' : 'Non')].join(';')));
  // récap des heures effectuées (semaine 5 et suivantes)
  if (showsHoursRecap(w)) {
    const hr = weekHoursRecap(w);
    lines.push('');
    lines.push(['Heures effectuées', ...hr.days.map((d) => `${dayLabelOf(d)} ${fmtDateShort(d)}`), 'Total (h)', 'Services', 'À valider', 'Salaire de la semaine'].map(q).join(';'));
    hr.rows.forEach((r) => lines.push([q(userLabel(r.userId)), ...r.days.map((m) => q(hoursNum(m))), q(hoursNum(r.total)), r.services, r.pending, r.salaire].join(';')));
  }
  // la liste des membres (qui a quelle carte VIP) est dans l'onglet Topo ; la recette des cartes reste dans « Cartes membres »
  const fiche = comptaSales(w).sort((a, b) => ((a.date || '') + (a.createdAt || '')).localeCompare((b.date || '') + (b.createdAt || '')));
  if (fiche.length) {
    lines.push('');
    lines.push(['Fiches de ventes — soirée', 'Heure', 'Vendeur', 'Fiche', 'Article', 'Client', 'Quantité', 'Prix', 'Total', 'Dépenses (export)', 'Taux', 'Part'].map(q).join(';'));
    fiche.forEach((s) => lines.push([q(s.date || DAY_LABELS[DAY_KEYS.indexOf(s.day)]), q(s.heure), q(userLabel(s.userId)), q((SALE_TYPES.find((t) => t.id === saleType(s)) || SALE_TYPES[0]).label + (saleType(s) === 'hospitalite' ? ' — ' + hospKind(s) : '')), q(s.nom), q(saleClients(s)), Number(s.qty) || 0, Number(s.prix) || 0, saleTotal(s), saleDepense(s), q(rateLabel(s)), saleCommission(s)].join(';')));
  }
  downloadFile(`pacific-bluffs-compta-semaine-${w.numero}.csv`, '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  logActivity('Export CSV', 'Semaine ' + w.numero);
}
function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
