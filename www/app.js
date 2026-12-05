(function () {
  'use strict';

  const calc = window.YunzyEngine.createCalculator();
  const Storage = window.YunzyStorage;

  const els = {
    viewCalc: document.getElementById('viewCalc'),
    viewHistory: document.getElementById('viewHistory'),
    tabCalc: document.getElementById('tabCalc'),
    tabHistory: document.getElementById('tabHistory'),
    dock: document.querySelector('.floating-dock'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    themeIcon: document.getElementById('themeIcon'),
    themeLabel: document.getElementById('themeLabel'),
    expressionDisplay: document.getElementById('expressionDisplay'),
    resultDisplay: document.getElementById('resultDisplay'),
    previewDisplay: document.getElementById('previewDisplay'),
    clearKey: document.getElementById('clearKey'),
    keypad: document.getElementById('keypad'),
    historySubtitle: document.getElementById('historySubtitle'),
    historySearchWrap: document.getElementById('historySearchWrap'),
    historySearchInput: document.getElementById('historySearchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    clearAllHistoryBtn: document.getElementById('clearAllHistoryBtn'),
    historyList: document.getElementById('historyList'),
    historyEmpty: document.getElementById('historyEmpty'),
    emptyTitle: document.getElementById('emptyTitle'),
    emptyDesc: document.getElementById('emptyDesc'),
    confirmModal: document.getElementById('confirmModal'),
    modalCancelBtn: document.getElementById('modalCancelBtn'),
    modalConfirmBtn: document.getElementById('modalConfirmBtn'),
    glassToast: document.getElementById('glassToast')
  };

  let historyItems = Storage.loadHistory();
  let themeMode = Storage.getTheme();
  let activeTab = 'calc';
  let searchQuery = '';
  let toastTimer = null;

  const THEME_ICONS = {
    system:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/></svg>',
    light:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77"/></svg>',
    dark:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg>'
  };

  const THEME_LABELS = {
    system: 'Hệ thống',
    light: 'Sáng',
    dark: 'Tối'
  };

  let iosHapticLabel = null;

  function isAppleTouchDevice() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function triggerIosTaptic() {
    try {
      if (!iosHapticLabel) {
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.setAttribute('switch', '');
        input.id = 'iosHapticSwitch';
        input.setAttribute('aria-hidden', 'true');
        input.tabIndex = -1;
        input.style.cssText =
          'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;';

        const label = document.createElement('label');
        label.htmlFor = 'iosHapticSwitch';
        label.setAttribute('aria-hidden', 'true');
        label.style.cssText =
          'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;';

        document.body.appendChild(input);
        document.body.appendChild(label);
        iosHapticLabel = label;
      }
      iosHapticLabel.click();
    } catch (_) {}
  }

  function haptic(style) {
    const mode = style || 'light';

    if (window.YunzyHaptics && typeof window.YunzyHaptics.impact === 'function') {
      try {
        window.YunzyHaptics.impact(mode);
        return;
      } catch (_) {}
    }

    if (isAppleTouchDevice()) {
      triggerIosTaptic();
      return;
    }

    if (navigator.vibrate) {
      try {
        if (mode === 'heavy' || mode === 'error') {
          navigator.vibrate([14, 30, 14]);
        } else if (mode === 'medium') {
          navigator.vibrate(16);
        } else {
          navigator.vibrate(10);
        }
      } catch (_) {}
    }
  }

  function showToast(msg) {
    if (toastTimer) clearTimeout(toastTimer);
    els.glassToast.textContent = msg;
    els.glassToast.hidden = false;
    toastTimer = setTimeout(() => {
      els.glassToast.hidden = true;
    }, 1700);
  }

  async function copyText(text) {
    const clean = String(text || '').replace(/−/g, '-');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(clean);
      } else {
        throw new Error('fallback');
      }
      showToast('Đã sao chép: ' + text);
    } catch (_) {
      try {
        const ta = document.createElement('textarea');
        ta.value = clean;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast('Đã sao chép: ' + text);
      } catch (__) {
        showToast('Không thể sao chép');
      }
    }
  }

  // Theme management
  const darkMedia = window.matchMedia('(prefers-color-scheme: dark)');

  function applyTheme(mode) {
    themeMode = mode;
    const resolvedDark = mode === 'dark' || (mode === 'system' && darkMedia.matches);
    document.documentElement.setAttribute('data-theme', resolvedDark ? 'dark' : 'light');
    const themeMeta = document.getElementById('themeColorMeta');
    if (themeMeta) {
      themeMeta.setAttribute('content', resolvedDark ? '#14161B' : '#F5F6F8');
    }
    els.themeIcon.innerHTML = THEME_ICONS[mode] || THEME_ICONS.system;
    els.themeLabel.textContent = THEME_LABELS[mode] || THEME_LABELS.system;
  }

  function cycleTheme() {
    haptic('light');
    const order = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(themeMode) + 1) % order.length];
    Storage.setTheme(next);
    applyTheme(next);
  }

  if (darkMedia.addEventListener) {
    darkMedia.addEventListener('change', () => {
      if (themeMode === 'system') applyTheme('system');
    });
  }

  // Fit result text size cleanly for long numbers
  function fitResultFont(text, hasError) {
    if (hasError) {
      els.resultDisplay.style.fontSize = '';
      return;
    }
    const len = String(text || '').length;
    if (len > 14) {
      els.resultDisplay.style.fontSize = 'clamp(26px, 4.6vh, 36px)';
    } else if (len > 10) {
      els.resultDisplay.style.fontSize = 'clamp(32px, 5.5vh, 46px)';
    } else {
      els.resultDisplay.style.fontSize = '';
    }
  }

  function renderCalc() {
    const state = calc.getState();

    els.expressionDisplay.textContent = state.expression;
    els.expressionDisplay.scrollLeft = els.expressionDisplay.scrollWidth;

    els.resultDisplay.textContent = state.display;
    els.resultDisplay.classList.toggle('is-error', state.hasError);
    fitResultFont(state.display, state.hasError);

    els.previewDisplay.textContent = state.preview ? '= ' + state.preview : '';
    els.clearKey.textContent = state.clearLabel;

    const opButtons = els.keypad.querySelectorAll('.key-op');
    opButtons.forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.op === state.activeOperator);
    });
  }

  function handleEvaluate() {
    const res = calc.evaluate();
    renderCalc();
    if (res && res.error) {
      haptic('heavy');
    } else if (res && res.committed) {
      haptic('medium');
      historyItems = Storage.addEntry({
        expression: res.expression,
        result: res.result,
        rawResult: res.rawResult
      });
      renderHistory();
    }
  }

  function handleKeyInput(button) {
    const digit = button.dataset.digit;
    const op = button.dataset.op;
    const action = button.dataset.action;

    if (digit !== undefined) {
      haptic('light');
      calc.inputDigit(digit);
      renderCalc();
    } else if (op !== undefined) {
      haptic('medium');
      calc.inputOperator(op);
      renderCalc();
    } else if (action === 'decimal') {
      haptic('light');
      calc.inputDecimal();
      renderCalc();
    } else if (action === 'sign') {
      haptic('light');
      calc.toggleSign();
      renderCalc();
    } else if (action === 'percent') {
      haptic('light');
      calc.inputPercent();
      renderCalc();
    } else if (action === 'backspace') {
      haptic('light');
      calc.backspace();
      renderCalc();
    } else if (action === 'clear') {
      haptic('medium');
      calc.clear();
      renderCalc();
    } else if (action === 'evaluate') {
      handleEvaluate();
    }
  }

  // Zero-delay tactile pointer handling with click fallback for keyboard/a11y
  let lastPointerTime = 0;
  els.keypad.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest('.key');
    if (!btn) return;
    e.preventDefault();
    lastPointerTime = Date.now();
    btn.classList.add('is-pressed');
    setTimeout(() => btn.classList.remove('is-pressed'), 130);
    handleKeyInput(btn);
  });

  els.keypad.addEventListener('click', (e) => {
    if (Date.now() - lastPointerTime < 450) return;
    const btn = e.target.closest('.key');
    if (!btn) return;
    handleKeyInput(btn);
  });

  // Tab switching
  function switchTab(tab) {
    if (activeTab === tab) return;
    haptic('light');
    activeTab = tab;
    const isHistory = tab === 'history';

    els.viewCalc.hidden = isHistory;
    els.viewCalc.classList.toggle('is-active', !isHistory);

    els.viewHistory.hidden = !isHistory;
    els.viewHistory.classList.toggle('is-active', isHistory);

    els.tabCalc.classList.toggle('is-active', !isHistory);
    els.tabCalc.setAttribute('aria-selected', String(!isHistory));

    els.tabHistory.classList.toggle('is-active', isHistory);
    els.tabHistory.setAttribute('aria-selected', String(isHistory));

    els.dock.classList.toggle('is-history', isHistory);

    if (isHistory) {
      renderHistory();
    }
  }

  els.tabCalc.addEventListener('click', () => switchTab('calc'));
  els.tabHistory.addEventListener('click', () => switchTab('history'));
  els.themeToggleBtn.addEventListener('click', cycleTheme);

  els.resultDisplay.addEventListener('click', () => {
    const state = calc.getState();
    if (!state.hasError) {
      haptic('light');
      copyText(state.display);
    }
  });

  // History formatting helpers
  function formatDateGroup(ts) {
    const d = new Date(ts);
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffDays = Math.round((startToday - startTarget) / 86400000);

    if (diffDays === 0) return 'Hôm nay';
    if (diffDays === 1) return 'Hôm qua';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return dd + '/' + mm + '/' + yyyy;
  }

  function formatTime(ts) {
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return hh + ':' + min;
  }

  function renderHistory() {
    const total = historyItems.length;
    els.historySubtitle.textContent = total + ' phép tính · Lưu trên máy';
    els.clearAllHistoryBtn.hidden = total === 0;
    els.historySearchWrap.hidden = total === 0;

    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? historyItems.filter(
          (item) =>
            item.expression.toLowerCase().includes(q) ||
            item.result.toLowerCase().includes(q)
        )
      : historyItems;

    els.historyList.innerHTML = '';

    if (filtered.length === 0) {
      els.historyEmpty.hidden = false;
      if (total > 0 && q) {
        els.emptyTitle.textContent = 'Không tìm thấy kết quả';
        els.emptyDesc.textContent = 'Không có phép tính nào khớp với từ khóa "' + searchQuery.trim() + '".';
      } else {
        els.emptyTitle.textContent = 'Chưa có lịch sử phép tính';
        els.emptyDesc.textContent =
          'Các phép tính sau khi nhấn = sẽ tự động lưu ngoại tuyến ngay trên thiết bị này.';
      }
      return;
    }

    els.historyEmpty.hidden = true;

    let currentGroup = '';
    const fragment = document.createDocumentFragment();

    filtered.forEach((item) => {
      const groupLabel = formatDateGroup(item.timestamp);
      if (groupLabel !== currentGroup) {
        currentGroup = groupLabel;
        const header = document.createElement('div');
        header.className = 'history-group-label';
        header.textContent = groupLabel;
        fragment.appendChild(header);
      }

      const card = document.createElement('div');
      card.className = 'history-card';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-label', item.expression + ' bằng ' + item.result + ', chạm để nạp lại');

      const body = document.createElement('div');
      body.className = 'history-card-body';

      const exprEl = document.createElement('div');
      exprEl.className = 'history-expr';
      exprEl.textContent = item.expression + ' =';

      const resRow = document.createElement('div');
      resRow.className = 'history-res-row';

      const resEl = document.createElement('div');
      resEl.className = 'history-res';
      resEl.textContent = item.result;

      const timeEl = document.createElement('span');
      timeEl.className = 'history-time';
      timeEl.textContent = formatTime(item.timestamp);

      resRow.appendChild(resEl);
      resRow.appendChild(timeEl);
      body.appendChild(exprEl);
      body.appendChild(resRow);

      const actions = document.createElement('div');
      actions.className = 'history-card-actions';

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'history-action-btn';
      copyBtn.setAttribute('aria-label', 'Sao chép kết quả');
      copyBtn.title = 'Sao chép';
      copyBtn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 3h9A1.5 1.5 0 0 1 14.5 4.5v1"/></svg>';
      copyBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        haptic('light');
        copyText(item.result);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'history-action-btn delete-btn';
      delBtn.setAttribute('aria-label', 'Xóa mục này');
      delBtn.title = 'Xóa';
      delBtn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M9.5 7V4.8A1.3 1.3 0 0 1 10.8 3.5h2.4a1.3 1.3 0 0 1 1.3 1.3V7"/><path d="M6.5 7l.9 12a2 2 0 0 0 2 1.85h5.2a2 2 0 0 0 2-1.85l.9-12"/></svg>';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        haptic('heavy');
        historyItems = Storage.deleteEntry(item.id);
        renderHistory();
      });

      actions.appendChild(copyBtn);
      actions.appendChild(delBtn);

      card.appendChild(body);
      card.appendChild(actions);

      const loadIntoCalc = () => {
        haptic('medium');
        calc.loadValue(item.rawResult || item.result);
        renderCalc();
        switchTab('calc');
        showToast('Đã nạp ' + item.result);
      };

      card.addEventListener('click', loadIntoCalc);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          loadIntoCalc();
        }
      });

      fragment.appendChild(card);
    });

    els.historyList.appendChild(fragment);
  }

  // Search history
  els.historySearchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    els.clearSearchBtn.hidden = searchQuery.length === 0;
    renderHistory();
  });

  els.clearSearchBtn.addEventListener('click', () => {
    searchQuery = '';
    els.historySearchInput.value = '';
    els.clearSearchBtn.hidden = true;
    renderHistory();
  });

  // Clear all confirmation sheet
  function openConfirmModal() {
    haptic('light');
    els.confirmModal.hidden = false;
  }

  function closeConfirmModal() {
    els.confirmModal.hidden = true;
  }

  els.clearAllHistoryBtn.addEventListener('click', openConfirmModal);
  els.modalCancelBtn.addEventListener('click', closeConfirmModal);
  els.confirmModal.addEventListener('click', (e) => {
    if (e.target === els.confirmModal) closeConfirmModal();
  });
  els.modalConfirmBtn.addEventListener('click', () => {
    haptic('heavy');
    historyItems = Storage.clearHistory();
    searchQuery = '';
    els.historySearchInput.value = '';
    els.clearSearchBtn.hidden = true;
    closeConfirmModal();
    renderHistory();
    showToast('Đã xóa toàn bộ lịch sử');
  });

  // Hardware keyboard support
  window.addEventListener('keydown', (e) => {
    if (document.activeElement === els.historySearchInput) return;
    if (!els.confirmModal.hidden) {
      if (e.key === 'Escape') closeConfirmModal();
      return;
    }
    if (activeTab !== 'calc') return;

    const k = e.key;
    if (/^[0-9]$/.test(k)) {
      e.preventDefault();
      calc.inputDigit(k);
      renderCalc();
    } else if (k === '.' || k === ',') {
      e.preventDefault();
      calc.inputDecimal();
      renderCalc();
    } else if (k === '+' || k === '-' || k === '*' || k === '/') {
      e.preventDefault();
      calc.inputOperator(k);
      renderCalc();
    } else if (k === '%') {
      e.preventDefault();
      calc.inputPercent();
      renderCalc();
    } else if (k === 'Enter' || k === '=') {
      e.preventDefault();
      handleEvaluate();
    } else if (k === 'Backspace') {
      e.preventDefault();
      calc.backspace();
      renderCalc();
    } else if (k === 'Escape' || k === 'Delete') {
      e.preventDefault();
      calc.clear();
      renderCalc();
    }
  });

  // Register Service Worker on http/https origins for iOS/Desktop PWA offline support
  if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // Initial render + IndexedDB hydration
  applyTheme(themeMode);
  renderCalc();
  renderHistory();

  Storage.hydrateFromDB().then((restored) => {
    if (restored && restored.length > historyItems.length) {
      historyItems = restored;
      renderHistory();
    }
  });

  Storage.hydrateThemeFromDB().then((restoredTheme) => {
    if (restoredTheme !== themeMode) {
      applyTheme(restoredTheme);
    }
  });
})();
