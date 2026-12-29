// Small motion toolkit. Every effect ends in its final state at once when reduced motion is on.

const still = matchMedia('(prefers-reduced-motion: reduce)');
const OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const BOUNCE = 'cubic-bezier(0.34, 1.6, 0.64, 1)';
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

/** Digits pop in one by one, only the ones that changed. Screen readers get the plain text. */
function roll(el, text) {
  const old = el.dataset.text ?? '';
  if (old === text) return;
  el.dataset.text = text;
  const plain = Object.assign(document.createElement('span'), { className: 'sr', textContent: text });
  const digits = [...text].map((char, i) => {
    const digit = Object.assign(document.createElement('span'), { textContent: char, ariaHidden: 'true' });
    // compare from the right so 99 → 100 keeps its units in place
    if (!still.matches && old.at(i - text.length) !== char) {
      digit.animate(
        [{ transform: 'translateY(0.45em) scale(0.7)', opacity: 0, filter: 'blur(4px)' }, { transform: 'none', opacity: 1, filter: 'none' }],
        { duration: 450, delay: i * 40, easing: BOUNCE, fill: 'backwards' },
      );
    }
    return digit;
  });
  el.replaceChildren(plain, ...digits);
}

/** Old text blurs up and out, new text rises in. */
function swapText(el, text) {
  if (el.textContent === text) return;
  el.textContent = text;
  if (still.matches || !text) return;
  el.animate(
    [{ transform: 'translateY(0.4em)', opacity: 0, filter: 'blur(5px)' }, { transform: 'none', opacity: 1, filter: 'none' }],
    { duration: 320, easing: OUT },
  );
}

function shake(el) {
  if (still.matches) return;
  el.animate({ translate: ['0', '-0.5rem', '0.45rem', '-0.3rem', '0.2rem', '0'] }, { duration: 420, easing: 'ease-out' });
}

/** Confetti made of mosaic tiles, thrown up from an element. */
function confetti(from) {
  if (still.matches) return;
  const box = from.getBoundingClientRect();
  const colours = ['#dca032', '#f6e8cf', '#a3301e', '#4f7a68', '#ff4326'];
  for (let i = 0; i < 70; i += 1) {
    const tile = document.createElement('i');
    const size = 6 + Math.random() * 9;
    tile.style.cssText = `position:fixed;z-index:30;pointer-events:none;left:${box.left + box.width / 2}px;top:${box.top + box.height / 2}px;width:${size}px;height:${size}px;background:${colours[i % 5]}`;
    document.body.append(tile);
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const force = 140 + Math.random() * 260;
    const [x, y] = [Math.cos(angle) * force, Math.sin(angle) * force];
    const spin = (Math.random() - 0.5) * 900;
    tile.animate(
      [
        { transform: 'scale(0.3)', easing: 'cubic-bezier(0.1, 0.8, 0.4, 1)' },
        { transform: `translate(${x}px, ${y}px) rotate(${spin}deg)`, opacity: 1, offset: 0.4, easing: 'cubic-bezier(0.5, 0, 0.8, 0.6)' },
        { transform: `translate(${x * 1.4}px, ${y + 420}px) rotate(${spin * 2}deg) rotateX(720deg)`, opacity: 0 },
      ],
      { duration: 1300 + Math.random() * 700 },
    ).onfinish = () => tile.remove();
  }
}

/** Little squares that jump out of a pressed heart. */
function sparks(button) {
  if (still.matches) return;
  for (let i = 0; i < 7; i += 1) {
    const spark = Object.assign(document.createElement('i'), { className: 'spark' });
    button.append(spark);
    const angle = (i / 7) * Math.PI * 2;
    spark.animate(
      { transform: ['scale(0.2)', `translate(${Math.cos(angle) * 26}px, ${Math.sin(angle) * 26}px) scale(1) rotate(90deg)`, `translate(${Math.cos(angle) * 32}px, ${Math.sin(angle) * 32}px) scale(0)`] },
      { duration: 520, easing: OUT, fill: 'forwards' },
    ).onfinish = () => spark.remove();
  }
}

/** Clears a field while its old text drifts apart letter by letter. */
function dissolve(input) {
  const text = input.value;
  input.value = '';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.focus();
  if (still.matches) return;
  const dust = Object.assign(document.createElement('span'), { className: 'dust', ariaHidden: 'true' });
  dust.style.gap = '0';
  input.after(dust);
  const runs = [...text].map((char, i) => {
    const letter = Object.assign(document.createElement('span'), { textContent: char });
    letter.style.whiteSpace = 'pre';
    dust.append(letter);
    return letter.animate(
      { opacity: [1, 0], filter: ['blur(0)', 'blur(7px)'], transform: ['none', `translate(${8 + i * 3}px, ${(Math.random() - 0.7) * 26}px) rotate(${(Math.random() - 0.5) * 50}deg)`] },
      { duration: 420, delay: i * 22, easing: 'ease-out', fill: 'both' },
    ).finished;
  });
  Promise.allSettled(runs).then(() => dust.remove());
}

let toastTimer;
function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2600);
}

/** Runs a change to a list and slides every row from its old place to its new one. */
function slide(list, change) {
  const before = new Map([...list.children].map((row) => [row, row.getBoundingClientRect().top]));
  change();
  if (still.matches) return;
  [...list.children].forEach((row, i) => {
    if (row.hidden) return;
    const from = before.get(row) - row.getBoundingClientRect().top;
    if (from) row.animate({ transform: [`translateY(${from}px)`, 'none'] }, { duration: 500, delay: Math.min(i, 12) * 12, easing: OUT, fill: 'backwards' });
  });
}

/** Runs once when the element first comes into view. */
function onSeen(el, run, threshold = 0.35) {
  new IntersectionObserver((entries, watcher) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    watcher.disconnect();
    run();
  }, { threshold }).observe(el);
}

/** Wraps words so the stylesheet can bring them in one after another. */
function splitWords(el, start = 0) {
  const words = el.textContent.trim().split(/\s+/);
  el.replaceChildren(...words.flatMap((word, i) => {
    const span = Object.assign(document.createElement('span'), { className: 'w', textContent: word });
    span.style.setProperty('--i', start + i);
    return [span, ' '];
  }));
  return start + words.length;
}

function tilt(el) {
  el.addEventListener('pointermove', (event) => {
    if (still.matches || event.pointerType === 'touch') return;
    const box = el.getBoundingClientRect();
    const [x, y] = [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
    el.classList.add('held');
    el.style.setProperty('--ry', `${(x - 0.5) * 11}deg`);
    el.style.setProperty('--rx', `${(0.5 - y) * 9}deg`);
    el.style.setProperty('--gx', `${x * 100}%`);
    el.style.setProperty('--gy', `${y * 100}%`);
    el.style.setProperty('--glare', 0.7);
  });
  el.addEventListener('pointerleave', () => {
    el.classList.remove('held');
    for (const name of ['--rx', '--ry', '--glare']) el.style.removeProperty(name);
  });
}

/** Layers read these numbers: scroll distance, pointer position and how far a section has passed. */
function parallax(hero, title, deep) {
  let queued = false;
  const frame = (run) => {
    if (queued || still.matches) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; run(); });
  };
  const onScroll = () => frame(() => {
    if (scrollY < hero.offsetHeight) hero.style.setProperty('--sy', scrollY);
    const box = deep.getBoundingClientRect();
    if (box.top < innerHeight && box.bottom > 0) deep.style.setProperty('--depth', ((innerHeight / 2 - box.top - box.height / 2) / innerHeight).toFixed(3));
  });
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  hero.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    frame(() => {
      const box = title.getBoundingClientRect();
      hero.style.setProperty('--px', ((event.clientX / innerWidth) * 2 - 1).toFixed(3));
      hero.style.setProperty('--py', ((event.clientY / innerHeight) * 2 - 1).toFixed(3));
      title.style.setProperty('--mx', `${event.clientX - box.left}px`);
      title.style.setProperty('--my', `${event.clientY - box.top}px`);
    });
  });
}

/** The steelyard: the beam is a loose spring, the weight slides and both loads swing behind it. */
function steelyard(beam, poise) {
  const now = { at: 15, angle: 0, speed: 0, sway: 0 };
  const goal = { at: 15, angle: 0 };
  let last = 0;
  const draw = () => {
    poise.style.setProperty('--at', now.at.toFixed(3));
    beam.style.setProperty('--tilt', now.angle.toFixed(3));
    beam.style.setProperty('--sway', now.sway.toFixed(3));
  };
  const step = (time) => {
    const dt = Math.min((time - last) / 1000, 1 / 30);
    last = time;
    const moved = (goal.at - now.at) * (1 - Math.exp(-dt * 7));
    now.at += moved;
    now.speed += (-55 * (now.angle - goal.angle) - 4.2 * now.speed) * dt + moved * 0.9;
    now.angle += now.speed * dt;
    now.sway += (clamp(now.speed * -0.45, -11, 11) - now.sway) * (1 - Math.exp(-dt * 6));
    const resting = Math.abs(goal.at - now.at) < 0.01 && Math.abs(now.speed) < 0.02 && Math.abs(goal.angle - now.angle) < 0.02 && Math.abs(now.sway) < 0.02;
    if (resting) Object.assign(now, goal, { speed: 0, sway: 0 });
    draw();
    last = resting ? 0 : last;
    if (!resting) requestAnimationFrame(step);
  };
  return (at, angle, direct = false) => {
    Object.assign(goal, { at, angle });
    if (still.matches) { Object.assign(now, goal, { speed: 0, sway: 0 }); draw(); return; }
    if (direct) now.at = at;
    if (!last) { last = performance.now(); requestAnimationFrame(step); }
  };
}
