const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const EN = require('./en.js');
const RO = require('./ro.js');

test('every text on the page has a Romanian translation', () => {
  const html = readFileSync(`${__dirname}/index.html`, 'utf8');
  const keys = [...html.matchAll(/data-t(?:-\w+)?="(\w+)"/g)].map((match) => match[1]);
  assert.ok(keys.length > 50);
  assert.deepEqual([...keys, ...Object.keys(EN)].filter((key) => !RO[key]), []);
});

test('translations keep the same placeholders, foods and mistakes', () => {
  const holes = (text) => String(text).match(/\{\w+\}/g)?.sort() ?? [];
  for (const key of Object.keys(EN)) assert.deepEqual(holes(RO[key]), holes(EN[key]), key);
  assert.deepEqual(Object.keys(RO.foods), Object.keys(EN.foods));
  assert.equal(RO.errata.length, EN.errata.length);
});
