'use strict';
/* The front page (#/), since 22 Dec 2026: the Horizon (every forecast in the Guide, by its best-guess month and its odds), today's
   news and the forecasts it bears on, and where everything else on the site stands, each part a link into its own page. app.js calls SDFront once with its
   state and helpers, then render() whenever the data changes, episode() when an episode loads, book() when the Guide's chapters
   arrive and shown(view) when the reader moves between pages. */
window.SDFront = x => {
  const { state, h, $, MEDIA, MONTHS, REL, VERDICT, clip, short, pad3, longDay, daysBetween, when, odds, windowText, domainName, resolve, isDue, verdictOf, liveItems, trackerFor,
    forecastHref, relPill, verdictPill, oddsMark, singularityForecast, bfmt, benchVal, prBar, prNum, calm, guide, labList, atlasLab } = x;
  const NS = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs, ...kids) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) el.setAttribute(k, v);
    el.append(...kids.filter(k => k != null && k !== false));
    return el;
  };
  const plural = (n, one, many) => `${prNum(n)} ${n === 1 ? one : many}`;
  const sentence = t => { const l = String(t || '').toLowerCase(); return l.charAt(0).toUpperCase() + l.slice(1); };

  // ------------------------------------------------------------------ the Horizon
  // x is time (2026 to 2040, then the horizons beyond, squeezed into the last stretch), y is the odds. The grid is time itself, a
  // line a quarter, and it bends around the Guide's best guess for superintelligence; the dots never move, so the chart stays true.
  const FROM = 2026, TO = 2041, FAR = 2062;
  // a few landmarks named on the chart, found by their wording so a label goes when the Guide rewords its forecast
  const LANDMARKS = [[/\bhuman-level AGI\b/i, 'Human-level AI'], [/temporarily pause the largest/i, 'The US and China pause'], [/recurring citizen's dividend/i, 'A citizen\u2019s dividend'],
    [/major disease cures/i, 'Major disease cures'], [/automate essentially all/i, 'All human labour automated']];
  const hz = { drawn: false, dots: [], pick: null, w: 0, raf: 0 };
  const at = p => p.year + ((p.m || 6) - 0.5) / 12;
  const chance = p => (p.kind === 'horizon' ? p.cond : p.prob);
  function recentCount(p) {
    const r = trackerFor(p.id);
    return r ? r.items.filter(i => daysBetween(i.on, state.index.latest) < 14).length : 0;
  }
  function geometry() {
    const stage = $('hzStage'), w = stage.clientWidth, small = w < 720;
    // tall enough to read, and short enough that the whole chart sits in the first screen
    const room = innerHeight - (stage.getBoundingClientRect().top + scrollY) - 18;
    const hgt = small ? 330 : Math.round(Math.min(540, Math.max(370, room)));
    const side = small ? 14 : Math.max(38, (w - 1360) / 2 + 40), top = small ? 34 : 40, foot = 34;
    const split = w - side - (small ? 34 : 92);
    const X = t => (t <= TO ? side + (t - FROM) / (TO - FROM) * (split - side) : split + Math.log1p(Math.min(t, FAR) - TO) / Math.log1p(FAR - TO) * (w - side - split - 8));
    const Y = v => top + (1 - v / 100) * (hgt - top - foot);
    return { w, hgt, small, side, top, foot, split, X, Y };
  }
  function field(g, c, k) {
    const { X, Y, hgt, top, foot, w, side } = g, sx = Math.min(g.w * 0.12, 175), sy = (hgt - top - foot) * 0.46;
    const bend = (px, py) => {
      const dx = c.x - px, dy = c.y - py, edge = Math.max(0, Math.min(1, (px - side) / 80));
      const f = k * edge * Math.exp(-(dx * dx) / (2 * sx * sx) - (dy * dy) / (2 * sy * sy));
      return `${(px + dx * f).toFixed(1)} ${(py + dy * f * 0.8).toFixed(1)}`;
    };
    const line = (n, fn) => { let d = ''; for (let i = 0; i <= n; i += 1) d += `${i ? 'L' : 'M'}${bend(...fn(i / n))}`; return d; };
    let minor = '', major = '';
    const y0 = top - 10, y1 = hgt - foot;
    for (let q = 0; q <= (TO - FROM) * 4; q += 1) {
      const px = X(FROM + q / 4), d = line(26, t => [px, y0 + (y1 - y0) * t]);
      if (q % 4) { if (!g.small || q % 2 === 0) minor += d; } else major += d;
    }
    for (let v = 0; v <= 100; v += 10) { const d = line(90, t => [side + (w - 2 * side) * t, Y(v)]); if (v % 50) minor += d; else major += d; }
    return { minor, major };
  }
  function dotOf(p, g, taken, lead) {
    const r = trackerFor(p.id), n = r ? r.items.length : 0, hot = !isDue(p) && recentCount(p) >= 3;
    const size = lead ? (g.small ? 7 : 10) : Math.min(g.small ? 9 : 13, (g.small ? 2.6 : 3.8) + Math.sqrt(n) * (g.small ? 0.8 : 1.25));
    let cx = g.X(at(p)), cy = g.Y(chance(p));
    // forecasts that share a month and odds sit side by side rather than on top of each other
    for (let i = 0; i < 12 && taken.some(o => Math.hypot(o.cx - cx, o.cy - cy) < (o.size + size) * 0.82); i += 1) { cx += size * 0.9; cy += i % 2 ? size * 0.5 : -size * 0.5; }
    const o = { p, cx, cy, size, hot, n, cls: isDue(p) ? `j-${verdictOf(p)}` : hot ? 'hot' : n ? 'news' : 'quiet' };
    taken.push(o);
    return o;
  }
  function drawHorizon(first) {
    const stage = $('hzStage'), sing = singularityForecast();
    if (!stage.clientWidth || !state.preds) return;
    const g = geometry(), taken = [];
    hz.w = g.w;
    const items = state.preds.items.filter(p => p.year && chance(p) != null);
    if (sing) dotOf(sing, g, taken, true);
    items.filter(p => p !== sing).sort((a, b) => (trackerFor(b.id) ? trackerFor(b.id).items.length : 0) - (trackerFor(a.id) ? trackerFor(a.id).items.length : 0)).forEach(p => dotOf(p, g, taken));
    hz.dots = taken;
    const c = sing ? { x: taken[0].cx, y: taken[0].cy } : { x: g.X(2028.4), y: g.Y(50) };
    const svg = s('svg', { class: 'hz-svg', viewBox: `0 0 ${g.w} ${g.hgt}`, width: g.w, height: g.hgt, role: 'img',
      'aria-label': `${items.length} forecasts from ${FROM} to 2040 and beyond, by date and odds. ${sing ? `Superintelligence: ${when(sing)}, ${odds(sing)}.` : ''} The same forecasts are listed year by year in Predictions vs reality.` });
    svg.append(s('defs', null,
      s('radialGradient', { id: 'hzG', gradientUnits: 'userSpaceOnUse', cx: c.x, cy: c.y, r: g.small ? 150 : 270 }, s('stop', { offset: '0', 'stop-color': '#fff' }), s('stop', { offset: '.35', 'stop-color': '#fff', 'stop-opacity': '.55' }), s('stop', { offset: '1', 'stop-color': '#fff', 'stop-opacity': '0' })),
      s('mask', { id: 'hzM', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: g.w, height: g.hgt }, s('rect', { width: g.w, height: g.hgt, fill: 'url(#hzG)' }))));
    const minor = s('path', { class: 'f' }), major = s('path', { class: 'f maj' }), lit = s('path', { class: 'f lit', mask: 'url(#hzM)' });
    const bend = k => { const f = field(g, c, k); minor.setAttribute('d', f.minor); major.setAttribute('d', f.major); lit.setAttribute('d', f.minor + f.major); };
    svg.append(minor, major, lit);
    if (sing && sing.win) {
      const t = m => Number(m.slice(0, 4)) + (Number(m.slice(5, 7)) - 1) / 12, a = g.X(t(sing.win[0])), b = g.X(t(sing.win[1]) + 1 / 12);
      svg.append(s('rect', { class: 'win', x: a, y: g.top - 10, width: b - a, height: g.hgt - g.top - g.foot + 10 }));
    }
    for (let y = FROM; y < TO; y += g.small ? 2 : 1) svg.append(s('text', { class: 'yr', x: g.X(y + 0.5), y: g.hgt - 10, 'text-anchor': 'middle' }, String(y)));
    svg.append(s('text', { class: 'yr', x: g.w - g.side, y: g.hgt - 10, 'text-anchor': 'end' }, g.small ? '\u2192' : 'Beyond'));
    if (!g.small) [90, 50, 10].forEach(v => svg.append(s('text', { class: 'ax', x: g.side - 6, y: g.Y(v) + 4, 'text-anchor': 'end' }, `${v}%`)));
    const now = new Date(), nx = g.X(now.getFullYear() + (now.getMonth() + now.getDate() / 31) / 12);
    svg.append(s('g', { class: 'now' }, s('line', { x1: nx, x2: nx, y1: g.top - 14, y2: g.hgt - g.foot }), s('text', { x: nx, y: g.top - 20, 'text-anchor': g.small ? 'start' : 'middle' }, 'Today')));
    if (sing) { // named above its window, where it hides nothing
      const t = (m, d) => g.X(Number(m.slice(0, 4)) + (Number(m.slice(5, 7)) - 1 + d) / 12), win = sing.win ? [t(sing.win[0], 0), t(sing.win[1], 1)] : [c.x - 12, c.x + 12];
      const from = Math.max(win[0], nx + (g.small ? 48 : 32)), right = from + (g.small ? 262 : 320) < g.w;
      svg.append(s('text', { class: 'mk1', x: (right ? from : win[1]).toFixed(1), y: g.top - 19, 'text-anchor': right ? 'start' : 'end' }, 'Superintelligence', s('tspan', { class: 'mk2', dx: 9 }, `${when(sing)} \u00b7 ${odds(sing)}`)));
    }
    const dots = s('g', { class: 'dots' });
    taken.forEach(o => {
      const el = s('g', { class: `d ${o.cls}${o.p === sing ? ' sing-d' : ''}`, transform: `translate(${o.cx.toFixed(1)} ${o.cy.toFixed(1)})` });
      el.style.setProperty('--d', `${Math.round(o.cx / g.w * 700)}ms`);
      if (o.hot || o.p === sing) el.append(s('circle', { class: 'ring', r: o.size + 4 }));
      el.append(s('circle', { class: 'c', r: o.size }));
      if (o.cls === 'j-partly') el.append(s('path', { class: 'half', d: `M0 ${-o.size}A${o.size} ${o.size} 0 0 1 0 ${o.size}Z` }));
      if (o.cls === 'j-wrong') el.append(s('path', { class: 'x', d: `M${-o.size / 2} ${-o.size / 2}L${o.size / 2} ${o.size / 2}M${o.size / 2} ${-o.size / 2}L${-o.size / 2} ${o.size / 2}` }));
      dots.append(el);
      o.el = el;
    });
    svg.append(dots);
    // labels take whichever spot beside their dot hides the fewest others, or go unsaid
    const boxes = [];
    const hidden = (b, o) => taken.reduce((n, d) => (d !== o && d.cx + d.size > b.a && d.cx - d.size < b.b && d.cy + d.size > b.t && d.cy - d.size < b.u ? n + d.size : n), 0);
    const free = b => b.a >= g.side - 2 && b.b <= g.w - 4 && b.t > 2 && b.u < g.hgt - g.foot && !boxes.some(q => q.a < b.b && b.a < q.b && q.t < b.u && b.t < q.u);
    const place = (o, wide, tall, pad) => {
      const r = o.size + pad, k = r * 0.6, v = r + tall * 0.6;
      const spots = [['start', r, 0], ['end', -r, 0], ['middle', 0, v], ['middle', 0, -v], ['start', k, k + tall * 0.6], ['start', k, -k - tall * 0.6], ['end', -k, k + tall * 0.6], ['end', -k, -k - tall * 0.6]];
      let best = null;
      spots.forEach(([anchor, dx, dy], i) => {
        const lx = o.cx + dx, ly = o.cy + dy, a = anchor === 'start' ? lx : anchor === 'end' ? lx - wide : lx - wide / 2, b = { a, b: a + wide, t: ly - tall / 2, u: ly + tall / 2 };
        const over = free(b) ? hidden(b, o) : 99, cost = over + i * 0.3;
        if (over < 7 && (!best || cost < best.cost)) best = { anchor, lx, ly, b, cost, slant: i > 3 };
      });
      if (best) boxes.push(best.b);
      return best;
    };
    if (!g.small) {
      LANDMARKS.forEach(([re, label]) => {
        const o = taken.find(d => d.p !== sing && re.test(d.p.t)), m = o && place(o, label.length * 7.4, 18, 8);
        if (!m) return;
        if (m.slant) { // off to one corner: a hairline says whose it is
          const x = m.anchor === 'start' ? 1 : -1, y = m.ly > o.cy ? 1 : -1, r = (o.size + 2) * 0.7;
          svg.append(s('path', { class: 'lead', d: `M${(o.cx + x * r).toFixed(1)} ${(o.cy + y * r).toFixed(1)}L${(m.lx - x * 1).toFixed(1)} ${(m.ly - y * 7).toFixed(1)}` }));
        }
        svg.append(s('text', { class: 'lm', x: m.lx.toFixed(1), y: (m.ly + 4).toFixed(1), 'text-anchor': m.anchor }, label));
      });
    }
    const card = h('div', { class: 'hz-card', id: 'hzCard', hidden: true });
    stage.replaceChildren(svg, card);
    stage.style.height = `${g.hgt}px`;
    cancelAnimationFrame(hz.raf);
    if (first && !calm()) {
      svg.classList.add('in');
      const t0 = performance.now(), run = t => { const u = Math.min(1, (t - t0) / 1500), e = 1 - (1 - u) ** 4; bend(0.68 * e); if (u < 1) hz.raf = requestAnimationFrame(run); };
      bend(0);
      hz.raf = requestAnimationFrame(run);
    } else bend(0.68);
    hz.geo = g;
  }
  function near(e, reach) {
    const box = $('hzStage').getBoundingClientRect(), px = e.clientX - box.left, py = e.clientY - box.top;
    let best = null, d0 = reach;
    for (const o of hz.dots) { const d = Math.max(0, Math.hypot(o.cx - px, o.cy - py) - o.size); if (d < d0) { d0 = d; best = o; } }
    return best;
  }
  function showCard(o, touch) {
    const card = $('hzCard');
    if (!card) return;
    if (hz.pick && hz.pick.el) hz.pick.el.classList.remove('on');
    hz.pick = o;
    card.hidden = !o;
    $('hzStage').classList.toggle('over', Boolean(o));
    if (!o) return;
    o.el.classList.add('on');
    const r = trackerFor(o.p.id), g = hz.geo;
    const said = r ? Object.keys(REL).filter(k => r[k]).map(k => `${r[k]} ${{ supports: 'for it', early: r[k] === 1 ? 'early sign' : 'early signs', challenges: 'against it' }[k]}`).join(', ') : '';
    card.replaceChildren(
      h('p', { class: 'top' }, h('b', { text: `${chance(o.p)}%` }), h('span', null, when(o.p), h('small', { text: o.p.win ? `window ${windowText(o.p)}` : domainName(o.p.d) }))),
      h('p', { class: 't', text: o.p.t }),
      isDue(o.p) ? h('p', { class: 'e' }, verdictPill(verdictOf(o.p))) : h('p', { class: 'e', text: r ? `${plural(r.items.length, 'story', 'stories')} so far: ${said}` : 'No story in the shows has touched it yet' }),
      ...(touch ? [h('a', { class: 'btn', href: forecastHref(o.p), text: 'Open this forecast' })] : []));
    const cw = Math.min(330, g.w - 28), gap = o.size + 14;
    card.style.width = `${cw}px`;
    const ch = card.offsetHeight, above = o.cy - gap - ch, below = o.cy + gap;
    let x = Math.max(14, Math.min(g.w - cw - 14, o.cx - cw / 2)), y = above > 4 ? above : Math.min(g.hgt - ch - 4, below);
    if (above <= 4 && below + ch > g.hgt - 4) { // no room over it or under it: beside it, so the card never hides the dot it's about
      const side = o.cx + gap + cw < g.w - 14 ? o.cx + gap : o.cx - gap - cw > 14 ? o.cx - gap - cw : null;
      if (side != null) { x = side; y = Math.max(4, Math.min(g.hgt - ch - 4, o.cy - ch / 2)); }
    }
    card.style.left = `${x}px`;
    card.style.top = `${y}px`;
  }
  function wireHorizon() {
    const stage = $('hzStage');
    let touch = false;
    stage.addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; });
    stage.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const o = near(e, 22); if (o !== hz.pick) showCard(o); } });
    stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') showCard(null); });
    stage.addEventListener('click', e => {
      if (e.target.closest('.hz-card')) return;
      const o = near(e, touch ? 30 : 22);
      if (touch) showCard(o === hz.pick ? null : o, true);
      else if (o) { const a = h('a', { href: forecastHref(o.p) }); a.hidden = true; document.body.append(a); a.click(); a.remove(); }
    });
    let t = 0;
    new ResizeObserver(() => {
      if (!stage.clientWidth || stage.clientWidth === hz.w) return;
      clearTimeout(t);
      t = setTimeout(() => drawHorizon(!hz.drawn), hz.drawn ? 120 : 0);
      hz.drawn = true;
    }).observe(stage);
  }
  function renderHorizon() {
    $('horizon').hidden = false;
    const live = liveItems().length, due = state.score.due.length;
    $('hzSub').textContent = `${plural(live, 'live forecast', 'live forecasts')}${due ? ` and ${due} already judged` : ''}. Further right is later, higher is likelier, and bigger has more news behind it.`;
    const key = (cls, text) => h('li', null, h('span', { class: `kd ${cls}`, 'aria-hidden': 'true' }), text);
    const has = v => state.score.due.some(d => d.verdict === v);
    $('hzKey').replaceChildren(...[key('hot', 'In the news this fortnight'), key('quiet', 'No news yet'), has('right') ? key('j-right', 'Judged right') : null, has('partly') ? key('j-partly', 'Partly right') : null,
      has('wrong') ? key('j-wrong', 'Wrong') : null, has('open') ? key('j-open', 'Due, not settled') : null].filter(Boolean));
    if ($('hzStage').clientWidth) { drawHorizon(!hz.drawn); hz.drawn = true; }
  }

  // ------------------------------------------------------------------ today's news, held against the book
  // The lead story and, beside it, each forecast the day's news bears on, soonest first, with those stories and how each bears on it.
  // The lead's own forecast goes under the lead, and so do headlines that bear on none, for as long as the forecasts beside them run.
  const HELD = 6, SAID = 3; // forecasts at most, and stories to each; the link has the rest
  let spare = [];
  function heads() {
    const c = state.current;
    if (!c) return;
    const { ep, date } = c, list = ep.stories, lead = list[0], held = new Map();
    list.forEach(st => (st.predictions || []).forEach(l => {
      const p = REL[l.relation] && resolve(l);
      if (!p) return;
      if (!held.has(p.id)) held.set(p.id, { p, news: [] });
      held.get(p.id).news.push({ st, rel: l.relation });
    }));
    const outlet = st => ((st.sources || [])[0] || {}).outlet || '', link = st => `#/ep/${date}/${st.id}`;
    const item = st => h('a', { class: `fp-head${st === lead ? ' lead' : ''}`, href: link(st) },
      h('span', { class: 'c', text: sentence(st.chapter || 'Also') }),
      h('span', { class: 't', text: st.title }),
      st === lead && st.summary ? h('span', { class: 's', text: st.summary }) : null,
      h('span', { class: 'm', text: outlet(st) }));
    const story = ({ st, rel }) => h('li', null, h('a', { href: link(st) },
      h('span', { class: `mk ${rel}`, 'aria-hidden': 'true', text: REL[rel].icon }),
      h('span', { class: 't', text: st.title }),
      h('span', { class: 'm' }, h('b', { text: REL[rel].label }), outlet(st) ? ` \u00b7 ${outlet(st)}` : null)));
    const forecast = ({ p, news }) => {
      const own = news.find(o => o.st === lead), rest = news.filter(o => o !== own).slice(0, SAID), far = p.kind === 'horizon';
      return h('div', { class: 'fp-fc' },
        h('a', { class: 'f', href: forecastHref(p) },
          h('span', { class: 'o' }, oddsMark(chance(p), far ? `${p.cond}% if what it depends on arrives first` : `The Guide\u2019s odds: ${p.prob}%`), h('span', { class: 'w', text: when(p) }),
            own ? relPill(own.rel) : null, isDue(p) ? verdictPill(verdictOf(p)) : null),
          h('span', { class: 't' }, p.t, far ? h('small', { text: 'conditional' }) : null)),
        rest.length ? h('ul', null, rest.map(story)) : null);
    };
    const all = [...held.values()], about = (o, st) => o.news.some(k => k.st === st), mine = all.filter(o => about(o, lead));
    const beside = all.filter(o => !about(o, lead)).slice(0, HELD).sort((a, b) => at(a.p) - at(b.p)), n = beside.length;
    spare = list.filter(st => st !== lead && !all.some(o => about(o, st))).map(item);
    const quiet = spare.splice(0, n > 2 ? 0 : n ? 2 : 4 + 2 * mine.length); // a day with few forecasts has headlines in their place
    $('fpHeads').replaceChildren(h('div', { class: 'fp-news' }, item(lead), mine.map(forecast)),
      h('div', { class: `fp-held${n === 1 ? ' one' : n % 2 ? ' odd' : ''}` }, n ? h('h2', { class: 'k', text: 'Forecasts in today\u2019s news' }) : null, beside.map(forecast), quiet,
        h('a', { class: 'more-link', href: '#/stories', text: `All ${list.length} stories, with their sources and the forecasts they touch` })));
    fillUnder();
  }
  function fillUnder() {
    const [news, held] = $('fpHeads').children, end = el => el.lastElementChild.getBoundingClientRect().bottom;
    while (news && spare.length && held.offsetLeft > news.offsetLeft && end(held) - end(news) > 140) news.append(spare.shift());
  }

  // ------------------------------------------------------------------ where the forecasts stand
  function standing() {
    const due = state.score.due;
    $('fpMarks').replaceChildren(...due.slice().reverse().map(d => h('span', { class: `vm ${d.verdict}`, text: VERDICT[d.verdict].icon })));
    const last = due.filter(d => d.on && d.verdict !== 'open').sort((a, b) => b.on.localeCompare(a.on))[0], p = last && state.byId.get(last.id);
    if (p) $('fpVerdict').replaceChildren(h('b', { text: `Latest, ${short(last.on)}: ` }), `${VERDICT[last.verdict].label.toLowerCase()} on \u201c${clip(p.t, 110)}\u201d`);
    const P = state.paths;
    $('fpPath').hidden = !P;
    if (P) {
      $('fpPathT').textContent = P.paths[0].name;
      const top = P.paths.slice(0, 3), rest = Math.max(0, 100 - top.reduce((n, q) => n + q.share_posterior, 0));
      $('fpPathShare').replaceChildren(...top.map((q, i) => { const b = h('i', { class: `p${i}`, title: `${q.name}: ${q.share_posterior}%` }); b.style.flexGrow = q.share_posterior; return b; }),
        (() => { const b = h('i', { class: 'px' }); b.style.flexGrow = rest; return b; })());
      $('fpPathS').replaceChildren(h('b', { text: `${Math.round(top[0].share_posterior)}%` }), ` of the named paths once today\u2019s evidence is in. Next come ${top.slice(1).map(q => `${q.name.charAt(0).toLowerCase()}${q.name.slice(1)} (${Math.round(q.share_posterior)}%)`).join(' and ')}.`);
    }
    const movers = liveItems().map(q => ({ p: q, n: recentCount(q) })).filter(o => o.n).sort((a, b) => b.n - a.n).slice(0, 3);
    $('fpMoving').replaceChildren(h('span', { class: 'k', text: 'Moving now' }), ...movers.map(({ p: q, n }) => h('a', { class: 'fp-mv', href: forecastHref(q) },
      h('b', null, String(chance(q)), h('small', { text: '%' })),
      h('span', null, h('span', { class: 'mt', text: clip(q.t, 92) }), h('small', { text: `${when(q)} \u00b7 ${plural(n, 'story', 'stories')} in 14 days` })))));
  }

  // ------------------------------------------------------------------ the frontier: benchmarks, problems solved, the labs
  function frontier() {
    const B = state.bench, box = $('fpBench');
    box.hidden = !B;
    if (B) {
      const b = B.benchmarks[0], val = m => benchVal(m.scores[b.id]), held = m => (m.access ? h('small', { text: ` ${m.access.kind}` }) : null); // one not everyone can use yet
      const top = B.models.filter(m => val(m) != null).sort((a, c) => val(c) - val(a)).slice(0, 6), max = val(top[0]);
      box.replaceChildren(h('p', { class: 'k' }, h('a', { href: '#/benchmarks', text: 'Benchmarks' })),
        h('p', { class: 'fp-big' }, bfmt(b, max), h('small', { text: ` ${top[0].name}${top[0].access ? ` (${top[0].access.kind})` : ''}` })),
        h('p', { class: 's', text: `The best score yet on the ${b.name}. The leaders:` }),
        h('ol', { class: 'fp-bars' }, top.map(m => {
          const bar = h('i');
          bar.style.width = `${val(m) / max * 100}%`;
          return h('li', null, h('a', { href: `#/benchmarks/${m.id}` }, h('span', { class: 'n' }, m.name, held(m)), h('span', { class: 'v', text: bfmt(b, val(m)) }), h('span', { class: 'g', 'aria-hidden': 'true' }, bar)));
        })),
        h('a', { class: 'more-link', href: '#/benchmarks', text: `${B.models.length} models on ${B.benchmarks.length} benchmarks` }));
    }
    const P = state.pr;
    if (!P) return;
    $('fpSolvedBig').replaceChildren(prNum(P.totals.solved), h('small', { text: ` of ${prNum(P.totals.problems)} on the famous lists` }));
    $('fpSolvedBar').replaceChildren(prBar(P.totals));
    const lab = (L, cls, pic, line) => h('a', { class: cls, href: `#/solved/${L.id}` }, pic, h('b', { text: L.name }), h('small', { text: line })), A = atlasLab(), labs = labList();
    $('fpLabs').replaceChildren(...labs.map(L => lab(L, 'fp-lab', h('img', { src: L.poster, alt: '', loading: 'lazy', width: '1280', height: '800' }), L.kicker)));
    if (A) { // it asks the day's question, in whatever room the labs leave in the last row: four to a row, three on a tablet (one place takes the small picture, more the wide one)
      const four = 4 - labs.length % 4, three = 3 - labs.length % 3, pic = (media, room) => h('source', { media, srcset: `daily/labs/${A.id}${room > 1 ? '-wide' : ''}.webp` });
      const a = lab(A, 'fp-lab fp-atlas', h('picture', null, pic('(min-width: 1181px)', four), pic('(min-width: 761px)', three),
        h('img', { src: `daily/labs/${A.id}.webp`, alt: '', loading: 'lazy', width: '1280', height: '800' })), A.atlas.today.question);
      a.style.setProperty('--four', four); a.style.setProperty('--three', three);
      a.classList.toggle('one-of-four', four === 1); a.classList.toggle('one-of-three', three === 1);
      $('fpLabs').append(a);
    }
  }

  // ------------------------------------------------------------------ the week, and the book's first chapters
  function week() {
    const w = state.weekly.items[0], box = $('fpWeek');
    box.hidden = !w;
    if (!w) return;
    box.replaceChildren(h('h2', { class: 'fp-h', text: 'The week in the forecasts' }),
      h('div', { class: 'fp-week' }, ...w.developments.map(d => h('a', { class: 'fp-head', href: `#/ep/${d.on}/${d.story}` }, h('span', { class: 'c', text: short(d.on) }), h('span', { class: 't', text: d.title }), h('span', { class: 'm', text: d.outlet || '' }))),
        h('a', { class: 'fp-imp', href: '#/weekly' }, h('span', { class: 'c', text: 'One practical implication' }), h('span', { class: 't', text: w.implication.title }), h('span', { class: 'm', text: 'Read the week' }))));
  }
  function book() {
    if (!guide.chapters.length) return;
    $('fpToc').replaceChildren(...guide.chapters.slice(1, 7).map(c => h('li', null, h('a', { href: `#/guide/chapter-${c.idx}` }, h('span', { text: c.title }), h('small', { text: `${c.mins} min` })))),
      h('li', null, h('a', { class: 'more-link', href: '#/guide/read', text: `All ${guide.chapters.length} chapters, free to read here` })));
  }

  wireHorizon();
  return {
    render() {
      const e = state.index.episodes[0];
      $('dlDate').replaceChildren(h('b', { text: longDay(e.date) }), ` \u00b7 Episode ${e.ep}`);
      renderHorizon();
      standing();
      frontier();
      week();
      book();
    },
    episode: heads,
    book,
    shown(view) {
      if (view !== 'front') return;
      if (hz.drawn && $('hzStage').clientWidth !== hz.w) drawHorizon(false);
      fillUnder();
    },
  };
};
