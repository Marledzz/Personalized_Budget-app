const test = require('node:test'), assert = require('node:assert');
const { summarise } = require('./public/calc');
const tx = (kind, amount, category = 'Utilities') => ({ kind, amount, category });
test('100,000 income and 65,000 expenditure', () => {
  const r = summarise([tx('income', 100000, 'Monthly income'), tx('expense', 65000)]);
  assert.equal(r.balance, 35000); assert.equal(r.rate, 35);
});
test('zero income, negative balance, invalid entries, over budget', () => {
  const r = summarise([tx('expense', 500), tx('expense', 'abc'), tx('income', -5)], { Utilities: 400 });
  assert.equal(r.rate, null); assert.equal(r.balance, -500); assert.deepEqual(r.over, ['Utilities']);
});
