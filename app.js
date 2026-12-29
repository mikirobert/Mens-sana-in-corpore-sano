const $ = (id) => document.getElementById(id);
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(`mens-sana:${key}`)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(`mens-sana:${key}`, JSON.stringify(value)); } catch { /* private mode: nothing to keep */ } },
};

/* ---- language ---- */
let lang = store.get('lang') ?? (navigator.language.startsWith('ro') ? 'ro' : 'en');
const t = (key) => (lang === 'ro' && RO[key]) || EN[key];
const fill = (key, values) => t(key).replace(/\{(\w+)\}/g, (_, name) => values[name]);
const num = (n) => n.toLocaleString(lang);

const TEXT_SPOTS = [['data-t', 'textContent'], ['data-t-label', 'aria-label'], ['data-t-alt', 'alt'], ['data-t-placeholder', 'placeholder']]
  .flatMap(([mark, target]) => [...document.querySelectorAll(`[${mark}]`)].map((el) => {
    const write = (text) => (target === 'textContent' ? el.replaceChildren(text) : el.setAttribute(target, text));
    return { key: el.getAttribute(mark), english: target === 'textContent' ? el.textContent : el.getAttribute(target), write };
  }));

function applyLanguage() {
  document.documentElement.lang = lang;
  for (const { key, english, write } of TEXT_SPOTS) write((lang === 'ro' && RO[key]) || english);
  for (const button of document.querySelectorAll('[data-lang]')) button.setAttribute('aria-pressed', button.dataset.lang === lang);
  for (const mark of document.querySelectorAll('.marks span')) mark.textContent = num(Number(mark.style.getPropertyValue('--at')));
  const [latin, modern] = $('verse').querySelectorAll('p');
  splitWords(modern, splitWords(latin));
  picks.forEach((pick) => pick.draw());
  weigh(false);
  drawFoods();
  drawErrata();
  drawWeek();
  drawChange();
}

for (const button of document.querySelectorAll('[data-lang]')) {
  button.addEventListener('click', () => {
    if (lang === button.dataset.lang) return;
    lang = button.dataset.lang;
    store.set('lang', lang);
    if (still.matches || !document.startViewTransition) applyLanguage();
    else document.startViewTransition(applyLanguage);
  });
}

/* ---- the two menus inside the sentence ---- */
const person = { sex: 'man', activity: 'sit' };

function makePick(root, options) {
  const { name } = root.dataset;
  const button = Object.assign(document.createElement('button'), { type: 'button' });
  button.setAttribute('role', 'combobox');
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-controls', `${name}-list`);
  const list = Object.assign(document.createElement('ul'), { id: `${name}-list` });
  list.setAttribute('role', 'listbox');
  const rows = options.map((option, i) => {
    const row = Object.assign(document.createElement('li'), { id: `${name}-${option}` });
    row.setAttribute('role', 'option');
    row.style.setProperty('--i', i);
    row.addEventListener('pointerenter', () => point(i));
    row.addEventListener('click', () => choose(i));
    return row;
  });
  list.append(...rows);
  root.append(button, list);
  let at = 0;

  function point(i) {
    at = i;
    rows.forEach((row, j) => row.classList.toggle('on', j === i));
    button.setAttribute('aria-activedescendant', rows[i].id);
  }
  function open(on) {
    list.style.setProperty('--bw', `${button.offsetWidth}px`);
    list.style.translate = '0';
    const over = list.getBoundingClientRect().right - (document.documentElement.clientWidth - 8);
    if (over > 0) list.style.translate = `${-over}px`;
    root.classList.toggle('open', on);
    button.setAttribute('aria-expanded', on);
    if (on) point(options.indexOf(person[name]));
    else button.removeAttribute('aria-activedescendant');
  }
  function choose(i) {
    person[name] = options[i];
    draw();
    open(false);
    button.focus();
    weigh();
  }
  function draw() {
    swapText(button, t(person[name]));
    button.setAttribute('aria-label', t(root.dataset.label));
    rows.forEach((row, i) => { row.textContent = t(options[i]); row.setAttribute('aria-selected', options[i] === person[name]); });
  }

  button.setAttribute('aria-expanded', false);
  button.addEventListener('click', () => open(!root.classList.contains('open')));
  button.addEventListener('keydown', (event) => {
    const isOpen = root.classList.contains('open');
    const go = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: options.length - 1 }[event.key];
    if (go !== undefined) {
      event.preventDefault();
      if (isOpen) point(clamp(go, 0, options.length - 1));
      else open(true);
    } else if (isOpen && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      choose(at);
    } else if (isOpen && (event.key === 'Escape' || event.key === 'Tab')) open(false);
  });
  document.addEventListener('pointerdown', (event) => { if (!root.contains(event.target)) open(false); });
  return { draw };
}

const picks = [
  makePick(document.querySelector('.pick[data-name="sex"]'), ['man', 'woman']),
  makePick(document.querySelector('.pick[data-name="activity"]'), ['sit', 'move', 'hard']),
];

/* ---- the scale ---- */
const stage = $('stage');
const poise = $('poise');
const move = steelyard($('beam'), poise);
const fields = { age: $('age'), cm: $('cm'), kg: $('kg'), waist: $('waist') };
const LIAR_FIELD = { old: 'age', tall: 'cm', short: 'cm', heavy: 'kg', both: 'kg', waist: 'waist' };
const upperFirst = (word) => word[0].toUpperCase() + word.slice(1);
let result = null;
let weighTimer;
let foldsTouched = false;

function readPerson() {
  for (const name of ['age', 'cm', 'kg', 'waist']) person[name] = fields[name].valueAsNumber || (name === 'age' && fields.age.value === '0' ? 0 : NaN);
}

/** What the tablet should say about the numbers in the sentence. */
function judge() {
  const { age, cm, kg, waist } = person;
  const blank = ['age', 'cm', 'kg'].find((name) => Number.isNaN(person[name]) || (name !== 'age' && person[name] <= 0));
  if (blank) return { word: 'blank', wrong: blank };
  const lie = findLie({ age, cm, kg, waist: waist || null });
  if (lie) return { word: 'liar', wrong: LIAR_FIELD[lie], note: t(`lie${upperFirst(lie)}`) };
  const value = bmi(kg, cm);
  const ratio = waist ? fill('ratio', { percent: waistRisk(waist, cm).percent }) : '';
  if (age < 18) return { bmi: value, word: 'young', ratio, note: t('noteYoung') };
  const [low, high] = healthyWeight(cm);
  const energy = dailyEnergy(person);
  const word = category(value);
  return {
    bmi: value,
    word,
    ratio,
    range: fill('range', { cm: num(cm), low, high }),
    energy: fill('energy', { low: num(energy.low), high: num(energy.high) }),
    note: age >= 65 ? t('noteSenior') : value >= 23 && word === 'healthy' ? t('noteEarlier') : '',
  };
}

/** The beam is level inside the healthy range and leans further the further away you are. */
function lean(value) {
  if (value < HEALTHY[0]) return Math.min((HEALTHY[0] - value) * 0.7, 4);
  return -clamp((value - HEALTHY[1]) * 0.32, 0, 4);
}

function weigh(animate = true, direct = false) {
  readPerson();
  const before = result?.word;
  result = judge();
  const lying = result.word === 'liar';
  const years = document.querySelector('[data-t="years"]');
  if (lang === 'ro') years.textContent = person.age % 100 >= 20 || (person.age && person.age % 100 === 0) ? RO.yearsDe : RO.years;

  for (const [name, field] of Object.entries(fields)) field.toggleAttribute('aria-invalid', result.wrong === name);
  stage.classList.toggle('lying', lying);
  if (lying && before !== 'liar') { shake(stage); shake($('tablet')); }

  const shown = result.bmi ?? NaN;
  if (lying) move(21, 8);
  else if (shown) move(clamp(shown, 15, 45), lean(shown), direct);
  roll($('bmi'), shown ? shown.toLocaleString(lang, { minimumFractionDigits: 1 }) : lying ? '?!' : '–');
  $('range').innerHTML = result.range ?? ''; // our own templates, filled with numbers only
  $('energy').innerHTML = result.energy ?? '';
  $('ratio').innerHTML = result.ratio ?? '';
  swapText($('note'), result.note ?? '');

  if (shown || lying) {
    poise.setAttribute('aria-valuemin', Math.ceil(15 * (person.cm / 100) ** 2));
    poise.setAttribute('aria-valuemax', Math.floor(45 * (person.cm / 100) ** 2));
    poise.setAttribute('aria-valuenow', person.kg);
    poise.setAttribute('aria-valuetext', `${num(person.kg)} kg`);
  }
  if (!foldsTouched) {
    openFold('gain', result.word === 'under');
    openFold('lose', ['over', 'obese'].includes(result.word));
  }

  const word = $('word');
  clearTimeout(weighTimer);
  const settle = () => { word.classList.remove('shimmer'); word.ariaBusy = 'false'; swapText(word, t(result.word)); };
  if (!animate || still.matches || before === result.word) { settle(); return; }
  word.ariaBusy = 'true';
  word.classList.add('shimmer');
  word.textContent = t('weighing');
  weighTimer = setTimeout(settle, 550);
}

for (const field of Object.values(fields)) {
  field.addEventListener('input', () => weigh());
  field.addEventListener('change', () => { if (field.hasAttribute('aria-invalid')) shake(field); });
}
$('who').addEventListener('submit', (event) => event.preventDefault());

function setWeight(kg, direct) {
  fields.kg.value = Math.round(kg * 2) / 2;
  stage.classList.add('touched');
  weigh(true, direct);
}

poise.addEventListener('pointerdown', (event) => {
  if (!(person.cm > 0)) return;
  poise.setPointerCapture(event.pointerId);
  const beam = $('beam');
  const start = event.clientX;
  const from = clamp(result.bmi ?? 45, 15, 45);
  const drag = (moved) => {
    // the arm from 34% to 95% of the beam carries BMI 15 to 45
    const at = clamp(from + ((moved.clientX - start) / beam.offsetWidth) * 100 / 2.0333, 15, 45);
    setWeight(at * (person.cm / 100) ** 2, true);
  };
  poise.addEventListener('pointermove', drag);
  poise.addEventListener('lostpointercapture', () => poise.removeEventListener('pointermove', drag), { once: true });
});
poise.addEventListener('keydown', (event) => {
  const change = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[event.key];
  if (!change || !(person.cm > 0)) return;
  event.preventDefault();
  const square = (person.cm / 100) ** 2;
  setWeight(clamp((person.kg || 0) + change, 15 * square, 45 * square));
});

$('copy').addEventListener('click', async () => {
  const text = result.bmi ? fill('copyText', { bmi: num(result.bmi), cm: num(person.cm), kg: num(person.kg), word: t(result.word) }) : t(result.word);
  try {
    await navigator.clipboard.writeText(text);
    $('copy').classList.add('swapped');
    setTimeout(() => $('copy').classList.remove('swapped'), 1800);
    toast(t('copied'));
  } catch {
    shake($('copy'));
    toast(t('copyFailed'));
  }
});

/* ---- fields that can be emptied ---- */
for (const box of document.querySelectorAll('.clearable')) {
  const [input, clear] = [box.querySelector('input'), box.querySelector('.clear')];
  input.addEventListener('input', () => { clear.hidden = !input.value; });
  clear.addEventListener('click', () => { dissolve(input); clear.hidden = true; });
}

/* ---- food ---- */
// kcal per 100 g, USDA FoodData Central
const KCAL = { cucumber: 15, tomato: 18, cabbage: 25, carrot: 41, apple: 52, yogurt: 61, potato: 87, banana: 89, lentils: 116, beans: 139, egg: 155, avocado: 160, chicken: 165, bread: 252, feta: 265, raisins: 299, walnuts: 654 };
const BANNED = ['lentils', 'beans', 'walnuts'];
const plate = new Set();
let smallFirst = false;
const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const foodRows = Object.entries(KCAL).map(([id, kcal]) => {
  const row = document.createElement('li');
  const grams = gramsFor100(kcal);
  row.innerHTML = '<span class="name"></span><i class="bar" aria-hidden="true"></i><span class="grams"></span><button type="button" class="heart"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S3.5 14.7 3.5 8.9A4.6 4.6 0 0 1 12 6.5a4.6 4.6 0 0 1 8.5 2.4C20.5 14.7 12 20 12 20z"/></svg></button>';
  row.querySelector('.bar').style.setProperty('--share', grams / gramsFor100(KCAL.cucumber));
  const heart = row.querySelector('.heart');
  heart.addEventListener('click', () => {
    if (plate.delete(id)) { drawFoods(); return; }
    plate.add(id);
    sparks(heart);
    drawFoods();
  });
  return { id, grams, row, heart };
});
$('foods').append(...foodRows.map(({ row }) => row));

function drawFoods() {
  for (const { id, grams, row, heart } of foodRows) {
    const name = t('foods')[id];
    row.querySelector('.name').replaceChildren(name, ...(BANNED.includes(id) ? [Object.assign(document.createElement('small'), { textContent: t('banned') })] : []));
    row.querySelector('.grams').textContent = fill('grams', { n: num(grams) });
    heart.setAttribute('aria-pressed', plate.has(id));
    heart.setAttribute('aria-label', fill('addFood', { food: name.toLowerCase() }));
  }
  swapText($('flip-text'), t(smallFirst ? 'largeFirst' : 'smallFirst'));
  const grams = foodRows.filter(({ id }) => plate.has(id)).reduce((sum, food) => sum + food.grams, 0);
  swapText($('plate'), plate.size ? fill('plate', { grams: num(grams), kcal: num(plate.size * 100) }) : t('plateEmpty'));
  filterFoods();
}

function filterFoods() {
  const wanted = plain($('find').value.trim());
  for (const { id, row } of foodRows) row.hidden = !plain(t('foods')[id]).includes(wanted);
  $('empty').hidden = foodRows.some(({ row }) => !row.hidden);
}

$('find').addEventListener('input', () => slide($('foods'), filterFoods));
$('flip').addEventListener('click', () => {
  smallFirst = !smallFirst;
  $('flip').classList.toggle('swapped', smallFirst);
  slide($('foods'), () => $('foods').append(...[...$('foods').children].reverse()));
  swapText($('flip-text'), t(smallFirst ? 'largeFirst' : 'smallFirst'));
});
onSeen($('foods'), () => {
  if (still.matches) return;
  foodRows.forEach(({ row }, i) => row.querySelector('.bar').animate({ transform: ['scaleX(0)', 'none'] }, { duration: 700, delay: i * 40, easing: OUT, fill: 'backwards' }));
}, 0.1);

function openFold(id, on) {
  const button = document.querySelector(`[aria-controls="${id}"]`);
  button.setAttribute('aria-expanded', on);
  button.closest('.fold').classList.toggle('open', on);
}
for (const button of document.querySelectorAll('.fold button')) {
  button.addEventListener('click', () => {
    foldsTouched = true;
    openFold(button.getAttribute('aria-controls'), button.getAttribute('aria-expanded') !== 'true');
  });
}

/* ---- errata ---- */
const ERRATA_LINKS = [
  'https://pubmed.ncbi.nlm.nih.gov/27030531/', 'https://pubmed.ncbi.nlm.nih.gov/34494363/', 'https://pubmed.ncbi.nlm.nih.gov/18622532/',
  'https://www.who.int/news-room/fact-sheets/detail/healthy-diet', 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet', 'https://pubmed.ncbi.nlm.nih.gov/2305711/',
  'https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight', 'https://www.bmj.com/content/384/bmj-2023-075847',
];
let current = 0;
const cards = ERRATA_LINKS.map((href) => {
  const card = document.createElement('li');
  card.innerHTML = '<p class="was"></p><p class="now"></p><a class="more"><span></span><svg viewBox="0 0 24 12" aria-hidden="true"><path class="line" d="M2 6h16"/><path class="tip-arrow" d="M12 1l5 5-5 5"/></svg></a>';
  card.querySelector('a').href = href;
  return card;
});
$('stack').append(...cards);

function drawErrata() {
  cards.forEach((card, i) => {
    const depth = (i - current + cards.length) % cards.length;
    const [was, now] = t('errata')[i];
    card.style.setProperty('--i', depth);
    card.inert = depth > 0;
    card.querySelector('.was').textContent = was;
    card.querySelector('.now').textContent = now;
    card.querySelector('.more span').textContent = t('source');
  });
  roll($('card-now'), String(current + 1));
  $('card-all').textContent = cards.length;
}
$('next').addEventListener('click', () => {
  const leaving = cards[current];
  current = (current + 1) % cards.length;
  if (still.matches) { drawErrata(); return; }
  leaving.classList.add('leaving');
  drawErrata();
  setTimeout(() => leaving.classList.remove('leaving'), 380);
});

/* ---- mind ---- */
const drawBedtime = () => { if ($('wake').value) roll($('bed'), bedtime($('wake').value)); };
$('wake').addEventListener('input', drawBedtime);
drawBedtime();
onSeen($('verse'), () => $('verse').classList.add('seen'));

// [minutes per tap, how much a minute counts]: WHO counts a hard minute as two moderate ones
const MOVES = { walk: [30, 1], bike: [30, 1], run: [20, 2] };
const week = { moves: [], strength: false, slept: false, ...store.get('week') };
week.moves = Array.isArray(week.moves) ? week.moves.filter((kind) => kind in MOVES) : [];
const goo = $('goo');
const minutes = () => week.moves.reduce((sum, kind) => sum + MOVES[kind][0] * MOVES[kind][1], 0);

const moveButtons = Object.keys(MOVES).map((kind, i) => {
  const button = Object.assign(document.createElement('button'), { type: 'button' });
  button.style.setProperty('--i', i);
  button.addEventListener('click', () => {
    const before = minutes();
    week.moves.push(kind);
    drawWeek();
    if (before < GOAL_MINUTES && minutes() >= GOAL_MINUTES) { confetti($('done')); toast(t('weekDone')); }
    else if (kind === 'run') toast(t('runDouble'));
  });
  goo.append(button);
  return { kind, button };
});
const openMoves = (on) => { goo.classList.toggle('open', on); $('plus').setAttribute('aria-expanded', on); };
$('plus').addEventListener('click', () => openMoves(!goo.classList.contains('open')));
goo.addEventListener('keydown', (event) => { if (event.key === 'Escape') { openMoves(false); $('plus').focus(); } });

function drawWeek() {
  const total = minutes();
  roll($('minutes'), String(total));
  $('track').style.setProperty('--part', Math.min(total / GOAL_MINUTES, 1));
  $('done').classList.toggle('on', total >= GOAL_MINUTES);
  moveButtons.forEach(({ kind, button }) => { button.textContent = t(kind); });
  $('chips').replaceChildren(...week.moves.map((kind, i) => {
    const item = document.createElement('li');
    const text = fill('session', { kind: t(kind), minutes: MOVES[kind][0] });
    const chip = Object.assign(document.createElement('button'), { type: 'button', textContent: text, ariaLabel: fill('removeMove', { move: text }) });
    chip.addEventListener('click', () => {
      week.moves.splice(i, 1);
      drawWeek();
      ($('chips').querySelectorAll('button')[Math.max(0, i - 1)] ?? $('plus')).focus();
    });
    item.append(chip);
    return item;
  }));
  $('strength').checked = week.strength;
  $('slept').checked = week.slept;
  store.set('week', week);
}
for (const name of ['strength', 'slept']) {
  $(name).addEventListener('change', () => {
    week[name] = $(name).checked;
    store.set('week', week);
    if (name === 'slept' && week.slept) { confetti($('slept')); toast(t('sleepDone')); }
  });
}
$('reset').addEventListener('click', () => {
  Object.assign(week, { moves: [], strength: false, slept: false });
  openMoves(false);
  drawWeek();
  toast(t('weekReset'));
});

/* ---- last change, live from GitHub ---- */
let repo = null;
function drawChange() {
  if (!repo) return;
  const date = new Date(repo.pushed_at).toLocaleDateString(lang === 'ro' ? 'ro' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  swapText($('live'), fill('lastChange', { date }));
}
onSeen($('live'), async () => {
  try {
    const answer = await fetch('https://api.github.com/repos/mikirobert/Mens-sana-in-corpore-sano');
    if (!answer.ok) throw new Error(answer.status);
    repo = await answer.json();
    drawChange();
  } catch { $('live').hidden = true; }
}, 0);

/* ---- start ---- */
applyLanguage();
tilt($('tablet'));
parallax(document.querySelector('.hero'), document.querySelector('h1'), $('mens'));
