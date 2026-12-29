// Pure calculations. Sources are listed next to each rule and linked on the page.

const HEALTHY = [18.5, 25]; // WHO adult BMI range, upper end not included
const GOAL_MINUTES = 150; // WHO, moderate movement per week
const SLEEP_HOURS = 7; // AASM and SRS consensus, 2015

// FAO/WHO/UNU 2004, table 5.3: daily energy use as a multiple of resting energy use.
const ACTIVITY = { sit: [1.4, 1.69], move: [1.7, 1.99], hard: [2, 2.4] };

const round1 = (n) => Math.round(n * 10) / 10;
const bmi = (kg, cm) => round1(kg / (cm / 100) ** 2);

/** Takes the rounded BMI so the word always agrees with the number on screen. */
function category(value) {
  if (value < HEALTHY[0]) return 'under';
  if (value < HEALTHY[1]) return 'healthy';
  return value < 30 ? 'over' : 'obese';
}

/** Whole kilograms that stay inside the healthy range for this height. */
function healthyWeight(cm) {
  let low = Math.floor(HEALTHY[0] * (cm / 100) ** 2);
  while (bmi(low, cm) < HEALTHY[0]) low += 1;
  let high = Math.ceil(HEALTHY[1] * (cm / 100) ** 2);
  while (bmi(high, cm) >= HEALTHY[1]) high -= 1;
  return [low, high];
}

/** Mifflin-St Jeor 1990 for energy at rest. */
const restingEnergy = ({ kg, cm, age, sex }) => 10 * kg + 6.25 * cm - 5 * age + (sex === 'man' ? 5 : -161);

/** Daily energy rounded to 50 kcal because the formula is not more exact than that. */
function dailyEnergy(person) {
  const to50 = (n) => Math.round(n / 50) * 50;
  const [low, high] = ACTIVITY[person.activity].map((factor) => restingEnergy(person) * factor);
  return { low: to50(low), high: to50(high), middle: to50((low + high) / 2) };
}

/** NICE NG246: under half your height is the aim for everyone aged 5 or more. */
function waistRisk(waist, cm) {
  const percent = Math.round((waist / cm) * 100);
  if (percent < 40) return { percent, risk: 'low' };
  if (percent < 50) return { percent, risk: 'healthy' };
  return { percent, risk: percent < 60 ? 'increased' : 'high' };
}

/** Name of the first impossible number, or null. The limits are the human records. */
function findLie({ kg, cm, age, waist }) {
  if (age < 0 || age > 122) return 'old';
  if (cm > 272) return 'tall';
  if (cm < 54) return 'short';
  if (kg > 635) return 'heavy';
  if (bmi(kg, cm) < 7.5 || bmi(kg, cm) > 188) return 'both';
  if (waist && (waist / cm < 0.2 || waist / cm > 1.7)) return 'waist';
  return null;
}

const gramsFor100 = (kcalPer100g) => Math.round(10000 / kcalPer100g);

/** Latest time to be asleep, as HH:MM. */
function bedtime(wake) {
  const [hours, minutes] = wake.split(':').map(Number);
  return `${String((hours + 24 - SLEEP_HOURS) % 24).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

if (typeof module !== 'undefined') {
  module.exports = { bmi, category, healthyWeight, restingEnergy, dailyEnergy, waistRisk, findLie, gramsFor100, bedtime };
}
