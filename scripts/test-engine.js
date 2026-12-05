const assert = require('assert');
const { createCalculator, formatNumber, evaluateTokens } = require('../www/engine.js');

let passed = 0;

function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

function pressDigits(calc, str) {
  for (const ch of str) {
    if (ch === '.') calc.inputDecimal();
    else calc.inputDigit(ch);
  }
}

test('Exact decimal addition 0.1 + 0.2 === 0.3', () => {
  const c = createCalculator();
  pressDigits(c, '0.1');
  c.inputOperator('+');
  pressDigits(c, '0.2');
  const res = c.evaluate();
  assert.strictEqual(res.committed, true);
  assert.strictEqual(res.rawResult, '0.3');
  assert.strictEqual(res.result, '0.3');
});

test('Exact decimal subtraction 0.3 - 0.1 === 0.2', () => {
  const c = createCalculator();
  pressDigits(c, '0.3');
  c.inputOperator('−');
  pressDigits(c, '0.1');
  const res = c.evaluate();
  assert.strictEqual(res.rawResult, '0.2');
});

test('Exact decimal multiplication 1.005 * 100 === 100.5', () => {
  const c = createCalculator();
  pressDigits(c, '1.005');
  c.inputOperator('×');
  pressDigits(c, '100');
  const res = c.evaluate();
  assert.strictEqual(res.rawResult, '100.5');
});

test('Operator precedence (× and ÷ before + and −)', () => {
  assert.strictEqual(evaluateTokens(['2', '+', '3', '×', '4']), '14');
  assert.strictEqual(evaluateTokens(['10', '−', '8', '÷', '2', '+', '3']), '9');
  assert.strictEqual(evaluateTokens(['2', '+', '3', '×', '4', '−', '6', '÷', '2']), '11');
});

test('Percent semantics: A + B% and A × B% and standalone B%', () => {
  const c1 = createCalculator();
  pressDigits(c1, '200');
  c1.inputOperator('+');
  pressDigits(c1, '10');
  c1.inputPercent();
  assert.strictEqual(c1.getState().rawDisplay, '20');
  assert.strictEqual(c1.evaluate().rawResult, '220');

  const c2 = createCalculator();
  pressDigits(c2, '200');
  c2.inputOperator('−');
  pressDigits(c2, '25');
  c2.inputPercent();
  assert.strictEqual(c2.evaluate().rawResult, '150');

  const c3 = createCalculator();
  pressDigits(c3, '200');
  c3.inputOperator('×');
  pressDigits(c3, '50');
  c3.inputPercent();
  assert.strictEqual(c3.evaluate().rawResult, '100');

  const c4 = createCalculator();
  pressDigits(c4, '25');
  c4.inputPercent();
  assert.strictEqual(c4.getState().rawDisplay, '0.25');
});

test('Sign toggle ± on positive, negative, and mid-expression', () => {
  const c = createCalculator();
  pressDigits(c, '42');
  c.toggleSign();
  assert.strictEqual(c.getState().rawDisplay, '-42');
  c.toggleSign();
  assert.strictEqual(c.getState().rawDisplay, '42');

  c.inputOperator('+');
  c.toggleSign();
  pressDigits(c, '8');
  assert.strictEqual(c.evaluate().rawResult, '34');
});

test('Chained operations after = and repeated =', () => {
  const c = createCalculator();
  pressDigits(c, '10');
  c.inputOperator('+');
  pressDigits(c, '5');
  assert.strictEqual(c.evaluate().rawResult, '15');

  // Repeat = repeats + 5
  assert.strictEqual(c.evaluate().rawResult, '20');
  assert.strictEqual(c.evaluate().rawResult, '25');

  // Pressing operator continues from result
  c.inputOperator('×');
  pressDigits(c, '2');
  assert.strictEqual(c.evaluate().rawResult, '50');

  // Pressing digit starts fresh
  c.inputDigit('7');
  assert.strictEqual(c.getState().rawDisplay, '7');
  assert.strictEqual(c.getState().expression, '');
});

test('Smart Clear (C vs AC) and Backspace', () => {
  const c = createCalculator();
  assert.strictEqual(c.getState().clearLabel, 'AC');
  pressDigits(c, '123');
  assert.strictEqual(c.getState().clearLabel, 'C');
  c.backspace();
  assert.strictEqual(c.getState().rawDisplay, '12');

  c.inputOperator('+');
  pressDigits(c, '45');
  assert.strictEqual(c.getState().clearLabel, 'C');
  c.clear(); // clears current entry 45 -> leaves 12 +
  assert.strictEqual(c.getState().clearLabel, 'AC');
  assert.strictEqual(c.getState().tokens.join(' '), '12 +');

  c.clear(); // clears all -> 0
  assert.strictEqual(c.getState().rawDisplay, '0');
  assert.strictEqual(c.getState().tokens.join(' '), '0');
});

test('Division by zero error and clean recovery', () => {
  const c = createCalculator();
  pressDigits(c, '8');
  c.inputOperator('÷');
  pressDigits(c, '0');
  // Live preview should suppress div-zero silently while typing
  assert.strictEqual(c.getState().preview, '');
  const res = c.evaluate();
  assert.strictEqual(res.committed, false);
  assert.strictEqual(c.getState().hasError, true);
  assert.strictEqual(c.getState().display, 'Không thể chia cho 0');

  c.inputDigit('9');
  assert.strictEqual(c.getState().hasError, false);
  assert.strictEqual(c.getState().display, '9');
});

test('Formatting & loadValue', () => {
  assert.strictEqual(formatNumber('1234567.89'), '1,234,567.89');
  assert.strictEqual(formatNumber('-9876.5'), '−9,876.5');

  const c = createCalculator();
  c.loadValue('1500.25');
  assert.strictEqual(c.getState().display, '1,500.25');
  c.inputOperator('+');
  pressDigits(c, '499.75');
  assert.strictEqual(c.evaluate().rawResult, '2000');
});

console.log(`\nAll ${passed} engine tests passed!`);
