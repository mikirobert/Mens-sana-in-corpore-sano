const test = require('node:test');
const assert = require('node:assert/strict');
const { bmi, category, healthyWeight, restingEnergy, dailyEnergy, waistRisk, findLie, gramsFor100, bedtime } = require('./calc.js');

const person = { kg: 74, cm: 178, age: 24, sex: 'man', activity: 'sit' };

test('BMI words agree with the rounded number at every border', () => {
  assert.equal(bmi(74, 178), 23.4);
  assert.deepEqual([18.4, 18.5, 24.9, 25, 29.9, 30].map(category), ['under', 'healthy', 'healthy', 'over', 'over', 'obese']);
});

test('both ends of the healthy weight are healthy and one kilo further is not', () => {
  for (let cm = 140; cm <= 210; cm += 1) {
    const [low, high] = healthyWeight(cm);
    assert.deepEqual([low - 1, low, high, high + 1].map((kg) => category(bmi(kg, cm))), ['under', 'healthy', 'healthy', 'over'], `${cm} cm`);
  }
});

test('women get their own energy formula', () => {
  assert.equal(restingEnergy(person), 1737.5 + 0);
  assert.equal(restingEnergy(person) - restingEnergy({ ...person, sex: 'woman' }), 166);
});

test('daily energy grows with activity and stays inside its range', () => {
  const [sit, move, hard] = ['sit', 'move', 'hard'].map((activity) => dailyEnergy({ ...person, activity }));
  assert.deepEqual(sit, { low: 2450, high: 2950, middle: 2700 });
  assert.ok(sit.middle < move.middle && move.middle < hard.middle);
});

test('waist is compared with half the height', () => {
  assert.deepEqual([60, 80, 95, 110].map((waist) => waistRisk(waist, 178).risk), ['low', 'healthy', 'increased', 'high']);
});

test('only impossible bodies are called liars', () => {
  const lie = (change) => findLie({ ...person, ...change });
  assert.equal(lie({}), null);
  assert.equal(lie({ cm: 272, kg: 199 }), null);
  assert.deepEqual([lie({ cm: 273 }), lie({ cm: 20 }), lie({ kg: 700 }), lie({ age: 123 }), lie({ kg: 20 }), lie({ waist: 5 })],
    ['tall', 'short', 'heavy', 'old', 'both', 'waist']);
});

test('grams and bedtime', () => {
  assert.equal(gramsFor100(15), 667);
  assert.deepEqual(['07:00', '05:30', '23:15'].map(bedtime), ['00:00', '22:30', '16:15']);
});
