(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.YunzyEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const OPS = new Set(['+', '−', '×', '÷']);
  const MAX_INPUT_DIGITS = 15;
  const DIV_EXTRA_SCALE = 18;
  const MAX_DISPLAY_DECIMALS = 12;

  function pow10(n) {
    return 10n ** BigInt(n);
  }

  function absBig(n) {
    return n < 0n ? -n : n;
  }

  /**
   * Parse a numeric string (standard or scientific notation) into { coeff: BigInt, scale: number }.
   */
  function parseDecimal(raw) {
    let str = String(raw || '0').trim().replace(/,/g, '');
    if (str === '' || str === '-' || str === '+') {
      return { coeff: 0n, scale: 0 };
    }

    let sign = 1n;
    if (str.startsWith('-')) {
      sign = -1n;
      str = str.slice(1);
    } else if (str.startsWith('+')) {
      str = str.slice(1);
    }

    let exp = 0;
    const eIdx = str.search(/[eE]/);
    if (eIdx !== -1) {
      exp = parseInt(str.slice(eIdx + 1), 10);
      if (!Number.isFinite(exp)) {
        throw { code: 'OVERFLOW', message: 'Lỗi' };
      }
      str = str.slice(0, eIdx);
    }

    const parts = str.split('.');
    const intPart = (parts[0] || '0').replace(/\D/g, '') || '0';
    const fracPart = (parts[1] || '').replace(/\D/g, '');
    const digits = intPart + fracPart;
    let coeff = BigInt(digits) * sign;
    let scale = fracPart.length - exp;

    if (scale < 0) {
      if (Math.abs(scale) > 200) {
        throw { code: 'OVERFLOW', message: 'Số quá lớn' };
      }
      coeff *= pow10(-scale);
      scale = 0;
    }

    return normalizeDecimal({ coeff, scale });
  }

  function normalizeDecimal(dec) {
    let { coeff, scale } = dec;
    if (coeff === 0n) {
      return { coeff: 0n, scale: 0 };
    }
    while (scale > 0 && coeff % 10n === 0n) {
      coeff /= 10n;
      scale -= 1;
    }
    return { coeff, scale };
  }

  function alignScale(a, b) {
    const maxScale = Math.max(a.scale, b.scale);
    const ac = a.coeff * pow10(maxScale - a.scale);
    const bc = b.coeff * pow10(maxScale - b.scale);
    return { ac, bc, scale: maxScale };
  }

  function addDec(a, b) {
    const { ac, bc, scale } = alignScale(a, b);
    return normalizeDecimal({ coeff: ac + bc, scale });
  }

  function subDec(a, b) {
    const { ac, bc, scale } = alignScale(a, b);
    return normalizeDecimal({ coeff: ac - bc, scale });
  }

  function mulDec(a, b) {
    return normalizeDecimal({
      coeff: a.coeff * b.coeff,
      scale: a.scale + b.scale
    });
  }

  function divDec(a, b) {
    if (b.coeff === 0n) {
      throw { code: 'DIV_ZERO', message: 'Không thể chia cho 0' };
    }
    if (a.coeff === 0n) {
      return { coeff: 0n, scale: 0 };
    }

    const sign = (a.coeff < 0n) !== (b.coeff < 0n) ? -1n : 1n;
    const absA = absBig(a.coeff);
    const absB = absBig(b.coeff);

    // Extra scale gives precision before rounding to MAX_DISPLAY_DECIMALS
    const targetScale = Math.max(MAX_DISPLAY_DECIMALS + 2, a.scale - b.scale + DIV_EXTRA_SCALE);
    const shift = targetScale - (a.scale - b.scale);

    let scaledA = absA;
    let scaledB = absB;
    if (shift >= 0) {
      scaledA = absA * pow10(shift);
    } else {
      scaledB = absB * pow10(-shift);
    }

    const quotient = scaledA / scaledB;
    const remainder = scaledA % scaledB;
    const rounded = remainder * 2n >= scaledB ? quotient + 1n : quotient;

    return roundDecimal({ coeff: rounded * sign, scale: targetScale }, MAX_DISPLAY_DECIMALS);
  }

  function roundDecimal(dec, maxDecimals) {
    if (dec.scale <= maxDecimals) {
      return normalizeDecimal(dec);
    }
    const diff = dec.scale - maxDecimals;
    const factor = pow10(diff);
    const sign = dec.coeff < 0n ? -1n : 1n;
    const absC = absBig(dec.coeff);
    const q = absC / factor;
    const r = absC % factor;
    const rounded = r * 2n >= factor ? q + 1n : q;
    return normalizeDecimal({ coeff: rounded * sign, scale: maxDecimals });
  }

  function decimalToString(dec) {
    const norm = normalizeDecimal(dec);
    if (norm.coeff === 0n) return '0';

    const neg = norm.coeff < 0n;
    const digits = absBig(norm.coeff).toString();

    let rawStr;
    if (norm.scale === 0) {
      rawStr = digits;
    } else if (digits.length <= norm.scale) {
      rawStr = '0.' + '0'.repeat(norm.scale - digits.length) + digits;
    } else {
      const splitIdx = digits.length - norm.scale;
      rawStr = digits.slice(0, splitIdx) + '.' + digits.slice(splitIdx);
    }

    if (rawStr.includes('.')) {
      rawStr = rawStr.replace(/\.?0+$/, '');
    }

    // Check magnitude for clean scientific fallback on extreme numbers
    const numVal = Number((neg ? '-' : '') + rawStr);
    if (!Number.isFinite(numVal)) {
      throw { code: 'OVERFLOW', message: 'Số quá lớn' };
    }
    const absVal = Math.abs(numVal);
    if (absVal !== 0 && (absVal >= 1e12 || absVal < 1e-9)) {
      const expStr = numVal.toExponential(8).replace(/(\.\d*?[1-9])0+e/, '$1e').replace(/\.0+e/, 'e');
      return expStr;
    }

    return (neg ? '-' : '') + rawStr;
  }

  function normalizeRawNumber(str) {
    const s = String(str || '0');
    if (s === '-0' || s === '-0.' || s === '0.') return '0';
    if (s.endsWith('.')) return s.slice(0, -1);
    return decimalToString(parseDecimal(s));
  }

  function formatNumber(rawStr) {
    if (rawStr === null || rawStr === undefined) return '0';
    const s = String(rawStr);
    if (s === 'Không thể chia cho 0' || s === 'Lỗi' || s === 'Số quá lớn') return s;
    if (/[eE]/.test(s)) return s;

    const neg = s.startsWith('-');
    const unsigned = neg ? s.slice(1) : s;
    const hasDot = unsigned.includes('.');
    const [intPartRaw, fracPart] = unsigned.split('.');
    const intPart = (intPartRaw || '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');

    if (hasDot) {
      return (neg ? '−' : '') + intPart + '.' + (fracPart !== undefined ? fracPart : '');
    }
    return (neg ? '−' : '') + intPart;
  }

  function formatExpressionToken(token) {
    if (OPS.has(token)) return token;
    const formatted = formatNumber(token);
    if (token.startsWith('-') && token !== '-0') {
      return '(' + formatted + ')';
    }
    return formatted;
  }

  function formatExpression(tokens) {
    return tokens.map(formatExpressionToken).join(' ');
  }

  /**
   * Evaluate token array [num, op, num, ...] respecting × and ÷ precedence over + and −.
   */
  function evaluateTokens(tokens) {
    if (!tokens || tokens.length === 0) return '0';

    const clean = tokens.slice();
    if (OPS.has(clean[clean.length - 1])) {
      clean.pop();
    }
    if (clean.length === 0) return '0';

    // First pass: × and ÷
    const reduced = [parseDecimal(clean[0])];
    const remainingOps = [];

    for (let i = 1; i < clean.length; i += 2) {
      const op = clean[i];
      const rhs = parseDecimal(clean[i + 1]);
      if (op === '×') {
        reduced[reduced.length - 1] = mulDec(reduced[reduced.length - 1], rhs);
      } else if (op === '÷') {
        reduced[reduced.length - 1] = divDec(reduced[reduced.length - 1], rhs);
      } else {
        remainingOps.push(op);
        reduced.push(rhs);
      }
    }

    // Second pass: + and −
    let acc = reduced[0];
    for (let i = 0; i < remainingOps.length; i++) {
      const op = remainingOps[i];
      const rhs = reduced[i + 1];
      acc = op === '+' ? addDec(acc, rhs) : subDec(acc, rhs);
    }

    return decimalToString(acc);
  }

  function createCalculator() {
    let tokens = ['0'];
    let justEvaluated = false;
    let lastExpression = '';
    let lastOp = null;
    let lastOperand = null;
    let error = null;

    function resetAll() {
      tokens = ['0'];
      justEvaluated = false;
      lastExpression = '';
      lastOp = null;
      lastOperand = null;
      error = null;
    }

    function currentToken() {
      return tokens[tokens.length - 1];
    }

    function isLastOperator() {
      return OPS.has(currentToken());
    }

    function countDigits(str) {
      return str.replace(/\D/g, '').length;
    }

    function inputDigit(d) {
      const digit = String(d);
      if (!/^[0-9]$/.test(digit)) return getState();

      if (error) resetAll();
      if (justEvaluated) {
        resetAll();
      }

      if (isLastOperator()) {
        tokens.push(digit);
        return getState();
      }

      const cur = currentToken();
      if (/[eE]/.test(cur)) {
        tokens[tokens.length - 1] = digit;
        return getState();
      }

      if (countDigits(cur) >= MAX_INPUT_DIGITS) {
        return getState();
      }

      if (cur === '0') {
        tokens[tokens.length - 1] = digit;
      } else if (cur === '-0') {
        tokens[tokens.length - 1] = '-' + digit;
      } else {
        tokens[tokens.length - 1] = cur + digit;
      }

      return getState();
    }

    function inputDecimal() {
      if (error) resetAll();
      if (justEvaluated) {
        resetAll();
      }

      if (isLastOperator()) {
        tokens.push('0.');
        return getState();
      }

      const cur = currentToken();
      if (/[eE]/.test(cur)) {
        tokens[tokens.length - 1] = '0.';
        return getState();
      }

      if (!cur.includes('.')) {
        tokens[tokens.length - 1] = cur + '.';
      }
      return getState();
    }

    function toggleSign() {
      if (error) {
        resetAll();
        return getState();
      }

      if (justEvaluated) {
        justEvaluated = false;
        lastExpression = '';
      }

      if (isLastOperator()) {
        tokens.push('-0');
        return getState();
      }

      const cur = currentToken();
      if (cur === '0') {
        tokens[tokens.length - 1] = '-0';
      } else if (cur === '-0') {
        tokens[tokens.length - 1] = '0';
      } else if (cur.startsWith('-')) {
        tokens[tokens.length - 1] = cur.slice(1);
      } else {
        tokens[tokens.length - 1] = '-' + cur;
      }
      return getState();
    }

    function inputOperator(rawOp) {
      const opMap = { '+': '+', '-': '−', '−': '−', '*': '×', '×': '×', '/': '÷', '÷': '÷' };
      const op = opMap[rawOp];
      if (!op) return getState();

      if (error) {
        resetAll();
        return getState();
      }

      if (justEvaluated) {
        justEvaluated = false;
        lastExpression = '';
      }

      if (isLastOperator()) {
        tokens[tokens.length - 1] = op;
      } else {
        tokens[tokens.length - 1] = normalizeRawNumber(currentToken());
        tokens.push(op);
      }

      return getState();
    }

    function inputPercent() {
      if (error) return getState();

      if (justEvaluated) {
        justEvaluated = false;
        lastExpression = '';
      }

      if (isLastOperator()) {
        return getState();
      }

      try {
        const curDec = parseDecimal(currentToken());
        const hundred = { coeff: 100n, scale: 0 };
        const pctRatio = divDec(curDec, hundred);

        if (tokens.length >= 3) {
          const prevOp = tokens[tokens.length - 2];
          if (prevOp === '+' || prevOp === '−') {
            const baseStr = evaluateTokens(tokens.slice(0, -2));
            const baseDec = parseDecimal(baseStr);
            tokens[tokens.length - 1] = decimalToString(mulDec(baseDec, pctRatio));
            return getState();
          }
        }

        tokens[tokens.length - 1] = decimalToString(pctRatio);
      } catch (err) {
        error = err && err.message ? err.message : 'Lỗi';
      }
      return getState();
    }

    function backspace() {
      if (error) {
        resetAll();
        return getState();
      }

      if (justEvaluated) {
        justEvaluated = false;
        lastExpression = '';
      }

      if (isLastOperator()) {
        tokens.pop();
        if (tokens.length === 0) tokens = ['0'];
        return getState();
      }

      const cur = currentToken();
      if (/[eE]/.test(cur)) {
        if (tokens.length === 1) {
          tokens[0] = '0';
        } else {
          tokens.pop();
        }
        return getState();
      }

      const next = cur.slice(0, -1);
      if (next === '' || next === '-') {
        if (tokens.length === 1) {
          tokens[0] = '0';
        } else {
          tokens.pop();
        }
      } else {
        tokens[tokens.length - 1] = next;
      }
      return getState();
    }

    function clear() {
      if (error || justEvaluated || (tokens.length === 1 && tokens[0] === '0') || isLastOperator()) {
        resetAll();
        return getState();
      }

      if (tokens.length === 1) {
        tokens[0] = '0';
      } else {
        tokens.pop();
      }
      return getState();
    }

    function evaluate() {
      if (error) {
        return { committed: false, state: getState() };
      }

      if (justEvaluated) {
        if (lastOp && lastOperand !== null) {
          try {
            const exprTokens = [tokens[0], lastOp, lastOperand];
            const exprText = formatExpression(exprTokens);
            const resultRaw = evaluateTokens(exprTokens);
            tokens = [resultRaw];
            lastExpression = exprText + ' =';
            justEvaluated = true;
            return {
              committed: true,
              expression: exprText,
              result: formatNumber(resultRaw),
              rawResult: resultRaw,
              state: getState()
            };
          } catch (err) {
            error = err && err.message ? err.message : 'Lỗi';
            return { committed: false, error, state: getState() };
          }
        }
        return { committed: false, state: getState() };
      }

      if (isLastOperator()) {
        if (tokens.length === 2) {
          tokens = [normalizeRawNumber(tokens[0])];
          return { committed: false, state: getState() };
        }
        tokens.pop();
      }

      if (tokens.length < 3) {
        tokens[0] = normalizeRawNumber(tokens[0]);
        return { committed: false, state: getState() };
      }

      try {
        const cleanTokens = tokens.map((t, idx) => (idx % 2 === 0 ? normalizeRawNumber(t) : t));
        const exprText = formatExpression(cleanTokens);
        const resultRaw = evaluateTokens(cleanTokens);
        lastOp = cleanTokens[cleanTokens.length - 2];
        lastOperand = cleanTokens[cleanTokens.length - 1];
        tokens = [resultRaw];
        lastExpression = exprText + ' =';
        justEvaluated = true;
        return {
          committed: true,
          expression: exprText,
          result: formatNumber(resultRaw),
          rawResult: resultRaw,
          state: getState()
        };
      } catch (err) {
        error = err && err.message ? err.message : 'Lỗi';
        return { committed: false, error, state: getState() };
      }
    }

    function loadValue(rawVal) {
      resetAll();
      try {
        const clean = normalizeRawNumber(String(rawVal).replace(/−/g, '-'));
        tokens = [clean];
      } catch (_) {
        tokens = ['0'];
      }
      return getState();
    }

    function getPreview() {
      if (error || justEvaluated || tokens.length < 3 || isLastOperator()) {
        return '';
      }
      try {
        const previewRaw = evaluateTokens(tokens);
        return formatNumber(previewRaw);
      } catch (_) {
        return '';
      }
    }

    function getClearLabel() {
      if (error || justEvaluated || isLastOperator() || (tokens.length === 1 && tokens[0] === '0')) {
        return 'AC';
      }
      return 'C';
    }

    function getActiveOperator() {
      if (!error && !justEvaluated && isLastOperator()) {
        return currentToken();
      }
      return null;
    }

    function getState() {
      let displayRaw = '0';
      if (error) {
        displayRaw = error;
      } else if (isLastOperator()) {
        displayRaw = tokens[tokens.length - 2] || '0';
      } else {
        displayRaw = currentToken();
      }

      const expressionDisplay = error
        ? formatExpression(tokens)
        : justEvaluated
          ? lastExpression
          : tokens.length > 1
            ? formatExpression(tokens)
            : '';

      return {
        display: error ? error : formatNumber(displayRaw),
        rawDisplay: displayRaw,
        expression: expressionDisplay,
        preview: getPreview(),
        clearLabel: getClearLabel(),
        activeOperator: getActiveOperator(),
        hasError: Boolean(error),
        justEvaluated,
        tokens: tokens.slice()
      };
    }

    return {
      inputDigit,
      inputDecimal,
      toggleSign,
      inputOperator,
      inputPercent,
      backspace,
      clear,
      evaluate,
      loadValue,
      getState
    };
  }

  return {
    createCalculator,
    formatNumber,
    evaluateTokens,
    parseDecimal,
    decimalToString
  };
});
