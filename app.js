'use strict';
// Befolkningen – the content of the app. core.js (stations, stars, sound, events) stays as the starter has it.
// Numbers are rounded; the countries in the pyramids and the transition are invented examples.

const G = game({ id: 'befolkningen', stations: [
  { id: 'where', max: 6, start: startWhere },
  { id: 'pyr', max: 6, start: startPyr },
  { id: 'trans', max: 6, start: startTrans },
  { id: 'push', max: 8, start: startPush },
  { id: 'chain', max: 5, start: startChain },
  { id: 'quiz', max: 8, start: startQuiz },
] });
const { feedback, finish } = G;

// ---------- shared helpers ----------

// Show a station's play area again and empty its result
function reset(sid) {
  const sec = $(sid); sec.querySelector('.play').hidden = false; $(sid + '-res').innerHTML = '';
  sec.querySelectorAll('.next').forEach((b) => { b.hidden = true; });
}
// End a round: hide the play area and show the result with stars (finish reports round_done)
function end(sid, got, max, text) {
  $(sid).querySelector('.play').hidden = true;
  finish(sid, got, max, $(sid + '-res'), text);
  const res = $(sid + '-res'); const pct = got / max;
  const stars = pct === 1 ? '⭐⭐⭐' : pct >= 0.7 ? '⭐⭐' : pct >= 0.4 ? '⭐' : '';
  if (stars) res.querySelector('.done')?.insertAdjacentHTML('afterbegin', `<span class="big-stars" aria-label="${stars.length} stjärnor">${stars}</span>`);
}
const verdict = (got, max) => (got === max ? 'Full pott!' : got >= max * 0.7 ? 'Snyggt jobbat.' : 'Kör igen – uppgifterna blandas varje gång.');

// Show the "next" button of a station and run fn when it is pressed
function next(sid, fn, label = 'Nästa') {
  const b = $(sid + '-next'); b.textContent = label; b.hidden = false;
  b.onclick = () => { b.hidden = true; fn(); };
  setTimeout(() => b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50);
}

// One-try choice buttons: answers[0] is right. Marks ✔ and ✘ (never colour alone), calls back with ok.
function pick(box, answers, done) {
  box.innerHTML = ''; let over = false; const btns = [];
  for (const a of shuffle(answers)) {
    const b = document.createElement('button'); b.type = 'button'; b.innerHTML = a; btns.push([b, a]);
    b.onclick = () => {
      if (over) return; over = true;
      const ok = a === answers[0];
      b.classList.add(ok ? 'right' : 'wrong');
      if (!ok) { btns.find(([, x]) => x === answers[0])[0].classList.add('right'); G.sk('hint'); }
      btns.forEach(([x]) => { x.disabled = true; });
      done(ok);
    };
    box.append(b);
  }
}

// A card that is dragged to one of two bins (or a bin is tapped). onPick(index of the bin).
function sorter(cardEl, bins, onPick) {
  let active = true; let drag = null;
  const over = (x, y) => bins.findIndex((b) => { const r = b.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
  const mark = (i) => bins.forEach((b, k) => b.classList.toggle('hot', k === i));
  const down = (e) => { if (!active) return; drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; cardEl.setPointerCapture(e.pointerId); cardEl.classList.add('dragging'); };
  const move = (e) => { if (!drag || e.pointerId !== drag.id) return; cardEl.style.transform = `translate(${e.clientX - drag.x}px, ${e.clientY - drag.y}px) rotate(${(e.clientX - drag.x) / 30}deg)`; mark(over(e.clientX, e.clientY)); };
  const up = (e) => {
    if (!drag || e.pointerId !== drag.id) return; const i = over(e.clientX, e.clientY); drag = null;
    cardEl.classList.remove('dragging'); mark(-1);
    if (i >= 0 && active) choose(i); else cardEl.style.transform = '';
  };
  const choose = (i) => { if (!active) return; active = false; onPick(i); };
  cardEl.onpointerdown = down; cardEl.onpointermove = move; cardEl.onpointerup = up; cardEl.onpointercancel = up;
  bins.forEach((b, i) => { b.onclick = () => choose(i); b.disabled = false; });
  return { reset() { active = true; cardEl.style.transform = ''; cardEl.classList.remove('gone'); bins.forEach((b) => { b.disabled = false; b.classList.remove('right', 'wrong'); }); },
    lock(right, chosen) { bins.forEach((b) => { b.disabled = true; }); bins[right].classList.add('right'); if (chosen !== right) bins[chosen].classList.add('wrong'); cardEl.classList.add('gone'); } };
}

// ---------- Station 1: where do people live? ----------
// [place, 0 = dense / 1 = sparse, factor, why]
const PLACES = [
  ['Nildalen i Egypten – en smal grön remsa längs en flod mitt i öknen', 0, 'vatten', 'Nästan alla egyptier bor nära Nilen. Floden ger vatten och bördig jord – runt omkring är det öken.'],
  ['Gangesslätten i norra Indien – platt, bördig jord och monsunregn', 0, 'jord och regn', 'Flodslätten är platt och bördig, och monsunen ger regn. Där kan många odla – och många bor.'],
  ['Kustslätten i östra Kina – platt land nära havet och stora hamnar', 0, 'terräng och handel', 'Platt mark, bördig jord och hamnar för handel. Kinas folk bor till största delen i öster.'],
  ['Java i Indonesien – vulkanisk jord och regn året runt', 0, 'jord och klimat', 'Vulkanaska gör jorden mycket bördig och värmen och regnet ger flera skördar om året. Java är en av världens tätast befolkade öar.'],
  ['Floddeltat i Bangladesh – låglänt, översvämmas ofta men är mycket bördigt', 0, 'vatten och jord', 'Floderna lämnar ny bördig jord. Trots översvämningarna bor väldigt många här – Bangladesh är ett av världens tätast befolkade länder.'],
  ['Nederländerna – platt land vid havet med stora hamnar och städer', 0, 'terräng och handel', 'Platt mark, milt klimat och läge vid havet och stora floder har gjort landet till en handelsplats där många bor tätt.'],
  ['Mälardalen – milt klimat för att vara Sverige, jordbruksmark och många jobb', 0, 'klimat och jobb', 'Jämfört med norra Sverige är klimatet milt och jorden bra. Här ligger Stockholm och flera andra städer.'],
  ['Japans kustslätter – bergen tar upp det mesta av landet', 0, 'terräng', 'Japan är bergigt, så nästan alla bor tätt på de platta kustslätterna. Där ligger de stora städerna.'],
  ['Floddalen kring Eufrat och Tigris – vatten mitt i ett torrt område', 0, 'vatten', 'Här fanns några av de första städerna. Floderna gav vatten till bevattning i ett annars torrt landskap.'],
  ['Ett område i Västeuropa med regn året runt, platt jordbruksmark och många städer', 0, 'klimat och terräng', 'Tempererat klimat utan torka och sträng kyla, plus platt mark, gör det lätt att odla och bygga.'],
  ['Sahara – nästan inget regn och mycket heta dagar', 1, 'vatten', 'Utan vatten går det inte att odla. Folk bor främst vid oaser och floder.'],
  ['Antarktis – en kontinent täckt av is', 1, 'klimat', 'Ingen bor där fast – bara forskare som stannar en tid. Det är för kallt för att odla något.'],
  ['Grönlands inland – en tjock inlandsis', 1, 'klimat', 'Isen täcker det mesta av ön. De få som bor på Grönland bor längs kusten.'],
  ['Amazonas regnskog – tät skog och näringsfattig jord', 1, 'terräng och jord', 'Skogen är svår att ta sig fram i och jorden blir snabbt utarmad när skogen huggs ner. Relativt få bor här.'],
  ['Sibirien – lång och mycket kall vinter, marken fryst året runt', 1, 'klimat', 'Kylan och tjälen gör det svårt att odla och bygga. De flesta ryssar bor längre västerut.'],
  ['Tibetanska högplatån – högt, kallt och tunn luft', 1, 'terräng och klimat', 'På så hög höjd är det kallt och växtsäsongen kort. Få kan odla där.'],
  ['Australiens inland – torrt, varmt och långt till allt', 1, 'vatten', 'Inlandet är torrt. De flesta australiensare bor längs kusterna, främst i sydost.'],
  ['Den svenska fjällvärlden – kallt, bergigt och kort sommar', 1, 'terräng och klimat', 'Branta berg, kyla och kort växtsäsong. Här finns renskötsel och turism, men få invånare.'],
  ['Norra Kanada – tundra och lång vinter', 1, 'klimat', 'Marken är frusen stora delar av året. Nästan alla kanadensare bor nära gränsen mot USA i söder.'],
  ['Gobiöknen – torrt, med iskalla vintrar', 1, 'vatten och klimat', 'Lite regn och stora skillnader i temperatur gör det svårt att odla. Här bor väldigt få.'],
];
function startWhere() {
  reset('where');
  const qs = shuffle(PLACES).slice(0, 6); let i = 0; let got = 0;
  const card = $('where-card'); const bins = [$('where-b0'), $('where-b1')];
  const s = sorter(card, bins, (k) => {
    const [, right, factor, why] = qs[i]; const ok = k === right; if (ok) got++; else G.sk('hint');
    s.lock(right, k);
    feedback($('where-fb'), ok, `${ok ? '✔ Rätt!' : `✘ Inte riktigt – här bor <b>${right ? 'få' : 'många'}</b>.`} <b>Faktor: ${factor}.</b> ${why}`);
    next('where', () => { i++; if (i < qs.length) show(); else end('where', got, qs.length, `rätt. ${verdict(got, qs.length)}`); }, i < qs.length - 1 ? 'Nästa plats' : 'Se resultatet');
  });
  const show = () => { $('where-count').textContent = `${i + 1}/${qs.length}`; card.textContent = qs[i][0]; $('where-fb').textContent = ''; $('where-fb').className = 'feedback'; s.reset(); };
  show();
}

// ---------- Station 2: population pyramids ----------
const AGES = ['75+', '60–74', '45–59', '30–44', '15–29', '0–14'];   // top to bottom, as a pyramid is drawn
// Typical shares (%) per age group, youngest first, for each stage – rounded and invented
const SHAPES = {
  2: [42, 27, 16, 9, 4, 2],
  3: [30, 26, 20, 13, 8, 3],
  4: [17, 18, 20, 20, 16, 9],
  5: [12, 15, 18, 22, 20, 13],
};
const STAGE_TEXT = {
  2: 'Stadium 2: många barn föds, färre dör – befolkningen växer snabbt',
  3: 'Stadium 3: födelsetalet sjunker – befolkningen växer allt långsammare',
  4: 'Stadium 4: få föds och få dör – befolkningen står nästan still',
  5: 'Stadium 5: färre föds än dör – befolkningen krymper',
};
const NAMES = ['Land A', 'Land B', 'Land C', 'Land D', 'Land E', 'Land F', 'Land G'];
const BUILD = {
  grow: { label: 'en <b>växande</b> befolkning: många barn, få äldre (pyramidform)',
    test: (v) => { for (let k = 0; k < 5; k++) if (v[k] <= v[k + 1]) return `Varje åldersgrupp ska vara mindre än den under: <b>${AGES[5 - k - 1]}</b> är inte mindre än <b>${AGES[5 - k]}</b>.`; return v[0] >= 2 * v[3] ? '' : 'Basen behöver vara bredare: 0–14 år ska vara minst dubbelt så stor som 45–59 år.'; },
    why: 'En bred bas betyder att många barn föds. Smal topp: få blir gamla. Så ser det ut i stadium 2 och tidigt i stadium 3.' },
  still: { label: 'en <b>stabil</b> befolkning: ungefär lika många i alla åldrar upp till 60, sedan färre (klockform)',
    test: (v) => { const m = (v[0] + v[1] + v[2] + v[3]) / 4; if (v.slice(0, 4).some((x) => Math.abs(x - m) > m * 0.25)) return 'Grupperna från 0–14 till 45–59 år ska vara ungefär lika stora.'; return v[5] < v[3] && v[5] < v[0] ? '' : 'Den äldsta gruppen, 75+, ska vara mindre än de yngre.'; },
    why: 'Lika breda staplar betyder att ungefär lika många föds varje år och att de flesta lever länge. Typiskt för stadium 4.' },
  shrink: { label: 'en <b>krympande</b> befolkning: färre barn än vuxna i medelåldern (urnform)',
    test: (v) => (v[0] < v[2] && v[0] < v[3] && v[1] < v[3] ? '' : 'Basen ska vara smal: 0–14 och 15–29 år ska vara mindre än 45–59 år.'),
    why: 'En smal bas betyder att det föds färre barn än förr. När de stora grupperna blir gamla dör fler än det föds – stadium 5.' },
};
const share = (v) => { const s = v.reduce((a, b) => a + b, 0); return v.map((x) => Math.round((100 * x) / s)); };
// Draw a pyramid. values youngest first; editable gives sliders on the bars.
function drawPyramid(values, editable, onChange) {
  const board = $('pyr-board'); board.innerHTML = ''; board.classList.toggle('edit', editable);
  const v = [...values]; const max = editable ? 100 : Math.max(...values);
  const rows = [];
  for (let r = 0; r < 6; r++) {
    const k = 5 - r;   // index in v (youngest first)
    const row = document.createElement('div'); row.className = 'prow';
    row.innerHTML = `<span class="age">${AGES[r]}</span><div class="track"><div class="pbar"></div></div><span class="pct"></span>`;
    const track = row.querySelector('.track');
    if (editable) {
      track.setAttribute('role', 'slider'); track.tabIndex = 0;
      track.setAttribute('aria-label', `Åldersgrupp ${AGES[r]} år`); track.setAttribute('aria-valuemin', '0'); track.setAttribute('aria-valuemax', '100');
      const set = (x) => { const rc = track.getBoundingClientRect(); const half = rc.width / 2; v[k] = Math.max(4, Math.min(100, Math.round((Math.abs(x - (rc.left + half)) / half) * 100))); paint(); onChange?.(v); };
      track.onpointerdown = (e) => { track.setPointerCapture(e.pointerId); track.classList.add('dragging'); set(e.clientX); };
      track.onpointermove = (e) => { if (track.hasPointerCapture(e.pointerId)) set(e.clientX); };
      track.onpointerup = track.onpointercancel = () => track.classList.remove('dragging');
      track.onkeydown = (e) => { const d = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key]; if (d) { e.preventDefault(); v[k] = Math.max(4, Math.min(100, v[k] + d)); paint(); } };
    }
    rows.push([row, k]); board.append(row);
  }
  function paint() {
    const p = share(v);
    for (const [row, k] of rows) {
      row.querySelector('.pbar').style.width = `${(100 * v[k]) / max}%`;
      row.querySelector('.pct').textContent = `${p[k]} %`;
      row.querySelector('.track').setAttribute('aria-valuenow', String(v[k]));
      row.querySelector('.track').setAttribute('aria-valuetext', `${p[k]} procent`);
    }
  }
  paint();
  return v;
}
function noisy(stage) { return SHAPES[stage].map((x) => Math.max(1, x + Math.round((Math.random() - 0.5) * 4))); }
function readTask() {
  const stage = 2 + Math.floor(Math.random() * 4); const v = noisy(stage); const p = share(v); const name = shuffle(NAMES)[0];
  const kind = Math.floor(Math.random() * 3);
  const others = [2, 3, 4, 5].filter((s) => s !== stage);
  if (kind === 0) return { stage, v, q: `Här är ${name}:s befolkningspyramid. Vilket stadium i den demografiska transitionen passar bäst?`,
    answers: [STAGE_TEXT[stage], ...others.map((s) => STAGE_TEXT[s])], why: `Titta på basen: 0–14 år är ${p[0]} % och 60 år och äldre är ${p[4] + p[5]} %. ${STAGE_TEXT[stage]}.` };
  if (kind === 1) {
    const right = Math.round(p[0] / 5) * 5; const opts = [right, right + 15, right - 10 > 0 ? right - 10 : right + 25, right + 30].map((x) => `ungefär ${x} %`);
    return { stage, v, q: `Läs av ${name}:s pyramid: hur stor andel av befolkningen är under 15 år?`, answers: opts,
      why: `Den nedersta stapeln, 0–14 år, är ${p[0]} % – alltså ungefär ${right} %. ${stage <= 3 ? 'En så stor andel barn betyder att befolkningen växer.' : 'En liten andel barn betyder att befolkningen inte växer av sig själv.'}` };
  }
  const SAY = {
    2: ['Landet behöver bygga många nya skolor de närmaste åren', 'Pensioner till de äldre är landets största utgift', 'Det föds för få barn för att skolorna ska fyllas'],
    3: ['Det föds fortfarande många barn, men färre än för en generation sedan', 'Det dör fler än det föds varje år', 'Nästan ingen blir äldre än 60 år'],
    4: ['Ungefär lika många finns i varje åldersgrupp upp till 60 år', 'Hälften av befolkningen är barn', 'Befolkningen fördubblas på några årtionden'],
    5: ['Vården och omsorgen om äldre behöver växa när de stora grupperna blir gamla', 'Landet har brist på platser i förskolan för alla barn', 'Befolkningen växer snabbt av sig själv'],
  };
  return { stage, v, q: `Vad stämmer bäst för ${name}, utifrån pyramiden?`, answers: SAY[stage],
    why: `Pyramiden passar ${STAGE_TEXT[stage].toLowerCase()}. 0–14 år: ${p[0]} %, 60+ år: ${p[4] + p[5]} %.` };
}
function startPyr() {
  reset('pyr');
  const build = shuffle(['grow', 'still', 'shrink']);
  const tasks = shuffle([...build.map((b) => ({ build: b })), readTask(), readTask(), readTask()]);
  let i = 0; let got = 0;
  const after = (ok, html) => {
    if (ok) got++;
    feedback($('pyr-fb'), ok, html);
    next('pyr', () => { i++; if (i < tasks.length) show(); else end('pyr', got, tasks.length, `rätt. ${verdict(got, tasks.length)}`); }, i < tasks.length - 1 ? 'Nästa pyramid' : 'Se resultatet');
  };
  const show = () => {
    const t = tasks[i]; $('pyr-count').textContent = `${i + 1}/${tasks.length}`; $('pyr-fb').textContent = ''; $('pyr-fb').className = 'feedback';
    $('pyr-choices').innerHTML = ''; $('pyr-check').hidden = true;
    if (t.build) {
      const B = BUILD[t.build];
      $('pyr-task').innerHTML = `Dra i staplarna och bygg ${B.label}.`;
      // start from a shape that does not already pass
      const start = { grow: [30, 34, 36, 32, 24, 14], still: [70, 55, 40, 28, 16, 8], shrink: [70, 55, 40, 28, 16, 8] }[t.build];
      const v = drawPyramid(start, true);
      let tries = 0;
      $('pyr-check').hidden = false;
      $('pyr-check').onclick = () => {
        const why = B.test(v);
        if (!why) { $('pyr-check').hidden = true; $('pyr-board').classList.add('locked'); after(tries === 0, `✔ Snyggt – det är ${B.label.split(':')[0]}. ${B.why}`); return; }
        tries++; G.sk('hint');
        if (tries >= 3) {   // show a correct shape and explain
          $('pyr-check').hidden = true; const model = { grow: SHAPES[2], still: SHAPES[4], shrink: SHAPES[5] }[t.build];
          drawPyramid(model, false); $('pyr-board').classList.add('locked');
          after(false, `✘ Så här kan den se ut. ${B.why}`);
          return;
        }
        feedback($('pyr-fb'), false, `✘ Nästan. ${why} Prova igen.`);
      };
    } else {
      $('pyr-task').innerHTML = t.q;
      drawPyramid(t.v, false);
      pick($('pyr-choices'), t.answers, (ok) => after(ok, `${ok ? '✔ Rätt!' : '✘ Inte riktigt.'} ${t.why}`));
    }
  };
  show();
}

// ---------- Station 3: the demographic transition ----------
// A schematic model: births and deaths per 1 000 inhabitants and year, x from 0 to 1, five stages of 0.2
const ease = (a, b, t) => a + (b - a) * (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, t)))) / 2;
function births(x) { if (x < 0.2) return 40 + 1.5 * Math.sin(x * Math.PI * 10); if (x < 0.4) return 40; if (x < 0.6) return ease(40, 14, (x - 0.4) / 0.2); if (x < 0.8) return ease(14, 11, (x - 0.6) / 0.2); return ease(11, 8, (x - 0.8) / 0.2); }
function deaths(x) { if (x < 0.2) return 38 + 1.5 * Math.sin(x * 47); if (x < 0.4) return ease(38 + 1.5 * Math.sin(0.2 * 47), 14, (x - 0.2) / 0.2); if (x < 0.6) return ease(14, 10, (x - 0.4) / 0.2); if (x < 0.8) return ease(10, 11, (x - 0.6) / 0.2); return ease(11, 12.5, (x - 0.8) / 0.2); }
const stageAt = (x) => Math.min(5, Math.floor(x / 0.2) + 1);
const TRANS_DESC = {
  1: ['Många barn föds, men många dör också – av svält och sjukdomar. Befolkningen växer nästan inte alls.',
    'Ett jordbrukssamhälle för länge sedan: stora familjer, men en dålig skörd eller en epidemi tar många liv.',
    'Både födelsetalet och dödstalet är höga och hoppar upp och ner från år till år.'],
  2: ['Rent vatten och vaccin gör att färre dör, men familjerna får lika många barn som förut. Befolkningen ökar snabbt.',
    'Dödstalet faller kraftigt. Födelsetalet ligger kvar på en hög nivå.',
    'Barnadödligheten har sjunkit, men det tar tid innan vanorna kring hur många barn man skaffar ändras.'],
  3: ['Fler flyttar till städer och fler flickor går längre i skolan. Familjerna blir mindre och födelsetalet sjunker.',
    'Dödstalet är redan lågt. Nu sjunker födelsetalet, och befolkningen växer allt långsammare.',
    'Preventivmedel blir vanliga, och barn behövs inte längre som arbetskraft på gården.'],
  4: ['Både födelsetalet och dödstalet är låga. Utan flyttningar ändras befolkningen nästan inte.',
    'De flesta lever länge och familjerna är små. Födda och döda är ungefär lika många varje år.',
    'Ett rikt land med låga och jämna födelse- och dödstal.'],
  5: ['Det dör fler än det föds. Utan invandring minskar befolkningen.',
    'Befolkningen är gammal, och födelsetalet ligger under dödstalet.',
    'Skolor stängs i brist på elever, behovet av äldreomsorg växer – och fler dör än föds.'],
};
const TRANS_WHY = {
  1: 'Stadium 1: högt födelsetal och högt dödstal – de tar ut varandra, så befolkningen växer knappt.',
  2: 'Stadium 2: dödstalet sjunker (bättre mat, rent vatten, vård), men födelsetalet är kvar högt – befolkningen växer snabbt.',
  3: 'Stadium 3: födelsetalet sjunker efter dödstalet (utbildning, städer, preventivmedel) – tillväxten bromsar.',
  4: 'Stadium 4: lågt födelsetal och lågt dödstal – befolkningen står nästan still.',
  5: 'Stadium 5: födelsetalet har sjunkit under dödstalet – befolkningen krymper om inte fler flyttar in.',
};
function transChart() {
  const W = 400; const H = 230; const L = 34; const R = 8; const T = 26; const B = 30; const pw = W - L - R; const ph = H - T - B;
  const X = (x) => L + x * pw; const Y = (v) => T + ph - (v / 45) * ph;
  const line = (f) => Array.from({ length: 101 }, (_, k) => `${X(k / 100).toFixed(1)},${Y(f(k / 100)).toFixed(1)}`).join(' ');
  // population: start small, add births minus deaths
  let pop = 1; const pts = [];
  for (let k = 0; k <= 100; k++) { const x = k / 100; pop *= 1 + (births(x) - deaths(x)) / 1000 * 1.6; pts.push([x, pop]); }
  const pmax = Math.max(...pts.map((p) => p[1]));
  const popLine = pts.map(([x, p]) => `${X(x).toFixed(1)},${(T + ph - (p / pmax) * ph * 0.92).toFixed(1)}`).join(' ');
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Modellen över den demografiska transitionen: födelsetal, dödstal och befolkning i fem stadier">`;
  for (let k = 0; k < 5; k++) s += `<rect x="${X(k * 0.2)}" y="${T}" width="${pw * 0.2}" height="${ph}" fill="${k % 2 ? '#e9efee' : '#f7f8f6'}"/><text x="${X(k * 0.2 + 0.1)}" y="${H - 10}" text-anchor="middle" class="st">${k + 1}</text>`;
  for (const v of [0, 20, 40]) s += `<text x="${L - 5}" y="${Y(v) + 4}" text-anchor="end" class="ax">${v}</text><line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#0001"/>`;
  s += `<text x="${L - 30}" y="${T - 10}" class="ax">per 1 000</text>`;
  s += `<polyline points="${popLine}" fill="none" stroke="#7a8a8c" stroke-width="2.5" stroke-dasharray="2 5" stroke-linecap="round"/>`;
  s += `<polyline points="${line(births)}" fill="none" stroke="#d9682b" stroke-width="4" stroke-linejoin="round"/>`;
  s += `<polyline points="${line(deaths)}" fill="none" stroke="#1d5c63" stroke-width="4" stroke-linejoin="round" stroke-dasharray="10 5"/>`;
  s += `<g id="trans-mark"><line y1="${T}" y2="${T + ph}" stroke="#1b2440" stroke-width="2"/><circle r="11" cy="${T + ph / 2}" fill="#1b2440"/><path d="M-5 ${T + ph / 2}h10M-3 ${T + ph / 2 - 3}l-3 3 3 3M3 ${T + ph / 2 - 3}l3 3-3 3" stroke="#fff" stroke-width="1.6" fill="none"/></g>`;
  s += '</svg>';
  s += '<p class="keys"><span><i class="k-b"></i>födelsetal</span><span><i class="k-d"></i>dödstal</span><span><i class="k-p"></i>befolkning</span></p>';
  return { html: s, X, pw, L, W };
}
function startTrans() {
  reset('trans');
  // six tasks, never the same stage three times: three numeric, three described
  const stages = shuffle([1, 2, 3, 4, 5, ...shuffle([2, 3, 4, 5]).slice(0, 1)]);
  const tasks = stages.map((st, k) => {
    if (k % 2 === 0) {
      const x = (st - 1) * 0.2 + 0.06 + Math.random() * 0.08; const b = Math.round(births(x)); const d = Math.round(deaths(x));
      return { st, text: `${shuffle(NAMES)[0]}: födelsetal <b>${b}</b> och dödstal <b>${d}</b> per 1 000 invånare och år. Dra markören dit landet passar i modellen.` };
    }
    return { st, text: `${shuffle(TRANS_DESC[st])[0]} <br>Dra markören dit landet passar i modellen.` };
  });
  const ch = transChart(); $('trans-chart').innerHTML = ch.html;
  const svg = $('trans-chart').querySelector('svg'); const mark = svg.querySelector('#trans-mark');
  let x = 0.5; let locked = false;
  const place = () => {
    mark.setAttribute('transform', `translate(${ch.X(x)},0)`);
    const b = births(x); const d = deaths(x); const n = (b - d) / 10;
    $('trans-read').innerHTML = `Stadium <b>${stageAt(x)}</b> · födda <b>${fmt(b)}</b> · döda <b>${fmt(d)}</b> per 1 000 · befolkningen ${n > 0.15 ? `växer ${fmt(n, 1)} % per år` : n < -0.15 ? `minskar ${fmt(-n, 1)} % per år` : 'står nästan still'}`;
  };
  const toX = (cx) => { const r = svg.getBoundingClientRect(); const sx = ((cx - r.left) / r.width) * ch.W; x = Math.max(0.005, Math.min(0.995, (sx - ch.L) / ch.pw)); place(); };
  svg.onpointerdown = (e) => { if (locked) return; svg.setPointerCapture(e.pointerId); toX(e.clientX); };
  svg.onpointermove = (e) => { if (!locked && svg.hasPointerCapture(e.pointerId)) toX(e.clientX); };
  svg.tabIndex = 0; svg.onkeydown = (e) => { const d = { ArrowRight: 0.02, ArrowLeft: -0.02 }[e.key]; if (d && !locked) { e.preventDefault(); x = Math.max(0.005, Math.min(0.995, x + d)); place(); } };
  let i = 0; let got = 0;
  const show = () => {
    locked = false; $('trans-chart').classList.remove('locked');
    $('trans-count').textContent = `${i + 1}/${tasks.length}`; $('trans-task').innerHTML = tasks[i].text;
    $('trans-fb').textContent = ''; $('trans-fb').className = 'feedback'; $('trans-check').hidden = false; x = 0.5; place();
  };
  $('trans-check').onclick = () => {
    if (locked) return; locked = true; $('trans-chart').classList.add('locked'); $('trans-check').hidden = true;
    const t = tasks[i]; const ok = stageAt(x) === t.st; if (ok) got++; else G.sk('hint');
    feedback($('trans-fb'), ok, ok ? `✔ Rätt – stadium ${t.st}. ${TRANS_WHY[t.st]}` : `✘ Du valde stadium ${stageAt(x)}, men landet passar i stadium ${t.st}. ${TRANS_WHY[t.st]}`);
    next('trans', () => { i++; if (i < tasks.length) show(); else end('trans', got, tasks.length, `rätt. ${verdict(got, tasks.length)}`); }, i < tasks.length - 1 ? 'Nästa land' : 'Se resultatet');
  };
  show();
}

// ---------- Station 4: push and pull ----------
const SCENES = [
  'Sara bor i en liten by och funderar på att flytta – till en storstad eller till ett annat land.',
  'En familj funderar på att lämna sitt hemland och flytta till ett nytt land.',
  'Jonas, 19 år, bor på en liten ort i Norrland och funderar på att flytta söderut.',
];
// [factor, 0 = push / 1 = pull, why]
const FACTORS = [
  ['Krig bryter ut där man bor', 0, 'Krig tvingar människor att fly. Den som flyr undan krig eller förföljelse kan få skydd som flykting.'],
  ['Man förföljs för sin religion eller sina åsikter', 0, 'Förföljelse driver bort – det är en påtvingad flytt, inte ett fritt val.'],
  ['Det finns inga jobb hemma', 0, 'Arbetslöshet driver bort. Det är en av de vanligaste orsakerna till att unga flyttar.'],
  ['Torka förstör skörden flera år i rad', 0, 'När jorden inte ger mat måste bönder söka försörjning någon annanstans.'],
  ['Översvämningar kommer allt oftare', 0, 'Naturkatastrofer och klimatförändringar kan göra en plats svår att bo på.'],
  ['Familjen är mycket fattig', 0, 'Fattigdom driver bort – men de allra fattigaste har ofta inte råd att flytta långt.'],
  ['Den närmaste gymnasieskolan ligger tio mil bort', 0, 'Brist på skolor driver unga från landsbygden.'],
  ['Sjukvården hemma är dålig och långt borta', 0, 'Dålig service hemma är en pushfaktor.'],
  ['Man diskrimineras på grund av vem man är', 0, 'Diskriminering gör att man inte får samma chanser – det driver bort.'],
  ['Det finns nästan inget att göra på fritiden för unga', 0, 'Brist på nöjen och fritid är en vanlig pushfaktor för unga på små orter.'],
  ['Korruption gör att man måste muta för att få hjälp', 0, 'När staten inte fungerar tappar människor framtidstro – det driver bort.'],
  ['Jordbruket behöver allt färre arbetare', 0, 'Maskiner gör jobbet. De som blir över söker jobb i städerna.'],
  ['Hyrorna stiger så att man inte har råd att bo kvar', 0, 'Höga boendekostnader driver bort – ibland från städer ut till förorter och mindre orter.'],
  ['Det finns lediga jobb', 1, 'Jobb lockar. Arbetskraftsinvandring och flytt till städer handlar ofta om jobb.'],
  ['Lönerna är högre', 1, 'Högre lön lockar – och gör det möjligt att skicka pengar hem till familjen.'],
  ['Det är fred och tryggt', 1, 'Säkerhet lockar, särskilt för den som flyr från krig.'],
  ['Det finns ett universitet med utbildningen man vill gå', 1, 'Utbildning lockar unga till städer med högskolor.'],
  ['Sjukvården är bra', 1, 'God vård lockar, till exempel för familjer med barn eller sjuka.'],
  ['Släkt och vänner bor redan där', 1, 'Ett nätverk gör det lättare att hitta bostad och jobb. Därför flyttar många dit andra redan bor.'],
  ['Man får säga vad man tycker och rösta i fria val', 1, 'Demokrati och frihet lockar.'],
  ['Det finns konserter, kaféer och mycket att göra', 1, 'Storstadens utbud lockar, särskilt unga.'],
  ['Landet behöver arbetskraft och välkomnar den', 1, 'Länder med brist på arbetskraft lockar invandrare med jobb och arbetstillstånd.'],
  ['Det finns bra bostäder att få', 1, 'Tillgång till bostad lockar och gör flytten möjlig.'],
  ['Det finns skolor för barnen', 1, 'Goda skolor lockar familjer.'],
  ['Klimatet är milt och marken bördig', 1, 'Ett bra klimat och god jord lockar, särskilt den som lever av jordbruk.'],
  ['Det finns pendeltåg så man når många jobb', 1, 'Goda kommunikationer gör en plats mer lockande.'],
];
function startPush() {
  reset('push');
  const qs = [...shuffle(FACTORS.filter((f) => f[1] === 0)).slice(0, 4), ...shuffle(FACTORS.filter((f) => f[1] === 1)).slice(0, 4)];
  const order = shuffle(qs); let i = 0; let got = 0;
  $('push-task').innerHTML = `${shuffle(SCENES)[0]} Är faktorn <b>push</b> (driver bort) eller <b>pull</b> (lockar)? Dra eller tryck.`;
  const card = $('push-card'); const bins = [$('push-b0'), $('push-b1')];
  const s = sorter(card, bins, (k) => {
    const [, right, why] = order[i]; const ok = k === right; if (ok) got++; else G.sk('hint');
    s.lock(right, k);
    feedback($('push-fb'), ok, `${ok ? '✔ Rätt!' : `✘ Det är en <b>${right ? 'pullfaktor' : 'pushfaktor'}</b>.`} ${why}`);
    next('push', () => { i++; if (i < order.length) show(); else end('push', got, order.length, `rätt. ${verdict(got, order.length)}`); }, i < order.length - 1 ? 'Nästa faktor' : 'Se resultatet');
  });
  const show = () => { $('push-count').textContent = `${i + 1}/${order.length}`; card.textContent = order[i][0]; $('push-fb').textContent = ''; $('push-fb').className = 'feedback'; s.reset(); };
  show();
}

// ---------- Station 5: cause and effect chains ----------
// [topic, four steps in order, why]
const CHAINS = [
  ['Urbanisering', ['Jordbruket får fler maskiner', 'Det behövs färre som arbetar på gårdarna', 'Unga flyttar till staden för att få jobb', 'Staden växer'], 'Det här har hänt i nästan alla länder: när jordbruket blir effektivare flyttar folk till städerna.'],
  ['Staden växer för snabbt', ['Många flyttar till en storstad på kort tid', 'Bostäderna räcker inte till', 'Folk bygger egna hus av det som finns, på mark de inte äger', 'Informella bosättningar (slumområden) växer i stadens utkant'], 'När inflyttningen går fortare än bostadsbyggandet växer informella bosättningar utan vatten, avlopp och el.'],
  ['Avfolkning', ['Unga flyttar från en liten ort', 'Andelen äldre på orten ökar', 'Det blir färre barn i skolan', 'Skolan läggs ner och fler familjer flyttar'], 'Utflyttning kan bli en ond cirkel: när servicen försvinner flyttar ännu fler.'],
  ['Torka och flykt', ['Torka slår ut skördarna flera år i rad', 'Bönderna förlorar sin inkomst', 'Många flyttar till staden eller till ett annat land', 'Trycket på stadens jobb och bostäder ökar'], 'Miljö och klimat kan vara pushfaktorer – och flytten påverkar också platsen man kommer till.'],
  ['Pengar hem', ['Ett land har brist på arbetskraft', 'Landet lockar invandrare med jobb', 'Invandrarna arbetar och tjänar pengar', 'De skickar pengar hem till familjen'], 'Pengar som skickas hem kallas remitteringar. För en del länder är de en stor del av ekonomin.'],
  ['Kompetensflykt', ['Många läkare och sjuksköterskor flyttar utomlands', 'Hemlandet får för få utbildade', 'Sjukvården hemma blir sämre', 'Ännu fler vill flytta därifrån'], 'När de utbildade lämnar ett land kallas det kompetensflykt (brain drain). Det kan förstärka sig självt.'],
  ['Krig', ['Ett krig bryter ut', 'Människor flyr för sina liv', 'De flesta hamnar först i ett grannland', 'Flyktingläger växer nära gränsen'], 'De flesta som flyr stannar i sitt eget land eller i ett grannland – få kommer långt bort.'],
  ['Staden och trafiken', ['Staden växer', 'Det blir fler bilar på vägarna', 'Luften blir sämre och resorna tar längre tid', 'Staden bygger ut kollektivtrafik och cykelvägar'], 'Urbanisering ger problem, men också lösningar: täta städer kan få bra kollektivtrafik.'],
  ['En åldrande befolkning', ['Familjer får färre barn och människor lever längre', 'Befolkningen blir äldre', 'Det blir färre i arbetsför ålder per pensionär', 'Fler behövs i vården – landet kan behöva invandring'], 'Så ser det ut i stadium 4 och 5: en åldrande befolkning ger brist på arbetskraft.'],
  ['Transitionen', ['Sjukvård och rent vatten blir bättre', 'Färre barn dör', 'Befolkningen växer snabbt ett tag', 'Efter en tid väljer familjer att få färre barn'], 'Det är den demografiska transitionen: först sjunker dödstalet, sedan födelsetalet.'],
  ['Utbildning', ['Flickor går längre i skolan', 'De får barn senare i livet', 'Födelsetalet sjunker', 'Befolkningsökningen bromsas'], 'Utbildning, särskilt för flickor och kvinnor, hänger ihop med färre barn per kvinna och högre levnadsstandard.'],
  ['En ny fabrik', ['Ett företag bygger en fabrik i en stad', 'Det behövs många arbetare', 'Folk flyttar dit från landsbygden', 'Det byggs nya bostäder och skolor'], 'Jobb är en stark pullfaktor – och inflyttningen tvingar staden att växa.'],
  ['Havet stiger', ['Havsnivån stiger och kusten översvämmas oftare', 'Det blir svårt att bo kvar i lågt liggande byar', 'Människor flyttar inåt landet eller till städer', 'Klimatet blir en orsak till migration'], 'Klimatförändringar kan driva människor att flytta – oftast inom det egna landet.'],
  ['Pendling', ['Det byggs en snabb tågförbindelse till storstaden', 'Det går att pendla till jobb i staden', 'Barnfamiljer flyttar till den mindre orten', 'Orten växer i stället för att krympa'], 'Goda kommunikationer kan vända utflyttning till inflyttning.'],
  ['Många unga', ['Dödstalet sjunker men födelsetalet är högt', 'Befolkningen blir ung och växer snabbt', 'Många unga behöver jobb samtidigt', 'Om jobben inte räcker flyttar många till städer eller utomlands'], 'Ett land i stadium 2 har en bred pyramid – och många unga som söker jobb.'],
];
function startChain() {
  reset('chain');
  const qs = shuffle(CHAINS).slice(0, 5); let i = 0; let got = 0;
  const show = () => {
    const [topic, steps, why] = qs[i]; let at = 0; let miss = 0;
    $('chain-count').textContent = `${i + 1}/${qs.length}`; $('chain-topic').textContent = topic;
    $('chain-fb').textContent = ''; $('chain-fb').className = 'feedback';
    const slots = $('chain-slots'); slots.innerHTML = steps.map((_, k) => `<li class="slot" aria-label="Steg ${k + 1}, tomt"><span class="n">${k + 1}</span><span class="t"></span></li>`).join('');
    const box = $('chain-steps'); box.innerHTML = '';
    for (const st of shuffle(steps)) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'step'; b.textContent = st;
      b.onclick = () => {
        if (b.disabled) return;
        if (st === steps[at]) {
          const li = slots.children[at]; li.classList.add('filled'); li.querySelector('.t').textContent = `✔ ${st}`; li.setAttribute('aria-label', `Steg ${at + 1}: ${st}`);
          b.disabled = true; b.classList.add('used'); at++; G.tone(440 + at * 110, 0.08, 0.12);
          if (at === steps.length) {
            const ok = miss === 0; if (ok) got++;
            feedback($('chain-fb'), ok, `${ok ? '✔ Hela kedjan rätt!' : `✔ Klar – med ${miss} felsteg.`} ${why}`);
            next('chain', () => { i++; if (i < qs.length) show(); else end('chain', got, qs.length, `kedjor utan felsteg. ${verdict(got, qs.length)}`); }, i < qs.length - 1 ? 'Nästa kedja' : 'Se resultatet');
          } else $('chain-fb').textContent = '';
        } else {
          miss++; G.sk('hint'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
          feedback($('chain-fb'), false, at ? `✘ Inte än. Vad blir följden av ”${steps[at - 1]}”?` : '✘ Inte än. Vad sätter igång kedjan – vad händer först?');
        }
      };
      box.append(b);
    }
  };
  show();
}

// ---------- The final quiz: one try, an explanation after every answer ----------
// [question, right, wrong, wrong, wrong, explanation]
const BANK = [
  ['Ungefär hur många människor bor på jorden?', 'Omkring 8 miljarder', 'Omkring 800 miljoner', 'Omkring 80 miljarder', 'Omkring 2 miljarder', 'Världens befolkning passerade 8 miljarder 2022.'],
  ['Hur stor del av världens befolkning bor i städer i dag?', 'Drygt hälften', 'Ungefär en tiondel', 'Ungefär en fjärdedel', 'Nästan alla', 'Runt år 2007 bodde för första gången fler i städer än på landsbygden. I dag är det drygt hälften.'],
  ['Vilken världsdel har flest invånare?', 'Asien', 'Afrika', 'Europa', 'Sydamerika', 'Ungefär sex av tio människor bor i Asien.'],
  ['Vilka två länder har flest invånare?', 'Indien och Kina', 'USA och Ryssland', 'Brasilien och Nigeria', 'Kina och Indonesien', 'Indien och Kina har vardera över 1,4 miljarder invånare. Indien gick om Kina 2023.'],
  ['I vilken världsdel växer befolkningen snabbast?', 'Afrika', 'Europa', 'Nordamerika', 'Oceanien', 'Många länder i Afrika söder om Sahara har höga födelsetal och en ung befolkning.'],
  ['Ungefär hur många bor i Sverige?', 'Drygt 10 miljoner', 'Ungefär 5 miljoner', 'Ungefär 25 miljoner', 'Ungefär 1 miljon', 'Sverige passerade 10 miljoner invånare 2017.'],
  ['Vad är befolkningstäthet?', 'Antal invånare per kvadratkilometer', 'Antal födda per år', 'Hur många som bor i städer', 'Hur gamla invånarna är', 'Befolkningstäthet = invånare ÷ yta. Ett tätt befolkat område har många invånare per km².'],
  ['Hur räknar man ut den naturliga folkökningen?', 'Födelsetalet minus dödstalet', 'Invandring minus utvandring', 'Födelsetalet plus dödstalet', 'Antalet invånare delat med ytan', 'Den naturliga folkökningen är skillnaden mellan födda och döda. Flyttningar räknas inte.'],
  ['I vilket stadium i den demografiska transitionen växer befolkningen snabbast?', 'Stadium 2', 'Stadium 1', 'Stadium 4', 'Stadium 5', 'I stadium 2 sjunker dödstalet men födelsetalet är kvar högt. Glappet mellan dem ger snabb tillväxt.'],
  ['Vad händer med befolkningen i stadium 5?', 'Den minskar om ingen flyttar in', 'Den växer snabbt', 'Den står helt still', 'Den blir yngre', 'I stadium 5 dör fler än det föds. Japan är ett exempel på ett land där befolkningen minskar.'],
  ['Vad sjunker först i den demografiska transitionen?', 'Dödstalet', 'Födelsetalet', 'Invandringen', 'Medellivslängden', 'Bättre mat, rent vatten och vård sänker först dödstalet. Födelsetalet sjunker senare.'],
  ['Hur ser en befolkningspyramid för en snabbt växande befolkning ut?', 'Bred bas och smal topp', 'Smal bas och bred topp', 'Lika bred hela vägen', 'Smalast i mitten', 'En bred bas betyder många barn. En smal topp betyder att få blir gamla.'],
  ['En pyramid har smal bas och bred mitt. Vad säger det?', 'Det föds färre barn än förr', 'Det föds väldigt många barn', 'Många dör unga', 'Befolkningen växer snabbt', 'Smal bas = få barn. Formen kallas ibland urna och visar en krympande eller åldrande befolkning.'],
  ['Ungefär hur många barn per kvinna behövs för att befolkningen ska hålla sig stabil, utan flyttningar?', 'Ungefär 2,1', 'Ungefär 1', 'Ungefär 4', 'Ungefär 6', 'Två barn ersätter föräldrarna. Lite extra behövs eftersom alla inte själva blir vuxna och får barn.'],
  ['Vad är urbanisering?', 'Att en allt större del av befolkningen bor i städer', 'Att städer flyttar ut på landet', 'Att befolkningen minskar', 'Att fler flyttar utomlands', 'Urbanisering betyder att andelen som bor i tätorter ökar – oftast för att folk flyttar in från landsbygden.'],
  ['Vad kallas en stad med mer än 10 miljoner invånare?', 'Megastad', 'Huvudstad', 'Förort', 'Glesbygd', 'Det finns drygt 30 megastäder, de flesta i Asien.'],
  ['Vad är en pushfaktor?', 'Något som får människor att lämna en plats', 'Något som lockar människor till en plats', 'En regel för hur man får flytta', 'Antalet som flyttar in', 'Push driver bort (krig, arbetslöshet, torka). Pull lockar (jobb, trygghet, utbildning).'],
  ['Vilken av dessa är en pullfaktor?', 'Lediga jobb', 'Torka', 'Krig', 'Arbetslöshet', 'Jobb lockar till en ny plats. De andra tre driver bort.'],
  ['Vad kallas det när utbildade människor flyttar från ett land?', 'Kompetensflykt (brain drain)', 'Urbanisering', 'Naturlig folkökning', 'Transition', 'När läkare, ingenjörer och lärare lämnar ett land förlorar landet kunskap som det har betalat för.'],
  ['Var hamnar de flesta som flyr från krig?', 'I sitt eget land eller ett grannland', 'I Europa', 'I Nordamerika', 'I Australien', 'De flesta flyr inom landet eller till ett grannland. Få kommer långt bort.'],
  ['Varför bor nästan alla i Egypten nära Nilen?', 'Floden ger vatten och bördig jord i ett ökenland', 'Det är kallare där', 'Det finns berg att skydda sig bakom', 'Det regnar mest där', 'Runt Nilen är det öken. Utan flodens vatten går det inte att odla.'],
  ['Ungefär hur stor del av världens befolkning bor på norra halvklotet?', 'Omkring nio av tio', 'Omkring hälften', 'Omkring en tredjedel', 'Omkring en av tio', 'Det mesta av jordens landyta, och de folkrikaste länderna, ligger norr om ekvatorn.'],
  ['Varför bor få människor i Sibirien?', 'Klimatet är mycket kallt och marken fryst', 'Det är för varmt', 'Det finns för mycket vatten', 'Marken är för bördig', 'Lång och sträng vinter och frusen mark gör det svårt att odla och bygga.'],
  ['Vad kallas pengar som migranter skickar hem till sin familj?', 'Remitteringar', 'Bistånd', 'Skatt', 'Pension', 'För en del länder är remitteringarna större än allt bistånd de får.'],
  ['Vad är en vanlig följd för en liten ort när många unga flyttar ut?', 'Befolkningen blir äldre och service försvinner', 'Det föds fler barn', 'Det blir brist på bostäder', 'Orten växer snabbt', 'När de unga flyttar blir det färre barn och fler äldre. Skolor och affärer kan få stänga.'],
  ['Hur många människor fanns det på jorden omkring år 1800?', 'Ungefär 1 miljard', 'Ungefär 8 miljarder', 'Ungefär 100 miljoner', 'Ungefär 4 miljarder', 'Befolkningen har ökat mer än sju gånger sedan dess – mest efter 1950.'],
  ['Vad hänger ofta ihop med att kvinnor får färre barn?', 'Att flickor och kvinnor går längre i skolan', 'Att fler bor på landsbygden', 'Att barnadödligheten ökar', 'Att jordbruket behöver fler arbetare', 'Utbildning, arbete och preventivmedel gör att familjer blir mindre. Det hänger ihop med högre levnadsstandard.'],
];
function startQuiz() {
  reset('quiz');
  const n = 8; const qs = shuffle(BANK).slice(0, n); let i = 0; let got = 0;
  const show = () => {
    const [q, ...rest] = qs[i]; const answers = rest.slice(0, 4); const why = rest[4];
    $('q-count').textContent = `${i + 1}/${n}`; $('q-text').innerHTML = q; $('q-fb').textContent = ''; $('q-fb').className = 'feedback';
    pick($('q-choices'), answers, (ok) => {
      if (ok) got++;
      feedback($('q-fb'), ok, ok ? `✔ Rätt! ${why}` : `✘ Rätt svar: <b>${answers[0]}</b>. Så här är det: ${why}`);
      next('q', () => { i++; if (i < n) show(); else end('quiz', got, n, `rätt. ${got === n ? 'Full pott – du kan befolkningsgeografi!' : verdict(got, n)}`); }, i < n - 1 ? 'Nästa fråga' : 'Se resultatet');
    });
  };
  show();
}
