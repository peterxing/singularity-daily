'use strict';
/* The Hypothesis Atlas in Problems solved (#/solved/hypothesis-atlas, one study at #/solved/hypothesis-atlas/<id>). The map draws every
   study as its model does: the line its idea predicts and the line a rival explanation predicts, with the space between them filled,
   since that space is what an experiment would have to find. The study that's open has the same two lines with a dial under them: what
   you'd change, and what you'd measure if the idea is right or if its rival is. It opens on a different study each day.
   The studies are in daily/data/atlas.json, which engine\build\problems.py works out from the app's own models every day; a reader's
   browser fetches it only when they come near. The whole experiment, with every condition, is the app's own page, opened in place. */
window.SDAtlas = ({ h, outLink, labCites, calm }) => {
  const NS = 'http://www.w3.org/2000/svg';
  const draw = (...paths) => {
    const g = document.createElementNS(NS, 'svg');
    for (const [k, v] of [['viewBox', '0 0 1000 1000'], ['preserveAspectRatio', 'none'], ['aria-hidden', 'true']]) g.setAttribute(k, v);
    paths.forEach(([cls, d]) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', cls); p.setAttribute('d', d); g.append(p); });
    return g;
  };
  /** A number as the app writes it: its own decimal places, a real minus sign, and never "−0". */
  const say = (v, { places, unit }) => {
    const t = (Math.abs(v) < 0.5 * 10 ** -places ? 0 : v).toFixed(places).replace('-', '\u2212');
    return !unit ? t : /^[°%×]$/.test(unit) ? t + unit : `${t}\u00a0${unit}`;
  };
  const rivalAt = (S, i) => (Array.isArray(S.rival) ? S.rival[i] : S.rival);
  const scale = S => { const all = S.idea.concat(S.rival), lo = Math.min(...all), hi = Math.max(...all); return hi > lo ? [lo, hi] : [lo - 1, hi + 1]; };
  /** The two lines, and the space between them, in a box of 1000 by 1000. */
  function lines(S, every = 1) {
    const [lo, hi] = scale(S), last = S.idea.length - 1, at = [];
    for (let i = 0; i < last; i += every) at.push(i);
    at.push(last);
    const x = i => (i / last * 1000).toFixed(0), y = v => (1000 - (v - lo) / (hi - lo) * 1000).toFixed(0);
    const run = (f, ids) => ids.map(i => `${x(i)} ${y(f(i))}`).join('L'), idea = i => S.idea[i], rival = i => rivalAt(S, i);
    return { idea: `M${run(idea, at)}`, rival: `M${run(rival, Array.isArray(S.rival) ? at : [0, last])}`, gap: `M${run(idea, at)}L${run(rival, [...at].reverse())}Z`, y };
  }

  let L = null, studies = [], box = null, map = null, pane = null, card = null, tabs = [], open = null, wanted = null, job = null;
  const study = id => studies.find(S => S.id === id);
  const todays = () => (L.atlas.today || {}).id;

  // ------------------------------------------------------------------ the map
  function drawMap() {
    const subjects = [...new Set(studies.map(S => S.subject))], most = Math.max(...subjects.map(s => studies.filter(S => S.subject === s).length));
    const phone = [9, 8, 10, 7, 6, 12].find(n => most % n === 0) || 9; // on a phone each subject wraps into full rows
    tabs = [];
    card = h('div', { class: 'hz-card at-card', hidden: true });
    map.style.setProperty('--n', most);
    map.style.setProperty('--p', phone);
    map.replaceChildren(...subjects.map(s => h('div', { class: 'at-row', role: 'presentation' },
      h('span', { class: 'at-s', 'aria-hidden': 'true', text: s }),
      h('div', { class: 'at-cells', role: 'presentation' }, studies.filter(S => S.subject === s).map(S => {
        const l = lines(S, Math.max(1, Math.round(S.idea.length / 40)));
        const b = h('button', { type: 'button', role: 'tab', class: 'at-c', id: `at-${S.id}`, tabindex: '-1', 'aria-selected': 'false', 'aria-controls': 'atlasPane',
          'aria-label': `${S.id}, ${s}. ${S.title}: ${S.question}` }, draw(['g', l.gap], ['r', l.rival], ['i', l.idea]), h('span', { class: 'n', text: S.id }));
        b.dataset.id = S.id;
        tabs.push(b);
        return b;
      })))), card);
  }
  function wireMap() {
    map.addEventListener('click', e => { const b = e.target.closest('.at-c'); if (b) { card.hidden = true; pick(b.dataset.id, true); comeUp(); } });
    map.addEventListener('keydown', e => {
      const i = tabs.indexOf(document.activeElement), row = tabs.filter(b => b.offsetTop === (tabs[i] || {}).offsetTop && b.parentNode === tabs[i].parentNode).length;
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + row, ArrowUp: i - row, Home: 0, End: tabs.length - 1 }[e.key];
      if (i < 0 || to == null) return;
      e.preventDefault();
      if (!tabs[to]) return;
      tabs[to].focus();
      pick(tabs[to].dataset.id, true);
    });
    map.addEventListener('pointerover', e => { // what a curve is about, before it's opened; a finger opens it straight away
      const b = e.pointerType === 'mouse' && e.target.closest('.at-c'), S = b && study(b.dataset.id);
      if (!S) return;
      card.replaceChildren(h('small', { text: `${S.id} \u00b7 ${S.title}` }), h('p', { class: 't', text: S.question }));
      card.hidden = false;
      const m = map.getBoundingClientRect(), c = b.getBoundingClientRect(), w = card.offsetWidth;
      card.style.left = `${Math.max(0, Math.min(m.width - w, c.left - m.left + c.width / 2 - w / 2))}px`;
      card.style.top = `${c.top - m.top - card.offsetHeight - 8}px`;
    });
    map.addEventListener('pointerleave', () => { card.hidden = true; });
  }
  /** On a phone the study can be a screen below the curve that opened it: bring its top up to where it can be seen. */
  function comeUp() {
    const top = pane.getBoundingClientRect().top;
    if (top > innerHeight * 0.6) window.scrollBy({ top: top - innerHeight * 0.36, behavior: calm() ? 'auto' : 'smooth' });
  }

  // ------------------------------------------------------------------ the study that's open
  function pick(id, byHand) {
    const S = study(id);
    if (!S) return;
    open = id;
    tabs.forEach(b => { const on = b.dataset.id === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    pane.setAttribute('aria-labelledby', `at-${id}`);
    pane.classList.remove('running');
    const n = studies.indexOf(S), beside = d => studies[(n + d + studies.length) % studies.length], app = `${L.url}#${id}`;
    const step = (d, sign, what) => h('button', { type: 'button', 'aria-label': `${what}: ${beside(d).title}`, title: beside(d).title, text: sign,
      onclick: () => { pick(beside(d).id, true); pane.querySelectorAll('.at-step button')[d < 0 ? 0 : 1].focus({ preventScroll: true }); } }); // the study is drawn anew, so a keyboard keeps its place
    const frame = h('div', { class: 'at-frame' }), go = h('button', { type: 'button', class: 'btn btn-primary at-run', onclick: run, text: 'Run the experiment' });
    function run() {
      if (L.frameable === false) { window.open(app, '_blank', 'noopener'); return; }
      frame.replaceChildren(h('iframe', { src: app, title: `${S.title}: the experiment`, allow: 'fullscreen; clipboard-write' }));
      pane.classList.add('running');
      go.hidden = true;
      frame.firstChild.focus({ preventScroll: true });
      frame.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
    }
    const plate = h('img', { src: `${L.url}plates/${id}.webp`, alt: '', width: '832', height: '416' });
    plate.addEventListener('error', () => { plate.src = `daily/labs/${L.id}.webp`; }, { once: true });
    frame.append(h('button', { type: 'button', class: 'at-plate', 'aria-label': `Run the experiment: ${S.title}`, onclick: run }, plate));
    pane.replaceChildren(frame,
      h('div', { class: 'at-head' },
        h('div', { class: 'at-k' }, h('p', null, id === todays() ? h('b', { text: 'Today\u2019s question' }) : null, h('span', { text: `${id} \u00b7 ${S.field}` })),
          h('div', { class: 'at-step' }, step(-1, '\u2190', 'The study before'), step(1, '\u2192', 'The next study'))),
        h('h4', { text: S.title }),
        h('p', { class: 'at-q', text: S.question })),
      reading(S),
      h('div', { class: 'at-under' },
        h('p', { class: 'at-shows' }, h('span', { text: 'What its model shows' }), S.shows),
        h('div', { class: 'cta' }, go, h('a', { class: 'btn', href: `${L.page}#${id}`, text: 'Full screen \u25b6' }),
          h('a', { class: 'btn', href: `${L.url}papers/${id}.pdf`, target: '_blank', rel: 'noopener', text: 'The paper \u2197' }))));
    const here = `#/solved/${L.id}/${id}`;
    if (byHand && location.hash !== here) history.replaceState(null, '', here);
  }
  /** What you'd measure if the idea is right, and if its rival is, at the setting on the dial. */
  function reading(S) {
    const l = lines(S), [lo, hi] = scale(S), idea = h('dd'), rival = h('dd'), set = h('output'), x = { ...S.x }, last = x.stops * x.fine;
    const dial = h('input', { type: 'range', min: '0', max: String(x.stops), step: '1', 'aria-label': `What you\u2019d change: ${S.x.name}` });
    const now = h('i', { class: 'at-now' }), a = h('i', { class: 'p a' }), r = h('i', { class: 'p r' });
    now.append(r, a);
    const plot = h('div', { class: 'at-plot' }, h('span', { class: 'hi', text: say(hi, S.y) }), h('span', { class: 'lo', text: say(lo, S.y) }),
      h('div', { class: 'at-lines' }, draw(['g', l.gap], ...(lo < 0 && hi > 0 ? [['z', `M0 ${l.y(0)}H1000`]] : []), ['r', l.rival], ['i', l.idea]), now));
    function turn() {
      const stop = Number(dial.value), i = stop * x.fine, va = S.idea[i], vr = rivalAt(S, i);
      idea.textContent = say(va, S.y);
      rival.textContent = say(vr, S.y);
      set.textContent = say(x.min + stop * x.step, x);
      now.style.left = `${i / last * 100}%`;
      a.style.top = `${l.y(va) / 10}%`;
      r.style.top = `${l.y(vr) / 10}%`;
      now.style.setProperty('--from', `${Math.min(l.y(va), l.y(vr)) / 10}%`);
      now.style.setProperty('--to', `${100 - Math.max(l.y(va), l.y(vr)) / 10}%`);
      dial.style.setProperty('--at', `${stop / x.stops * 100}%`);
      dial.setAttribute('aria-valuetext', `${set.textContent}. The idea predicts ${idea.textContent}, its rival ${rival.textContent}`);
    }
    dial.value = String(x.start);
    dial.addEventListener('input', turn);
    const drag = e => { const b = now.parentNode.getBoundingClientRect(); dial.value = String(Math.round(Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * x.stops)); turn(); };
    plot.addEventListener('pointerdown', e => { if (e.button) return; plot.setPointerCapture(e.pointerId); drag(e); });
    plot.addEventListener('pointermove', e => { if (plot.hasPointerCapture(e.pointerId)) drag(e); });
    turn();
    return h('div', { class: 'at-read' },
      h('p', { class: 'at-what' }, h('span', { text: 'What you\u2019d measure' }), h('b', { text: S.y.name })),
      h('dl', { class: 'at-two' },
        h('div', { class: 'idea' }, h('dt', null, 'If the idea is right', h('small', { text: S.lines[0] })), idea),
        h('div', { class: 'rival' }, h('dt', null, 'If its rival is', h('small', { text: S.lines[1] })), rival)),
      plot,
      h('div', { class: 'at-dial' }, h('p', { class: 'at-what' }, h('span', { text: 'What you\u2019d change' }), h('b', { text: S.x.name }), set), dial));
  }

  // ------------------------------------------------------------------ putting it on the page
  async function fill() {
    if (!job) job = fetch('daily/data/atlas.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); });
    try {
      studies = (await job).studies;
      drawMap();
      pick(study(wanted) ? wanted : study(todays()) ? todays() : studies[0].id);
    } catch (e) { // the studies didn't arrive: the app has them all too
      job = null;
      map.hidden = true;
      pane.replaceChildren(h('a', { class: 'at-frame', href: L.page, 'aria-label': `Explore ${L.name} full screen` }, h('img', { src: `daily/labs/${L.id}.webp`, alt: '', width: '1280', height: '800', loading: 'lazy' })));
    }
  }
  function mount(where, lab) {
    const same = box === where && L && L.url === lab.url && L.atlas.count === lab.atlas.count && L.lede === lab.lede;
    L = lab;
    if (same) return;
    box = where;
    job = null; open = null;
    map = h('div', { class: 'at-map', role: 'tablist', 'aria-label': `${L.name}\u2019s studies` });
    pane = h('div', { class: 'at-pane', role: 'tabpanel', id: 'atlasPane', tabindex: '-1' });
    const name = L.name.replace(/^The /, 'the ');
    box.replaceChildren(
      h('div', { class: 'labs-head' },
        h('div', null, h('h3', { class: 'sub-h' }, h('span', { text: `${L.name}: ` }), h('span', { text: `${L.kicker[0].toLowerCase()}${L.kicker.slice(1)}` })), h('p', { class: 'at-tag', text: L.tag })),
        h('p', { class: 'section-sub', text: L.lede })),
      map,
      h('div', { class: 'at-foot' },
        h('p', null, h('b', { text: `All ${L.atlas.count} studies. ` }), 'Pick a curve, then turn its dial to see where the idea and its rival part.'),
        h('ul', { class: 'at-key' }, h('li', { class: 'idea', text: 'The idea' }), h('li', { class: 'rival', text: 'Its rival' }), h('li', { text: 'All simulated, each on its own scale' }))),
      pane,
      h('div', { class: 'at-end' },
        h('p', { class: 'caveat', text: L.caveat }),
        L.description ? h('blockquote', { class: 'pr-words' }, h('span', { class: 'k', text: 'In its own words' }), h('span', { text: L.description })) : null,
        h('div', null, L.paper ? labCites(L.paper) : null, h('p', null, h('a', { class: 'more-link', href: L.page, text: `Explore ${name} full screen` })))));
    wireMap();
    if (wanted || typeof IntersectionObserver !== 'function') { fill(); return; }
    const near = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { near.disconnect(); if (!job) fill(); } }, { rootMargin: '900px 0px' });
    near.observe(map);
  }
  /** A link to the atlas, or to one of its studies. */
  function show(id) {
    wanted = /^\d{2,4}$/.test(id || '') ? id : null;
    if (!map) return;
    if (studies.length && tabs.length) { if (wanted && wanted !== open) pick(wanted); } else if (!job) fill();
  }
  return { mount, show };
};
