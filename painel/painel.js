'use strict';
const $ = id => document.getElementById(id);
const fmt = (v, casas = 1) => v.toLocaleString('pt-BR', {minimumFractionDigits: casas, maximumFractionDigits: casas});
const int = v => v.toLocaleString('pt-BR');
const sinal = (v, casas = 1) => (v >= 0 ? '+' : '−') + fmt(Math.abs(v), casas);
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const campo = (valor, rotulo) => `<div class="campo"><dd>${valor}</dd><dt>${rotulo}</dt></div>`;

let D, UFS;
const tela = {medida: 'p14', uf: 'MT', nivel: 'all', prof: null};

// do mais claro ao mais escuro: quanto mais escuro, maior a parcela
const RAMPA = [[214, 221, 247], [84, 100, 204], [16, 28, 107]];
function cor(t) {
  const [a, b, k] = t < .6 ? [RAMPA[0], RAMPA[1], t / .6] : [RAMPA[1], RAMPA[2], (t - .6) / .4];
  return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join(',')})`;
}
const NIVEIS = {
  'Alta': ['alta', 'var(--alta)', 'A IA poderia fazer metade ou mais das tarefas desta profissão.'],
  'Baixa ou média': ['media', 'var(--media)', 'A IA poderia fazer parte das tarefas desta profissão.'],
  'Não exposta': ['nao', 'var(--nao)', 'A IA generativa não executa as tarefas principais desta profissão.'],
};
const nivel = c => c.a >= .5 ? 'Alta' : c.e >= .5 ? 'Baixa ou média' : 'Não exposta';
const rotuloMedida = () => tela.medida === 'p14' ? 'em profissões expostas' : 'em alta exposição';

const SEM_ROTULO = ['DF', 'SE', 'AL', 'PB', 'RN', 'PE', 'ES', 'RJ'];
/* ---------- mapa, ficha do estado e ranking ---------- */
function montaMapa(mapa) {
  const svg = $('mapa');
  svg.setAttribute('viewBox', `0 0 ${mapa.w} ${mapa.h}`);
  for (const uf of Object.keys(mapa.paths).sort((a, b) => (a === 'DF') - (b === 'DF'))) {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', mapa.paths[uf]); p.dataset.uf = uf; p.setAttribute('tabindex', '0'); p.setAttribute('role', 'button');
    svg.appendChild(p);
  }
  for (const uf in mapa.cent) {
    if (SEM_ROTULO.includes(uf)) continue;
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    t.setAttribute('x', mapa.cent[uf][0]); t.setAttribute('y', mapa.cent[uf][1] + 8); t.dataset.r = uf; t.textContent = uf;
    svg.appendChild(t);
  }
  const escolhe = e => { const uf = e.target.dataset?.uf; if (uf && (e.type === 'click' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tela.uf = uf; estado(); } };
  svg.addEventListener('click', escolhe); svg.addEventListener('keydown', escolhe);
  const dica = e => { const uf = e.target.dataset?.uf; $('nota-mapa').textContent = uf ? `${D.ufs[uf].n}: ${fmt(D.ufs[uf][tela.medida])}% ${rotuloMedida()}, ${D.ufs[uf].rank}º de 27.` : 'Toque em um estado para abrir a ficha. Quanto mais escuro, maior a parcela.'; };
  svg.addEventListener('pointerover', dica); svg.addEventListener('focusin', dica); svg.addEventListener('pointerleave', dica);
}
function estado() {
  const m = tela.medida, valores = Object.values(D.ufs).map(x => x[m]), min = Math.min(...valores), max = Math.max(...valores), svg = $('mapa');
  svg.querySelectorAll('path').forEach(p => {
    const x = D.ufs[p.dataset.uf];
    p.setAttribute('fill', cor((x[m] - min) / (max - min))); p.classList.toggle('sel', p.dataset.uf === tela.uf);
    p.setAttribute('aria-label', `${x.n}: ${fmt(x[m])}% ${rotuloMedida()}`); p.setAttribute('aria-pressed', p.dataset.uf === tela.uf);
  });
  svg.appendChild(svg.querySelector(`path[data-uf="${tela.uf}"]`));   // o contorno do estado escolhido fica por cima
  if (tela.uf !== 'DF') svg.appendChild(svg.querySelector('path[data-uf="DF"]'));
  svg.querySelectorAll('text').forEach(t => { t.classList.toggle('claro', (D.ufs[t.dataset.r][m] - min) / (max - min) > .42); svg.appendChild(t); });
  $('leg-min').textContent = fmt(min) + '%'; $('leg-max').textContent = fmt(max) + '%';
  $('leg-barra').style.background = `linear-gradient(90deg,${cor(0)},${cor(.6)},${cor(1)})`;

  const x = D.ufs[tela.uf], escala = Math.max(...Object.values(D.ufs).flatMap(u => [Math.abs(u.dif_setor), Math.abs(u.dif_prof)]));
  const barra = v => `<i style="--e:${v < 0 ? 50 - Math.abs(v) / escala * 50 : 50}%;--l:${Math.abs(v) / escala * 50}%"></i><b>${sinal(v)} p.p.</b>`;
  const maxSetor = x.sec[0].contrib;
  $('ficha').innerHTML = `<header class="cab"><h3>${x.n}</h3><p class="meta">Região ${x.r}. ${x.rank}º entre os 27 estados em exposição.</p></header><div class="corpo">
    <dl class="campos">${campo(fmt(x.p14) + '%', 'em profissões expostas')}${campo(fmt(x.p34) + '%', 'em alta exposição')}${campo(int(x.vinc), 'vínculos formais')}</dl>
    <h4>Por que fica ${fmt(Math.abs(x.dif))} ponto${Math.abs(x.dif) >= 1.95 ? 's' : ''} ${x.dif >= 0 ? 'acima' : 'abaixo'} do Brasil</h4>
    <div class="decomp"><div><span>Pelos setores que o estado tem</span>${barra(x.dif_setor)}</div><div><span>Pelas profissões dentro dos setores</span>${barra(x.dif_prof)}</div></div>
    <h4>Setores que mais somam à exposição</h4>
    <div class="setores">${x.sec.slice(0, 6).map(s => `<div><span>${s.s}</span><i style="width:${s.contrib / maxSetor * 100}%"></i><b>${fmt(s.contrib, 2)}</b></div>`).join('')}</div>
    <p class="nota">Em pontos percentuais do total do estado. Somando todos os setores, chega-se a ${fmt(x.p14)}%.</p></div>`;

  const ordem = Object.keys(D.ufs).sort((a, b) => D.ufs[b][m] - D.ufs[a][m]), topo = Math.max(...valores) * 1.08;
  $('colunas').innerHTML = ordem.map(uf => `<button type="button" data-uf="${uf}" aria-pressed="${uf === tela.uf}" aria-label="${D.ufs[uf].n}: ${fmt(D.ufs[uf][m])}%"><b>${fmt(D.ufs[uf][m])}</b><i style="height:${D.ufs[uf][m] / topo * 100}%;background:${cor((D.ufs[uf][m] - min) / (max - min))}"></i><span>${uf}</span></button>`).join('') +
    `<div class="br" style="bottom:${D.br[m] / topo * 100}%"><em>Brasil ${fmt(D.br[m])}%</em></div>`;
  $('sub-rank').textContent = `Parcela dos vínculos formais ${rotuloMedida()}, em %.`;
  $('regioes').innerHTML = Object.entries(D.regs).sort((a, b) => b[1][m] - a[1][m]).map(([r, v]) => `<span>${r}<b>${fmt(v[m])}%</b></span>`).join('');
}

/* ---------- todas as profissões em círculos ---------- */
const GRUPOS = ['Alta', 'Baixa ou média', 'Não exposta'];
let folhas = [], LARG = 1000;
function montaBolhas() {
  const raiz = d3.hierarchy({children: GRUPOS.map(g => ({g, children: D.cbo.filter(c => nivel(c) === g)}))}).sum(d => d.v || 0).sort((a, b) => b.value - a.value);
  d3.pack().size([1000, 1000]).padding(d => d.depth ? 1.4 : 22)(raiz);
  folhas = raiz.leaves();
  const g0 = raiz.children, x0 = Math.min(...g0.map(g => g.x - g.r)) - 12, x1 = Math.max(...g0.map(g => g.x + g.r)) + 12, y0 = Math.min(...g0.map(g => g.y - g.r)) - 12, y1 = Math.max(...g0.map(g => g.y + g.r)) + 12;
  LARG = x1 - x0; $('bolhas').setAttribute('viewBox', `${x0.toFixed(0)} ${y0.toFixed(0)} ${LARG.toFixed(0)} ${(y1 - y0).toFixed(0)}`);
  $('bolhas').innerHTML = raiz.children.map(g => `<circle class="grupo" cx="${g.x.toFixed(1)}" cy="${g.y.toFixed(1)}" r="${(g.r + 8).toFixed(1)}"/>`).join('') +
    folhas.map((f, i) => `<circle class="b ${NIVEIS[f.parent.data.g][0]}" data-i="${i}" cx="${f.x.toFixed(1)}" cy="${f.y.toFixed(1)}" r="${Math.max(f.r, .9).toFixed(1)}"/>`).join('') + '<g id="rot-bolhas"></g>';
  $('leg-bolhas').innerHTML = raiz.children.slice().sort((a, b) => GRUPOS.indexOf(a.data.g) - GRUPOS.indexOf(b.data.g)).map(g =>
    `<li><i class="${NIVEIS[g.data.g][0]}"></i><b>${g.data.g === 'Alta' ? 'Alta exposição' : g.data.g === 'Não exposta' ? 'Não exposta' : 'Exposição baixa ou média'}</b><span>${int(g.children.length)} profissões, ${fmt(g.value / 1e6)} mi de vínculos</span></li>`).join('');
  rotulaBolhas();
  const svg = $('bolhas'), dica = $('dica-bolha'), area = svg.parentElement;
  svg.addEventListener('pointermove', e => {
    const i = e.target.dataset?.i; if (i == null) { dica.hidden = true; return; }
    const c = folhas[i].data, cx = area.getBoundingClientRect();
    dica.innerHTML = `<b>${c.t}</b><span>${int(c.v)} vínculos</span><span>${nivel(c) === 'Alta' ? 'Alta exposição' : nivel(c)}</span>`; dica.hidden = false;
    const x = Math.min(Math.max(e.clientX - cx.left + 14, 4), cx.width - dica.offsetWidth - 4), y = e.clientY - cx.top;
    dica.style.left = x + 'px'; dica.style.top = (y > dica.offsetHeight + 20 ? y - dica.offsetHeight - 12 : y + 18) + 'px';
  });
  svg.addEventListener('pointerleave', () => { dica.hidden = true; });
  svg.addEventListener('click', e => { const i = e.target.dataset?.i; if (i == null) return; dica.hidden = true; escolheProfissao(folhas[i].data); $('carteira').scrollIntoView({behavior: 'smooth', block: 'center'}); });
  let espera; addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(rotulaBolhas, 150); });
}
function rotulaBolhas() {
  const esc = $('bolhas').getBoundingClientRect().width / LARG || .5;   // px de tela por unidade do desenho
  $('rot-bolhas').innerHTML = folhas.filter(f => f.r * esc >= 30).map(f => {
    const fs = Math.max(10.5 / esc, Math.min(f.r / 4.6, 19 / esc)), cabe = Math.floor(1.72 * f.r / (fs * .54)), linhas = [''];
    for (const p of f.data.t.replace(/\s*\(.*\)/, '').split(' ')) { const l = linhas.length - 1; if ((linhas[l] + ' ' + p).trim().length <= cabe) linhas[l] = (linhas[l] + ' ' + p).trim(); else linhas.push(p); }
    const usa = linhas.slice(0, 3); if (linhas.length > 3) usa[2] = usa[2].slice(0, cabe - 1) + '…';
    if (usa.some(l => l.length > cabe)) return '';
    const y0 = f.y - (usa.length - 1) * fs * .56 - fs * .35;
    return `<text font-size="${fs.toFixed(1)}">${usa.map((l, k) => `<tspan x="${f.x.toFixed(1)}" y="${(y0 + k * fs * 1.12).toFixed(1)}">${l}</tspan>`).join('')}<tspan class="v" x="${f.x.toFixed(1)}" y="${(y0 + usa.length * fs * 1.12 + fs * .1).toFixed(1)}" font-size="${(fs * .82).toFixed(1)}">${fmt(f.data.v / 1e6, f.data.v >= 1e6 ? 1 : 2)} mi</tspan></text>`;
  }).join('');
}

/* ---------- comparar ---------- */
function compara() {
  const A = $('ca').value, B = $('cb').value, a = D.ufs[A], b = D.ufs[B];
  $('duelo').innerHTML = [a, b].map(x => `<div><h3>${x.n}</h3><p>${x.rank}º de 27, ${int(x.vinc)} vínculos</p><b>${fmt(x.p14)}%</b><p>expostos, ${fmt(x.p34)}% em alta exposição</p></div>`).join('');
  const nomes = [...new Set([...a.sec.slice(0, 8), ...b.sec.slice(0, 8)].map(s => s.s))];
  const pega = (x, n) => x.sec.find(s => s.s === n) || {peso: 0, exp: 0, contrib: 0};
  const t = $('tabela-setores');
  t.tHead.innerHTML = `<tr><th>Setor</th><th>Peso no emprego, ${A}</th><th>${B}</th><th class="esconde grupo">Exposto no setor, ${A}</th><th class="esconde">${B}</th><th class="grupo">Pontos, ${A}</th><th>${B}</th></tr>`;
  t.tBodies[0].innerHTML = nomes.map(n => { const x = pega(a, n), y = pega(b, n);
    return `<tr><td>${n}</td><td>${fmt(x.peso)}%</td><td>${fmt(y.peso)}%</td><td class="esconde grupo">${fmt(x.exp)}%</td><td class="esconde">${fmt(y.exp)}%</td><td class="forte grupo">${fmt(x.contrib, 2)}</td><td class="forte">${fmt(y.contrib, 2)}</td></tr>`; }).join('');
}

/* ---------- busca com lista de sugestões ---------- */
function busca(entrada, lista, fonte, rotulo, aoEscolher) {
  let itens = [], ativo = -1;
  const fecha = () => { lista.style.display = 'none'; entrada.setAttribute('aria-expanded', 'false'); ativo = -1; };
  const escolhe = i => { if (itens[i]) { aoEscolher(itens[i]); fecha(); } };
  const mostra = () => {
    lista.innerHTML = itens.map((x, i) => `<li role="option" aria-selected="${i === ativo}" data-i="${i}">${rotulo(x)}</li>`).join('') || '<li aria-disabled="true">Nada encontrado. Tente outra palavra.</li>';
    lista.style.display = 'block'; entrada.setAttribute('aria-expanded', 'true');
  };
  lista.addEventListener('mousedown', e => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); escolhe(+li.dataset.i); } });
  entrada.addEventListener('input', () => { const q = norm(entrada.value.trim()); if (q.length < 2) return fecha(); itens = fonte(q).slice(0, 8); ativo = -1; mostra(); });
  entrada.addEventListener('keydown', e => {
    if (lista.style.display !== 'block') return;
    if (e.key === 'ArrowDown') { ativo = Math.min(ativo + 1, itens.length - 1); mostra(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { ativo = Math.max(ativo - 1, 0); mostra(); e.preventDefault(); }
    else if (e.key === 'Enter') { escolhe(ativo < 0 ? 0 : ativo); e.preventDefault(); }
    else if (e.key === 'Escape') fecha();
  });
  entrada.addEventListener('blur', () => setTimeout(fecha, 120));
  entrada.addEventListener('focus', () => entrada.select());
}

/* ---------- profissões ---------- */
function carteira() {
  const c = tela.prof;
  if (!c) { $('carteira').innerHTML = ''; return; }
  const uf = $('quf').value, n = nivel(c);
  $('carteira').innerHTML = `<div class="ficha"><header class="cab"><h3>${c.t}</h3><p class="meta">Código ${c.c} na Classificação Brasileira de Ocupações</p></header><div class="corpo">
    <dl class="campos">${campo(int(c.v), 'vínculos no Brasil')}${campo(int(c.u[uf] || 0), 'em ' + D.ufs[uf].n)}${campo(c.s ? 'R$ ' + int(c.s) : 'sem dado', 'remuneração média')}</dl>
    <span class="carimbo ${NIVEIS[n][0]}">${n === 'Não exposta' ? 'Não exposta' : n === 'Alta' ? 'Alta exposição' : 'Exposição baixa ou média'}</span>
    <p class="explica">${NIVEIS[n][2]} Exposição mede potencial técnico, não demissão.</p></div></div>`;
}
function escolheProfissao(c) { tela.prof = c; $('q').value = c.t; carteira(); }
function maisEmpregam() {
  const uf = $('tuf').value, v = c => uf === 'BR' ? c.v : (c.u[uf] || 0);
  const todas = D.cbo.filter(c => v(c) > 0), total = todas.reduce((s, c) => s + v(c), 0);
  const filtradas = todas.filter(c => tela.nivel === 'all' || nivel(c) === tela.nivel).sort((a, b) => v(b) - v(a));
  const parte = filtradas.reduce((s, c) => s + v(c), 0), dez = filtradas.slice(0, 10), max = dez.length ? v(dez[0]) : 1, onde = uf === 'BR' ? 'no Brasil' : 'em ' + D.ufs[uf].n;
  $('sub-top').textContent = tela.nivel === 'all' ? `As dez maiores ${onde}. Toque em uma para ver a ficha.` : `${fmt(parte / total * 100)}% dos vínculos ${onde} estão neste nível. Toque em uma profissão para ver a ficha.`;
  $('top').innerHTML = dez.map((c, i) => { const n = nivel(c);
    return `<li><button type="button" data-c="${c.c}"><span class="pos">${i + 1}</span><span class="nome">${c.t}</span><span class="qtd">${int(v(c))}</span><span class="barra"><i style="width:${Math.max(2, v(c) / max * 62)}%;background:${NIVEIS[n][1]}"></i>${n}</span></button></li>`; }).join('') || '<li class="vazio">Nenhuma profissão neste nível.</li>';
}

/* ---------- municípios ---------- */
function municipio(m) {
  const uf = D.ufs[m[1]], dif = m[3] - D.br.p14;
  $('m').value = m[0];
  $('ficha-mun').innerHTML = `<header class="cab"><h3>${m[0]}</h3><p class="meta">${uf.n}. ${m.pos}º entre ${m.de} municípios do estado em exposição.</p></header><div class="corpo">
    <dl class="campos">${campo(fmt(m[3]) + '%', 'em profissões expostas')}${campo(fmt(m[4]) + '%', 'em alta exposição')}${campo(int(m[2]), 'vínculos formais')}${campo(sinal(dif) + ' p.p.', 'em relação ao Brasil')}</dl>
    <p class="nota">No estado, a parcela exposta é de ${fmt(uf.p14)}%.</p></div>`;
}

Promise.all([fetch('painel/dados.json'), fetch('painel/mapa_uf.json')].map(p => p.then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }))).then(([dados, mapa]) => {
  D = dados;
  UFS = Object.keys(D.ufs).sort((a, b) => D.ufs[a].n.localeCompare(D.ufs[b].n, 'pt-BR'));
  const maior = Math.max(...Object.values(D.ufs).map(x => x.p14)), menor = Math.min(...Object.values(D.ufs).map(x => x.p14));
  $('campos-br').innerHTML = campo(fmt(D.br.p14) + '%', 'dos vínculos formais em profissões expostas') + campo(fmt(D.br.p34) + '%', 'em alta exposição: a IA faria metade ou mais das tarefas') +
    campo(fmt(D.br.map / 1e6) + ' mi', 'de vínculos analisados na RAIS 2025, em ' + int(D.cbo.length) + ' profissões') + campo(fmt(maior - menor) + ' p.p.', 'entre o estado mais exposto e o menos');
  $('selo-n').textContent = fmt(D.br.p14) + '%';
  const nAlta = Math.round(D.br.p34), nMedia = Math.round(D.br.p14) - nAlta, nNao = 100 - nAlta - nMedia;
  $('cem').innerHTML = Array.from({length: 100}, (_, i) => `<i class="${i < nAlta ? 'alta' : i < nAlta + nMedia ? 'media' : 'nao'}"></i>`).join('');
  $('cem').setAttribute('aria-label', `De cada 100 vínculos formais, ${nAlta} estão em alta exposição, ${nMedia} em exposição baixa ou média e ${nNao} em profissões não expostas.`);
  $('leg-cem').innerHTML = [[nAlta, 'alta', 'em alta exposição', 'a IA poderia fazer metade ou mais das tarefas'], [nMedia, 'media', 'em exposição baixa ou média', 'a IA poderia fazer parte das tarefas'], [nNao, 'nao', 'em profissões não expostas', 'as tarefas principais ficam fora do alcance da IA generativa']]
    .map(([n, c, t, d]) => `<li><b class="${c}">${n}</b><span>${t}<small>${d}</small></span></li>`).join('');
  $('m-total').textContent = fmt(D.br.vinc / 1e6) + ' milhões'; $('m-cob').textContent = Math.round(D.br.map / D.br.vinc * 100) + '%';

  montaMapa(mapa); estado();
  $('medida').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; tela.medida = b.dataset.m; $('medida').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); estado(); });
  $('colunas').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { tela.uf = b.dataset.uf; estado(); $('colunas').querySelector(`[data-uf="${tela.uf}"]`).focus({preventScroll: true}); } });

  const opcoes = sel => UFS.map(u => `<option value="${u}" ${u === sel ? 'selected' : ''}>${D.ufs[u].n}</option>`).join('');
  $('ca').innerHTML = opcoes('MT'); $('cb').innerHTML = opcoes('DF'); $('quf').innerHTML = opcoes('MT'); $('tuf').innerHTML = '<option value="BR">Brasil</option>' + opcoes('');
  $('ca').addEventListener('change', compara); $('cb').addEventListener('change', compara); compara();

  D.cbo.forEach(c => c.k = norm(c.t));
  busca($('q'), $('q-lista'), q => { const p = q.split(/\s+/); return D.cbo.filter(c => p.every(x => c.k.includes(x))).sort((a, b) => (b.k.startsWith(q) - a.k.startsWith(q)) || b.v - a.v); },
    c => `<span>${c.t}</span><small>${int(c.v)} vínculos</small>`, escolheProfissao);
  $('quf').addEventListener('change', carteira);
  const ATALHOS = [['Vendedor', '521110'], ['Auxiliar de escritório', '411005'], ['Contador', '252210'], ['Motorista de caminhão', '782510'], ['Caixa', '421125'], ['Técnico de enfermagem', '322205']];
  $('atalhos').innerHTML = ATALHOS.map(([n, c]) => `<button type="button" data-c="${c}">${n}</button>`).join('');
  $('atalhos').addEventListener('click', e => { const b = e.target.closest('button'); const c = b && D.cbo.find(x => x.c === b.dataset.c); if (c) escolheProfissao(c); });
  escolheProfissao(D.cbo.find(x => x.c === '411005'));

  $('tuf').addEventListener('change', maisEmpregam);
  $('nivel').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; tela.nivel = b.dataset.n; $('nivel').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); maisEmpregam(); });
  $('top').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const uf = $('tuf').value; if (uf !== 'BR') $('quf').value = uf; escolheProfissao(D.cbo.find(x => x.c === b.dataset.c)); $('carteira').scrollIntoView({behavior: 'smooth', block: 'center'}); });
  maisEmpregam();
  montaBolhas();

  for (const uf in D.ufs) { const l = D.mun.filter(m => m[1] === uf).sort((a, b) => b[3] - a[3]); l.forEach((m, i) => { m.pos = i + 1; m.de = l.length; }); }
  D.mun.forEach(m => m.k = norm(m[0]));
  busca($('m'), $('m-lista'), q => D.mun.filter(m => m.k.includes(q)).sort((a, b) => (b.k.startsWith(q) - a.k.startsWith(q)) || b[2] - a[2]), m => `<span>${m[0]}, ${m[1]}</span><small>${int(m[2])} vínculos</small>`, municipio);
  municipio(D.mun.find(m => m[0] === 'Cuiabá'));
}).catch(erro => {
  console.error(erro);
  $('nota-mapa').textContent = 'Os dados não carregaram. Verifique a conexão e recarregue a página.';
});
