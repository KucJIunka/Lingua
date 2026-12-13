const view = document.querySelector('#view');
const breadcrumbCurrent = document.querySelector('#breadcrumbCurrent');
const toast = document.querySelector('#toast');

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    showToast('Не удалось сохранить данные.');
  }
}

function profileEmail() {
  return window.LinguaFlows ? window.LinguaFlows.currentEmail() : '';
}

function profileStorageKey(name) {
  return 'lingua-' + name + ':' + (profileEmail() || 'guest');
}

function readProfileStorage(name, fallback) {
  return readStorage(profileStorageKey(name), fallback);
}

function writeProfileStorage(name, value) {
  writeStorage(profileStorageKey(name), value);
}

function activeLevelStorageKey() {
  const email = window.LinguaFlows && window.LinguaFlows.currentEmail();
  return email ? 'lingua-active-level:' + email : 'lingua-active-level';
}

let topics = [];
let scenarios = [];
let activeLevel = readStorage(activeLevelStorageKey(), readStorage('lingua-active-level', 'A2'));
let dictionary = readProfileStorage('dictionary', []);
let progress = readProfileStorage('topic-progress', {});
let sessions = readProfileStorage('chat-sessions', {});
let loadedProfileEmail = profileEmail();
let dictionaryQuery = '';
let dictionaryFilter = 'all';
let dictionaryDeletePendingWordId = '';
let toastTimer;

const levels = ['A1', 'A2', 'B1', 'B2'];
const levelNames = { A1: 'Начальный', A2: 'Элементарный', B1: 'Средний', B2: 'Выше среднего' };
const levelDescriptions = {
  A1: 'Начни с простых фраз и повседневных слов.',
  A2: 'Учись увереннее говорить о привычных вещах.',
  B1: 'Практикуй английский для учёбы, работы и поездок.',
  B2: 'Обсуждай сложные темы и выражай своё мнение.'
};
const topicIcons = ['✳', '⌂', '☕', '◷', '☼', '↗', '✈', '＋', '◇', '▣', '◎', '↗'];
const sourceNames = { theory: 'Теория', chat: 'Чат', exercise: 'Практика', custom: 'Моё слово' };

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
  });
}

function normalizeAnswer(value) {
  return String(value || '').toLowerCase().replace(/[’‘]/g, "'").replace(/\./g, '').replace(/\s+/g, ' ').trim();
}

function getRoute() {
  const parts = window.location.hash.replace(/^#/, '').split('/');
  const page = parts[0] || (window.LinguaFlows ? window.LinguaFlows.defaultPage() : 'topics');
  return { page: page, id: parts[1] || '' };
}

function getTopic(id) {
  return topics.find(function (topic) { return topic.topic_id === id; });
}

function getScenario(id) {
  return scenarios.find(function (scenario) { return scenario.scenario_id === id; });
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(function () { toast.classList.remove('is-visible'); }, 2300);
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'сегодня';
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(date);
}

function requiredLevel(level) {
  const index = levels.indexOf(level);
  return index > 0 ? levels[index - 1] : '';
}

function isLevelLocked(level) {
  return levels.indexOf(level) > levels.indexOf(activeLevel);
}

function lockIconMarkup() {
  return '<svg class="lock-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="4.5" y="10" width="15" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="15.5" r="1.1" fill="currentColor"/><path d="M12 16.6v1.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
}

function updateNavigation(route) {
  const navForPage = { topic: 'topics', exercise: 'practice', 'topic-test': 'practice', chat: 'practice', rule: 'rules', cards: 'dictionary' };
  const active = navForPage[route.page] || route.page;
  document.querySelectorAll('[data-nav]').forEach(function (link) {
    const isActive = link.dataset.nav === active;
    link.classList.toggle('is-active', isActive);
    if (isActive) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (window.LinguaFlows) activeLevel = window.LinguaFlows.currentLevel(activeLevel);
  const levelLabel = document.querySelector('#activeLevelLabel');
  const email = window.LinguaFlows ? window.LinguaFlows.currentEmail() : '';
  const displayName = window.LinguaFlows && email ? window.LinguaFlows.accountName(email) : 'Ученик';
  if (levelLabel) levelLabel.textContent = displayName + ' · ' + activeLevel;
  const initials = displayName.charAt(0).toLocaleUpperCase('ru-RU');
  document.querySelectorAll('.topbar-avatar, .profile-avatar').forEach(function (avatar) { avatar.textContent = initials; });
  const profileName = document.querySelector('.profile-copy strong');
  if (profileName) profileName.textContent = displayName;
  const headerBrand = document.querySelector('.topbar-brand');
  const isTestPage = window.LinguaFlows && window.LinguaFlows.testPages().includes(route.page);
  if (headerBrand) headerBrand.classList.toggle('is-visible', !!isTestPage);
  const labels = {
    home: 'Личный кабинет', topics: 'Темы', topic: 'Страница темы', practice: 'Практика', exercise: 'Практика',
    'topic-test': 'Тест по теме', 'level-test': 'Контрольная уровня', dictionary: 'Словарик', cards: 'Повторение слов',
    rules: 'Справочник', rule: 'Правило', progress: 'Прогресс', chat: 'Разговор по сценарию', 'free-chat': 'Свободный разговор'
  };
  if (breadcrumbCurrent) breadcrumbCurrent.textContent = labels[route.page] || 'Темы';
}

function render() {
  const activeEmail = profileEmail();
  if (activeEmail !== loadedProfileEmail) {
    loadedProfileEmail = activeEmail;
    dictionary = readProfileStorage('dictionary', []);
    progress = readProfileStorage('topic-progress', {});
    sessions = readProfileStorage('chat-sessions', {});
    dictionaryQuery = '';
    dictionaryFilter = 'all';
  }
  const route = getRoute();
  if (route.page !== 'dictionary') dictionaryDeletePendingWordId = '';
  if (route.page === 'chat-history') {
    window.location.hash = '#free-chat';
    return;
  }
  const accountMenu = document.querySelector('#accountMenu');
  if (accountMenu) accountMenu.hidden = true;
  document.querySelectorAll('[data-flow-action="toggle-account"]').forEach(function (button) {
    button.setAttribute('aria-expanded', 'false');
  });
  updateNavigation(route);
  const flows = window.LinguaFlows;
  const isAuthPage = flows && flows.authPages().includes(route.page);
  const isTestPage = flows && flows.testPages().includes(route.page);
  document.body.classList.toggle('auth-mode', !!isAuthPage);
  document.body.classList.toggle('test-mode', !!isTestPage);
  if (isAuthPage) {
    view.innerHTML = flows.renderAuth(route);
    return;
  }
  if (flows && !flows.accessAllowed(route.page)) {
    window.location.hash = '#register';
    return;
  }
  if (flows && isTestPage) {
    view.innerHTML = flows.renderTest(route);
    return;
  }
  if (flows && !flows.savedResult(flows.currentEmail())) {
    window.location.hash = '#test-intro';
    return;
  }
  if (window.LinguaStudy && window.LinguaStudy.hasPage(route.page)) {
    view.innerHTML = window.LinguaStudy.render(route);
    return;
  }
  if (!topics.length) return;

  if (route.page === 'topic') {
    const topic = getTopic(route.id);
    if (topic && !progress[topic.topic_id]) {
      progress[topic.topic_id] = 'started';
      writeProfileStorage('topic-progress', progress);
    }
    const isLocked = topic && isLevelLocked(topic.level);
    view.innerHTML = topic && !isLocked ? renderTopic(topic) : renderMissing(isLocked ? 'Эта тема откроется после завершения уровня ' + requiredLevel(topic.level) + '.' : 'Тема не найдена.');
  } else if (route.page === 'dictionary') {
    view.innerHTML = renderDictionary();
    renderDictionaryList();
  } else if (route.page === 'chat') {
    const scenario = getScenario(route.id);
    if (scenario && isLevelLocked(scenario.level)) {
      view.innerHTML = renderLockedScenario(scenario);
    } else {
      view.innerHTML = scenario ? renderChat(scenario) : renderScenarioPicker();
      if (scenario) scrollChatToBottom();
    }
  } else {
    view.innerHTML = renderTopics();
  }
}

function renderTopics() {
  const recommended = topics.find(function (topic) {
    const status = window.LinguaStudy && window.LinguaStudy.topicStatus(topic.topic_id);
    return topic.level === activeLevel && !(status && status.className === 'is-passed');
  }) || topics.find(function (topic) { return topic.level === activeLevel; }) || topics.find(function (topic) { return topic.scenario_id === 'park_talk_a2'; });
  const groups = levels.map(function (level) {
    const entries = topics.filter(function (topic) { return topic.level === level; }).sort(function (a, b) { return a.order - b.order; });
    if (!entries.length) return '';
    const locked = isLevelLocked(level);
    const heading = level + (level === activeLevel ? ' · Рекомендуем для тебя' : '');
    return '<section class="catalog-level-section"><h2 class="catalog-level-title">' + escapeHtml(heading) + '</h2><div class="topic-grid">' +
      entries.map(function (topic) { return renderCatalogCard(topic, locked, topic.topic_id === (recommended && recommended.topic_id)); }).join('') +
      '</div></section>';
  }).join('');

  return [
    '<section class="page-intro catalog-intro"><p class="page-kicker"><span class="kicker-mark">●</span> ОБУЧЕНИЕ</p>',
      '<h1 class="page-title">Темы английского</h1><p class="page-subtitle">12 жизненных ситуаций · 4 уровня · темы открываются по мере обучения</p>',
    '</section>',
    '<section class="catalog-level-callout"><div><strong>Твой уровень — ', escapeHtml(activeLevel), '</strong><p>', escapeHtml(recommended ? 'Рекомендуем «' + recommended.title + '». Темы ниже можно открыть вручную.' : levelDescriptions[activeLevel]), '</p></div><a class="primary-button" href="#topic/', escapeHtml(recommended ? recommended.topic_id : ''), '">К рекомендуемой теме <span>→</span></a></section>',
    groups
  ].join('');
}

function renderCatalogCard(topic, locked, recommended) {
  const scenario = getScenario(topic.scenario_id);
  const studyStatus = window.LinguaStudy && window.LinguaStudy.topicStatus(topic.topic_id);
  const status = studyStatus ? studyStatus.label : progress[topic.topic_id] ? 'В процессе' : 'Не начата';
  const statusClass = studyStatus ? studyStatus.className : progress[topic.topic_id] ? 'is-in-progress' : '';
  const actionLabel = studyStatus && studyStatus.className === 'is-passed' ? 'Тема пройдена' : progress[topic.topic_id] ? 'Продолжить' : 'Открыть тему';
  const content = '<div class="catalog-card-status ' + statusClass + '">' + escapeHtml(status) + '</div>' +
    '<h3>' + escapeHtml(topic.title) + '</h3>' +
    '<p class="catalog-card-grammar">' + escapeHtml(topic.grammar && topic.grammar.title ? topic.grammar.title : '') + '</p>' +
    '<p class="catalog-card-copy">' + escapeHtml(scenario ? scenario.title : topic.intro) + '</p>' +
    '<span class="catalog-card-action ' + (recommended ? 'is-primary' : '') + '">' + actionLabel + '</span>';
  if (locked) {
    return '<article class="topic-card is-locked"><div class="catalog-card-content">' + content + '</div><div class="topic-lock-cover">' + lockIconMarkup() + '<strong>Пока недоступно</strong><small>После завершения уровня ' + escapeHtml(requiredLevel(topic.level)) + '</small></div></article>';
  }
  return '<a class="topic-card ' + (recommended ? 'is-recommended' : '') + '" href="#topic/' + escapeHtml(topic.topic_id) + '"><div class="catalog-card-content">' + content + '</div></a>';
}

function renderTopic(topic) {
  const scenario = getScenario(topic.scenario_id);
  const words = Array.isArray(topic.vocabulary) ? topic.vocabulary : [];
  const grammar = topic.grammar || {};
  const miniCheck = Array.isArray(topic.mini_check) ? topic.mini_check : [];
  const theoryStudied = window.LinguaStudy && window.LinguaStudy.topicStudied(topic.topic_id);
  return [
    '<a class="back-link" href="#topics"><span>←</span> Темы</a>',
    '<section class="topic-page-heading"><p class="topic-breadcrumb">Темы <span>›</span> ', escapeHtml(topic.level), ' <span>›</span> Теория</p>',
      '<h1 class="page-title">', escapeHtml(topic.title), '</h1><p class="page-subtitle">', escapeHtml(topic.intro), '</p>',
      '<div class="topic-status-strip"><span class="topic-status-chip is-selected">', theoryStudied ? 'Теория изучена' : 'Теория темы', '</span><span class="topic-status-chip">', words.length, ' слов</span><span class="topic-status-chip">Мини-проверка</span></div>',
    '</section>',
    '<section class="content-section vocabulary-section" aria-labelledby="vocabularyHeading"><div class="content-section-heading"><div><h2 id="vocabularyHeading">', words.length, ' слов по теме</h2><p>Нажми «+», чтобы сохранить слово. Добавленные слова отметим галочкой.</p></div></div>',
      '<div class="vocabulary-list">', words.map(function (word) { return renderWordCard(word); }).join(''), '</div>',
    '</section>',
    '<section class="content-section" aria-labelledby="grammarHeading"><article class="grammar-card"><div class="content-section-heading"><div><h2 id="grammarHeading">Грамматика · ', escapeHtml(grammar.title || 'Правило темы'), '</h2></div></div>',
        '<p class="grammar-rule">', escapeHtml(grammar.rule_text || ''), '</p>',
        '<div class="formula-box"><span class="formula-label">Формула</span><div class="formula-text">', escapeHtml(grammar.formula || '—'), '</div></div>',
        '<div class="examples-title">Примеры</div><div class="examples-grid">', (grammar.examples || []).map(function (example) { return '<div class="example-line"><span class="example-check">○</span><span>' + escapeHtml(example) + '</span></div>'; }).join(''), '</div>',
        grammar.common_mistake ? '<div class="mistake-box"><span class="mistake-label">Частая ошибка</span><span class="mistake-wrong">' + escapeHtml(grammar.common_mistake.wrong) + '</span><span class="mistake-arrow">→</span><span class="mistake-right">' + escapeHtml(grammar.common_mistake.right) + '</span></div>' : '',
      '</article></section>',
    miniCheck.length ? [
      '<section class="content-section mini-check-section" aria-labelledby="miniCheckHeading"><div class="mini-check-panel"><div class="content-section-heading"><div><h2 id="miniCheckHeading">Проверь себя</h2><p>Мини-проверка не влияет на результат темы. Можно попробовать ещё раз.</p></div><span class="section-caption">Без оценки</span></div><div class="mini-check-list">',
        miniCheck.map(function (item, index) { return renderMiniQuestion(item, index, topic); }).join(''),
      '</div></div></section>'
    ].join('') : '',
    '<section class="practice-callout"><div class="practice-callout-copy"><strong>Что дальше?</strong><span>Выбери практику или разговор по сценарию.</span></div>',
      '<a class="primary-button" href="#practice/' + escapeHtml(topic.topic_id) + '">Выбрать практику <span>→</span></a>',
      theoryStudied ? '' : '<button class="secondary-button" type="button" data-study-action="mark-topic-studied" data-topic="' + escapeHtml(topic.topic_id) + '">Отметить теорию изученной</button>',
      scenario ? '<a class="text-button" href="#chat/' + escapeHtml(scenario.scenario_id) + '">Сразу к разговору</a>' : '',
    '</section>'
  ].join('');
}

function renderWordCard(word) {
  const isAdded = dictionary.some(function (item) { return item.wordId === word.word_id; });
  return [
    '<article class="vocab-row"><div class="vocab-row-main"><div class="vocab-copy"><h3>', escapeHtml(word.word), '</h3><span class="word-ipa">', escapeHtml(word.ipa || ''), ' · ', escapeHtml(word.translation_ru || ''), '</span><p class="word-example">', escapeHtml(word.example_en || ''), '</p></div>',
      '<button type="button" class="add-word-button ', isAdded ? 'is-added' : '', '" data-action="add-word" data-word-id="', escapeHtml(word.word_id), '" ', isAdded ? 'disabled aria-label="Слово уже в словарике"' : 'aria-label="Добавить ' + escapeHtml(word.word) + ' в словарик"', '><span>', isAdded ? '✓' : '+', '</span></button></div>',
      word.example_ru ? '<p class="vocab-example-ru">' + escapeHtml(word.example_ru) + '</p>' : '',
    '</article>'
  ].join('');
}

function renderMiniQuestion(item, index, topic) {
  const match = String(item.question || '').match(/\(([^)]+)\)/);
  const options = match ? match[1].split('/').map(function (option) { return option.trim(); }).filter(Boolean) : (item.options || []);
  const questionText = match ? String(item.question).replace(match[0], '').trim() : item.question;
  const response = options.length ? optionsMarkup(item, index, topic, options) :
    '<input class="mini-answer-input" type="text" autocomplete="off" placeholder="Твой ответ..." aria-label="Твой ответ на вопрос ' + (index + 1) + '"><div class="mini-answer-row"><button type="button" class="mini-check-button" data-action="check-mini">Проверить себя</button><span class="mini-check-result" aria-live="polite"></span></div>';
  return '<div class="mini-question" data-answer="' + escapeHtml(item.answer) + '"><span class="mini-question-number">' + String(index + 1).padStart(2, '0') + '</span><div class="mini-question-content"><p class="mini-question-text">' + escapeHtml(questionText) + '</p>' + response + '</div></div>';
}

function optionsMarkup(item, index, topic, options) {
  const name = 'mini-' + topic.topic_id + '-' + index;
  return '<div class="mini-options">' + options.map(function (option) {
    return '<label class="mini-option"><input type="radio" name="' + escapeHtml(name) + '" value="' + escapeHtml(option) + '"><span>' + escapeHtml(option) + '</span></label>';
  }).join('') + '</div><div class="mini-answer-row"><button type="button" class="mini-check-button" data-action="check-mini">Проверить себя</button><span class="mini-check-result" aria-live="polite"></span></div>';
}

function renderDictionary() {
  return [
    '<section class="page-intro"><p class="page-kicker"><span class="kicker-mark">●</span> МОЯ ПРОГРАММА</p><h1 class="page-title">Мой словарик</h1><p class="page-subtitle">', dictionary.length, ' ', pluralWord(dictionary.length, ['слово', 'слова', 'слов']), ' сохранено · слова из курса и твои собственные слова собраны в одном месте</p></section>',
    '<div class="dictionary-layout"><main class="dictionary-primary">',
      '<div class="dictionary-toolbar"><label class="dictionary-search"><span class="dictionary-search-icon">⌕</span><input id="dictionarySearch" type="search" value="', escapeHtml(dictionaryQuery), '" placeholder="Слово или перевод..." aria-label="Поиск по словарику"></label>',
        '<div class="dictionary-filters" aria-label="Источник слов">',
          '<button type="button" class="filter-chip ', dictionaryFilter === 'all' ? 'is-active' : '', '" data-action="source-filter" data-filter="all">Все · ', dictionary.length, '</button>',
          '<button type="button" class="filter-chip ', dictionaryFilter === 'theory' ? 'is-active' : '', '" data-action="source-filter" data-filter="theory">Теория · ', dictionary.filter(function (item) { return item.source === 'theory'; }).length, '</button>',
          '<button type="button" class="filter-chip ', dictionaryFilter === 'exercise' ? 'is-active' : '', '" data-action="source-filter" data-filter="exercise">Практика · ', dictionary.filter(function (item) { return item.source === 'exercise'; }).length, '</button>',
          '<button type="button" class="filter-chip ', dictionaryFilter === 'chat' ? 'is-active' : '', '" data-action="source-filter" data-filter="chat">Чат · ', dictionary.filter(function (item) { return item.source === 'chat'; }).length, '</button>',
          '<button type="button" class="filter-chip ', dictionaryFilter === 'custom' ? 'is-active' : '', '" data-action="source-filter" data-filter="custom">Мои слова · ', dictionary.filter(function (item) { return item.source === 'custom'; }).length, '</button>',
        '</div></div>',
      '<div class="dictionary-summary"><span>Показано <strong id="dictionaryResultCount">', dictionary.length, '</strong> из ', dictionary.length, '</span><span>Сначала новые слова ↓</span></div>',
      '<div class="dictionary-list" id="dictionaryList"></div>',
    '</main><aside class="dictionary-sidebar">',
      '<article class="dictionary-side-card"><p class="context-label">О СЛОВАРИКЕ</p><h2>Слова и переводы</h2><p>Сохраняй слова из курса или добавляй собственные пары перевода.</p><div class="dictionary-source-lines"><span><i class="source-dot theory-dot"></i>Теория</span><span><i class="source-dot chat-dot"></i>Разговор</span><span><i class="source-dot theory-dot"></i>Практика</span><span><i class="source-dot custom-dot"></i>Мои слова</span></div></article>',
      '<article class="dictionary-side-card dictionary-tip-card dictionary-custom-card"><h2>Добавить своё слово</h2><p>Запиши английское слово и его перевод, чтобы сохранить их в словарике.</p><form id="customWordForm" class="dictionary-custom-form"><label for="customWordEnglish">Английское слово<input id="customWordEnglish" name="word" type="text" maxlength="80" autocomplete="off" required placeholder="Например, journey"></label><label for="customWordTranslation">Перевод<input id="customWordTranslation" name="translation" type="text" maxlength="120" autocomplete="off" required placeholder="Например, путешествие"></label><button type="submit" class="primary-button">Добавить в словарик <span>→</span></button></form></article>',
    '</aside></div>'
  ].join('');
}

function pluralWord(number, forms) {
  const lastTwo = number % 100;
  if (lastTwo >= 11 && lastTwo <= 14) return forms[2];
  const last = number % 10;
  if (last === 1) return forms[0];
  if (last >= 2 && last <= 4) return forms[1];
  return forms[2];
}

function getFilteredDictionary() {
  const query = normalizeAnswer(dictionaryQuery);
  return dictionary.filter(function (item) {
    const matchesFilter = dictionaryFilter === 'all' || item.source === dictionaryFilter;
    const matchesSearch = !query || normalizeAnswer(item.word).startsWith(query) || normalizeAnswer(item.translation).startsWith(query);
    return matchesFilter && matchesSearch;
  }).sort(function (a, b) { return new Date(b.addedAt || 0).getTime() - new Date(a.addedAt || 0).getTime(); });
}

function findCourseWordSuggestions(query) {
  const search = normalizeAnswer(query);
  if (!search) return [];
  const found = [];
  topics.forEach(function (topic) {
    (topic.vocabulary || []).forEach(function (word) {
      const english = normalizeAnswer(word.word);
      const russian = normalizeAnswer(word.translation_ru);
      if ((english.startsWith(search) || russian.startsWith(search)) && !dictionary.some(function (saved) { return saved.wordId === word.word_id; })) {
        found.push({ word: word, topicId: topic.topic_id });
      }
    });
  });
  return found.slice(0, 5);
}

function renderDictionaryWord(word, translation, pronunciation) {
  return '<div class="dictionary-word"><div class="dictionary-word-main"><strong>' + escapeHtml(word) + '</strong><span class="dictionary-translation">— ' + escapeHtml(translation || 'Перевод не добавлен') + '</span></div>' + (pronunciation ? '<span class="dictionary-pronunciation">' + escapeHtml(pronunciation) + '</span>' : '') + '</div>';
}

function renderDictionaryDeleteControl(item) {
  if (dictionaryDeletePendingWordId !== item.wordId) {
    return '<button type="button" class="icon-button" data-action="request-remove-word" data-word-id="' + escapeHtml(item.wordId) + '" aria-label="Удалить слово ' + escapeHtml(item.word) + '">×</button>';
  }
  return '';
}

function renderDictionaryDeleteConfirmation(item) {
  if (dictionaryDeletePendingWordId !== item.wordId) return '';
  return '<div class="dictionary-delete-confirmation" role="group" aria-label="Подтверждение удаления слова"><span>Удалить «' + escapeHtml(item.word) + '»?</span><button type="button" class="dictionary-delete-confirm" data-action="remove-word" data-word-id="' + escapeHtml(item.wordId) + '">Удалить</button><button type="button" class="dictionary-delete-cancel" data-action="cancel-remove-word">Отмена</button></div>';
}

function renderDictionaryList() {
  const list = document.querySelector('#dictionaryList');
  const count = document.querySelector('#dictionaryResultCount');
  if (!list || !count) return;
  const filtered = getFilteredDictionary();
  count.textContent = String(filtered.length);
  if (!filtered.length) {
    const suggestions = dictionaryFilter === 'all' ? findCourseWordSuggestions(dictionaryQuery) : [];
    if (suggestions.length) {
      list.innerHTML = '<div class="dictionary-empty"><strong>Эти слова есть в курсе</strong><p>Добавь нужное в личный словарик.</p></div>' + suggestions.map(function (entry) {
        const word = entry.word;
        return '<article class="dictionary-row dictionary-suggestion"><div class="dictionary-row-head">' + renderDictionaryWord(word.word, word.translation_ru, word.ipa) + '<button type="button" class="add-word-button" data-action="add-word" data-topic-id="' + escapeHtml(entry.topicId) + '" data-word-id="' + escapeHtml(word.word_id) + '" aria-label="Добавить ' + escapeHtml(word.word) + '">+</button></div><p class="dictionary-example">' + escapeHtml(word.example_en || '') + '</p></article>';
      }).join('');
      return;
    }
    const isSearching = !!dictionaryQuery || dictionaryFilter !== 'all';
    list.innerHTML = '<div class="dictionary-empty"><span class="dictionary-empty-icon">' + (isSearching ? '⌕' : '▤') + '</span><strong>' + (isSearching ? 'Ничего не найдено' : 'Словарик пока пуст') + '</strong><p>' + (isSearching ? 'Попробуй изменить запрос или выбрать другой источник.' : 'Добавляй слова со страниц тем, практики и разговоров.') + '</p>' + (isSearching ? '' : '<a class="text-button" href="#topics">Перейти к темам <span>→</span></a>') + '</div>';
    return;
  }
  list.innerHTML = filtered.map(function (item) {
    return '<article class="dictionary-row"><div class="dictionary-row-head">' + renderDictionaryWord(item.word, item.translation, item.ipa) + renderDictionaryDeleteControl(item) + '</div>' + (item.exampleEn || item.exampleRu ? '<p class="dictionary-example">' + escapeHtml(item.exampleEn || item.exampleRu) + '</p>' : '') + '<div class="dictionary-row-foot"><span class="dictionary-origin">' + escapeHtml(sourceNames[item.source] || 'Теория') + '</span><span>' + escapeHtml(formatDate(item.addedAt)) + '</span></div>' + renderDictionaryDeleteConfirmation(item) + '</article>';
  }).join('');
}

function getOrCreateSession(scenario) {
  const openingMessage = { role: 'bot', text: scenario.opening_line || 'Hello! Let us start our conversation.' };
  if (!sessions[scenario.scenario_id]) {
    sessions[scenario.scenario_id] = {
      messages: [openingMessage],
      finished: false,
      sends: 0
    };
    writeProfileStorage('chat-sessions', sessions);
  } else {
    const session = sessions[scenario.scenario_id];
    const example = Array.isArray(scenario.example_dialogue) ? scenario.example_dialogue : [];
    const messages = Array.isArray(session.messages) ? session.messages : [];
    const isUntouchedExample = !Number(session.sends || 0) && !session.finished && example.length === messages.length && example.every(function (message, index) {
      return messages[index] && messages[index].role === message.role && messages[index].text === message.text;
    });
    if (isUntouchedExample) {
      session.messages = [openingMessage];
      writeProfileStorage('chat-sessions', sessions);
    }
  }
  return sessions[scenario.scenario_id];
}

function renderScenarioPicker() {
  const historyRows = Object.keys(sessions).map(function (id) {
    const session = sessions[id];
    const scenario = getScenario(id);
    if (!scenario || !session || (!Number(session.sends || 0) && !session.finished)) return '';
    const sends = Number(session.sends || 0);
    const ending = session.finished ? 'завершён' : 'не завершён';
    return '<article class="chat-history-row"><div><span class="topic-level-label">Сценарий · ' + escapeHtml(scenario.level) + '</span><h3>' + escapeHtml(scenario.title) + '</h3><p>Реплик: ' + sends + ' · ' + ending + '</p></div><a class="secondary-button" href="#chat/' + encodeURIComponent(id) + '">Открыть</a></article>';
  }).filter(Boolean).join('');
  return [
    '<section class="page-intro"><p class="page-kicker"><span class="kicker-mark">✳</span> РАЗГОВОРНАЯ ПРАКТИКА</p><h1 class="page-title">Выбери сценарий</h1><p class="page-subtitle">Тренируй английский в ситуациях, связанных с темами курса.</p></section>',
    '<div class="topic-grid">', scenarios.map(function (scenario, index) {
      const topic = getTopic(scenario.topic_id);
      const content = '<div class="topic-card-top"><span class="topic-art tone-' + (index % 3) + '">' + topicIcons[index % topicIcons.length] + '</span><span class="topic-order">' + escapeHtml(scenario.level) + '</span></div><span class="topic-level-label">' + escapeHtml(topic ? topic.title : 'Практика') + '</span><h3>' + escapeHtml(scenario.title) + '</h3><p>' + escapeHtml(scenario.goal || '') + '</p><div class="topic-card-bottom"><span>Сценарий · ' + escapeHtml(scenario.level) + '</span><span class="topic-open-arrow">↗</span></div>';
      if (isLevelLocked(scenario.level)) {
        return '<article class="topic-card is-locked"><div class="catalog-card-content">' + content + '</div><div class="topic-lock-cover">' + lockIconMarkup() + '<strong>Пока недоступно</strong><small>После завершения уровня ' + escapeHtml(requiredLevel(scenario.level)) + '</small></div></article>';
      }
      return '<a class="topic-card" href="#chat/' + escapeHtml(scenario.scenario_id) + '">' + content + '</a>';
    }).join(''), '</div>',
    '<section class="chat-history-section"><h2>История разговоров по сценарию</h2>', historyRows || '<p class="study-empty">Здесь появятся начатые разговоры по сценарию.</p>', '</section>'
  ].join('');
}

function renderLockedScenario(scenario) {
  return [
    '<a class="back-link" href="#chat"><span>←</span> К сценариям</a>',
    '<section class="locked-scenario-card">', lockIconMarkup(),
    '<h1 class="page-title">Этот разговор пока недоступен</h1>',
    '<p class="page-subtitle">Сценарии уровня ', escapeHtml(scenario.level), ' откроются после завершения уровня ', escapeHtml(requiredLevel(scenario.level)), '.</p>',
    '<a class="primary-button" href="#chat">Выбрать другой сценарий</a></section>'
  ].join('');
}

function renderChat(scenario) {
  const topic = getTopic(scenario.topic_id);
  const session = getOrCreateSession(scenario);
  if (session.finished) return renderChatSummary(scenario, topic, session);
  const messages = Array.isArray(session.messages) ? session.messages : [];
  const targetWords = Array.isArray(scenario.target_vocabulary) ? scenario.target_vocabulary : [];
  const visibleBotText = messages.filter(function (message) { return message.role !== 'user'; }).map(function (message) { return message.text || ''; }).join(' ');
  const availableTargetWords = targetWords.filter(function (word) { return wordAppears(visibleBotText, word); });
  const sentCount = Number(session.sends || 0);
  const progressValue = Math.min(100, Math.round(sentCount / 16 * 100));
  const persona = scenario.bot_role && scenario.bot_role.match(/\b[A-Z][a-z]+\b/);
  const personaName = persona ? persona[0] : 'собеседник';
  return [
    '<a class="back-link" href="#chat"><span>←</span> К сценариям</a>',
    '<section class="chat-page-heading"><h1 class="page-title">', escapeHtml(scenario.title), '</h1><p class="page-subtitle">', escapeHtml(scenario.level), ' · ', escapeHtml(personaName), ' · ', escapeHtml(scenario.target_grammar || ''), '</p></section>',
    '<div class="chat-layout"><section class="chat-main" aria-label="Окно диалога">',
      '<div class="chat-progress"><div class="chat-progress-info"><span>Твои сообщения ', sentCount, ' / 16</span></div><div class="chat-progress-track"><span style="width:', progressValue, '%"></span></div></div>',
      '<div class="chat-messages" id="chatMessages">', messages.map(function (message) { return renderMessage(message, scenario, topic); }).join(''), '</div>',
      '<form class="chat-composer" id="chatForm"><textarea id="chatInput" maxlength="1000" placeholder="Напиши ответ..." aria-label="Сообщение в чате"></textarea><div class="chat-composer-foot"><span id="chatCharacterCount">0 / 1000 символов · Enter — отправить · Shift+Enter — новая строка</span></div><button class="primary-button chat-submit" type="submit">Отправить <span>→</span></button></form>',
      '<div class="chat-footer-actions"><button type="button" class="secondary-button" data-action="save-exit">Сохранить и выйти</button><button type="button" class="text-button" data-action="finish-chat">Завершить раньше</button></div>',
    '</section>',
      '<aside class="chat-aside"><article class="chat-context"><p class="chat-help-copy">Нажми выделенное слово, чтобы узнать перевод и сохранить его без дублей.</p><p class="chat-help-subcopy">Объяснения для A1–A2 на русском, для B1–B2 — на английском.</p></article>',
      '<article class="chat-context chat-vocab-context"><p class="context-label">СЛОВА ИЗ ДИАЛОГА</p><div class="target-vocabulary">', availableTargetWords.map(function (word) {
        const vocabItem = topic && (topic.vocabulary || []).find(function (item) { return item.word.toLowerCase() === String(word).toLowerCase(); });
        const isAdded = vocabItem && dictionary.some(function (item) { return item.wordId === vocabItem.word_id; });
        return '<button type="button" class="target-vocab-chip" data-action="add-chat-word" data-word="' + escapeHtml(word) + '" data-topic-id="' + escapeHtml(topic ? topic.topic_id : '') + '" ' + (isAdded ? 'disabled' : '') + ' title="' + (isAdded ? 'Уже в словарике' : 'Добавить в словарик') + '">' + (isAdded ? '✓ ' : '+ ') + escapeHtml(word) + '</button>';
      }).join('') || '<span class="chat-vocab-empty">Слова появятся по ходу диалога.</span>', '</div>',
      '<a href="#dictionary" class="text-button chat-dictionary-link">Открыть словарик <span>↗</span></a></article></aside></div>'
  ].join('');
}

function renderMessage(message, scenario, topic) {
  const isUser = message.role === 'user';
  const correction = message.correction ? [
    '<div class="correction-card"><span class="correction-title">Небольшая подсказка</span><span class="correction-line"><span class="wrong">', escapeHtml(message.correction.original || ''), '</span><span>→</span><span class="right">', escapeHtml(message.correction.corrected || ''), '</span></span><span>', escapeHtml(message.correction.rule_shown || ''), '</span></div>'
  ].join('') : '';
  const messageText = isUser ? escapeHtml(message.text) : highlightTargetWords(message.text, scenario, topic);
  return '<div class="message-row ' + (isUser ? 'is-user' : '') + '">' + (isUser ? '' : '<span class="message-mini-avatar">✳</span>') + '<div class="message-stack">' + (isUser ? '' : '<span class="message-sender">Собеседник</span>') + correction + '<div class="message-bubble">' + messageText + '</div><span class="message-time">' + (isUser ? 'Ты' : 'Собеседник') + '</span></div></div>';
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
}

function wordAppears(text, word) {
  const expression = new RegExp('(^|[^A-Za-z])' + escapeRegExp(String(word)) + '(?=$|[^A-Za-z])', 'i');
  return expression.test(String(text || ''));
}

function highlightTargetWords(text, scenario, topic) {
  const safeText = escapeHtml(text);
  const terms = (scenario.target_vocabulary || []).map(function (word) { return String(word); }).sort(function (a, b) { return b.length - a.length; });
  if (!terms.length) return safeText;
  const expression = new RegExp('(^|[^A-Za-z])(' + terms.map(escapeRegExp).join('|') + ')(?=$|[^A-Za-z])', 'gi');
  return safeText.replace(expression, function (fullMatch, prefix, matched) {
    const vocabularyItem = topic && (topic.vocabulary || []).find(function (item) { return item.word.toLowerCase() === matched.toLowerCase(); });
    const wordId = vocabularyItem ? vocabularyItem.word_id : '';
    const isAdded = wordId && dictionary.some(function (item) { return item.wordId === wordId; });
    return prefix + '<button type="button" class="target-word ' + (isAdded ? 'is-added' : '') + '" data-action="add-word" data-word-id="' + escapeHtml(wordId) + '" data-word="' + escapeHtml(matched) + '" data-topic-id="' + escapeHtml(topic ? topic.topic_id : '') + '" title="' + (isAdded ? 'Уже в словарике' : 'Сохранить «' + escapeHtml(matched) + '» в словарик') + '">' + matched + '</button>';
  });
}

function renderChatSummary(scenario, topic, session) {
  const corrections = (session.messages || []).filter(function (message) { return !!message.correction; }).map(function (message) { return message.correction; });
  const savedWords = dictionary.filter(function (word) { return (session.wordIds || []).includes(word.wordId); });
  const persona = scenario.bot_role && scenario.bot_role.match(/\b[A-Z][a-z]+\b/);
  const personaName = persona ? persona[0] : 'собеседник';
  return [
    '<a class="back-link" href="#chat"><span>←</span> К истории сценариев</a>',
    '<section class="page-intro"><p class="page-kicker"><span class="kicker-mark">●</span> ИТОГ ДИАЛОГА</p><h1 class="page-title">Разговор завершён</h1><p class="page-subtitle">', escapeHtml(scenario.level), ' · ', escapeHtml(personaName), ' · ', escapeHtml(scenario.target_grammar || ''), '</p></section>',
    '<section class="chat-summary-card"><span class="summary-status">Диалог сохранён</span><h2>Спасибо за практику!</h2><p>', escapeHtml(scenario.goal || ''), '</p>',
      '<div class="summary-stats"><article><span>Твои сообщения</span><strong>', Number(session.sends || 0), '</strong></article><article><span>Исправления</span><strong>', corrections.length, '</strong><small>Подсказки показаны выше в диалоге</small></article></div>',
      '<div class="summary-actions"><a class="primary-button" href="#topic/', escapeHtml(topic ? topic.topic_id : ''), '">Вернуться к теме</a><button type="button" class="secondary-button" data-action="resume-chat">Открыть переписку</button><button type="button" class="text-button" data-action="reset-chat">Начать заново</button></div>',
    '</section>',
    corrections.length ? '<section class="summary-section"><h2>Что разобрали</h2><div class="correction-review-list">' + corrections.map(function (correction) {
      return '<article class="correction-review"><div class="correction-line"><span class="wrong">' + escapeHtml(correction.original || '') + '</span><span>→</span><span class="right">' + escapeHtml(correction.corrected || '') + '</span></div><p>' + escapeHtml(correction.rule_shown || '') + '</p></article>';
    }).join('') + '</div></section>' : '',
    '<section class="summary-section"><h2>Новые слова из разговора</h2>',
      savedWords.length ? '<div class="summary-word-list">' + savedWords.map(function (word) { return '<div class="summary-word"><strong>✓ ' + escapeHtml(word.word) + '</strong><span>' + escapeHtml(word.translation || '') + '</span></div>'; }).join('') + '</div>' : '<div class="summary-empty">В этом разговоре пока нет сохранённых слов. В переписке можно нажать на выделенное слово, чтобы добавить его в словарик.</div>',
    '</section>'
  ].join('');
}

function renderMissing(message) {
  return '<div class="error-state"><div><strong>' + escapeHtml(message) + '</strong><p><a class="text-button" href="#topics">Вернуться к списку тем →</a></p></div></div>';
}

function addToDictionary(word, source) {
  if (!word) return;
  if (dictionary.some(function (item) { return item.wordId === word.word_id; })) {
    showToast('Это слово уже в словарике.');
    return;
  }
  dictionary.push({
    wordId: word.word_id, word: word.word, ipa: word.ipa || '', translation: word.translation_ru || '',
    exampleEn: word.example_en || '', exampleRu: word.example_ru || '', source: source || 'theory',
    addedAt: new Date().toISOString(), box: 1, nextReviewAt: new Date(Date.now() + 86400000).toISOString(),
    correctCount: 0, wrongCount: 0, learned: false
  });
  writeProfileStorage('dictionary', dictionary);
  if (source === 'chat') {
    const scenario = getScenario(getRoute().id);
    if (scenario) {
      const session = getOrCreateSession(scenario);
      session.wordIds = Array.isArray(session.wordIds) ? session.wordIds : [];
      if (!session.wordIds.includes(word.word_id)) session.wordIds.push(word.word_id);
      writeProfileStorage('chat-sessions', sessions);
    }
  }
  showToast('«' + word.word + '» добавлено в словарик.');
  render();
}

function sendChatMessage() {
  const input = document.querySelector('#chatInput');
  if (!input) return;
  const text = input.value.trim();
  if (!text) {
    showToast('Напиши сообщение, чтобы отправить его.');
    input.focus();
    return;
  }
  const scenario = getScenario(getRoute().id);
  if (!scenario) return;
  const session = getOrCreateSession(scenario);
  if (session.finished) return;
  session.messages.push({ role: 'user', text: text });
  session.sends = (session.sends || 0) + 1;
  session.messages.push({ role: 'bot', text: 'That is interesting! Tell me a little more about it.' });
  writeProfileStorage('chat-sessions', sessions);
  render();
  const refreshedInput = document.querySelector('#chatInput');
  if (refreshedInput) refreshedInput.focus();
  scrollChatToBottom();
}

function scrollChatToBottom() {
  const messages = document.querySelector('#chatMessages');
  if (messages) messages.scrollTop = messages.scrollHeight;
}

function closeAccountMenu() {
  const menu = document.querySelector('#accountMenu');
  if (menu) menu.hidden = true;
  document.querySelectorAll('[data-flow-action="toggle-account"]').forEach(function (button) {
    button.setAttribute('aria-expanded', 'false');
  });
}

document.addEventListener('click', function (event) {
  const accountMenu = document.querySelector('#accountMenu');
  const accountTrigger = event.target.closest('[data-flow-action="toggle-account"]');
  const accountMenuItem = event.target.closest('#accountMenu a, #accountMenu button');
  if (accountMenu && !accountMenu.hidden && !accountTrigger && (!accountMenu.contains(event.target) || accountMenuItem)) closeAccountMenu();
  const flowAction = event.target.closest('[data-flow-action]');
  if (flowAction && window.LinguaFlows && window.LinguaFlows.handleClick(flowAction)) return;
  if (window.LinguaStudy && window.LinguaStudy.handleClick(event)) return;
  const action = event.target.closest('[data-action]');
  if (action) {
    const name = action.dataset.action;
    if (name === 'select-level') {
      activeLevel = action.dataset.level;
      writeStorage('lingua-active-level', activeLevel);
      render();
    } else if (name === 'add-word' || name === 'add-chat-word') {
      const route = getRoute();
      const topic = getTopic(action.dataset.topicId || route.id);
      const word = topic && (topic.vocabulary || []).find(function (item) {
        return item.word_id === action.dataset.wordId || item.word.toLowerCase() === String(action.dataset.word || '').toLowerCase();
      });
      addToDictionary(word, name === 'add-chat-word' || route.page === 'chat' ? 'chat' : 'theory');
    } else if (name === 'request-remove-word') {
      dictionaryDeletePendingWordId = action.dataset.wordId;
      renderDictionaryList();
    } else if (name === 'cancel-remove-word') {
      dictionaryDeletePendingWordId = '';
      renderDictionaryList();
    } else if (name === 'remove-word') {
      const removed = dictionary.find(function (item) { return item.wordId === action.dataset.wordId; });
      dictionary = dictionary.filter(function (item) { return item.wordId !== action.dataset.wordId; });
      dictionaryDeletePendingWordId = '';
      writeProfileStorage('dictionary', dictionary);
      render();
      showToast(removed ? '«' + removed.word + '» удалено из словарика.' : 'Слово удалено.');
    } else if (name === 'source-filter') {
      dictionaryFilter = action.dataset.filter;
      dictionaryDeletePendingWordId = '';
      document.querySelectorAll('[data-action="source-filter"]').forEach(function (button) {
        button.classList.toggle('is-active', button.dataset.filter === dictionaryFilter);
      });
      renderDictionaryList();
    } else if (name === 'check-mini') {
      const card = action.closest('.mini-question');
      const input = card.querySelector('input[type="radio"]:checked') || card.querySelector('.mini-answer-input');
      const result = card.querySelector('.mini-check-result');
      if (!input || !input.value) {
        result.textContent = 'Сначала введи или выбери ответ.';
        return;
      }
      const correct = normalizeAnswer(input.value) === normalizeAnswer(card.dataset.answer);
      card.classList.toggle('is-right', correct);
      card.classList.toggle('is-wrong', !correct);
      result.textContent = correct ? 'Верно!' : 'Попробуй ещё раз.';
      if (!correct && input.type !== 'radio') input.focus();
    } else if (name === 'finish-chat') {
      const scenario = getScenario(getRoute().id);
      if (scenario) {
        const session = getOrCreateSession(scenario);
        session.finished = true;
        writeProfileStorage('chat-sessions', sessions);
        render();
      }
    } else if (name === 'save-exit') {
      const scenario = getScenario(getRoute().id);
      window.location.hash = scenario ? '#practice/' + encodeURIComponent(scenario.topic_id) : '#topics';
    } else if (name === 'resume-chat') {
      const scenario = getScenario(getRoute().id);
      if (scenario) {
        const session = getOrCreateSession(scenario);
        session.finished = false;
        writeProfileStorage('chat-sessions', sessions);
        render();
      }
    } else if (name === 'reset-chat') {
      const scenario = getScenario(getRoute().id);
      if (scenario) {
        delete sessions[scenario.scenario_id];
        writeProfileStorage('chat-sessions', sessions);
        render();
      }
    }
  }
  if (event.target.closest('.nav-link, .sidebar-profile')) {
    document.body.classList.remove('sidebar-open');
  }
});

document.addEventListener('submit', function (event) {
  if (window.LinguaFlows && window.LinguaFlows.handleSubmit(event)) return;
  if (window.LinguaStudy && window.LinguaStudy.handleSubmit(event)) return;
  if (event.target.id === 'customWordForm') {
    event.preventDefault();
    const formData = new FormData(event.target);
    const word = String(formData.get('word') || '').replace(/\s+/g, ' ').trim();
    const translation = String(formData.get('translation') || '').replace(/\s+/g, ' ').trim();
    if (!word || !translation) return;
    const normalizedWord = normalizeAnswer(word);
    if (dictionary.some(function (item) { return normalizeAnswer(item.word) === normalizedWord; })) {
      showToast('Это слово уже есть в словарике.');
      return;
    }
    dictionary.push({
      wordId: 'custom-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
      word: word,
      ipa: '',
      translation: translation,
      exampleEn: '',
      exampleRu: '',
      source: 'custom',
      addedAt: new Date().toISOString(),
      box: 1,
      nextReviewAt: new Date(Date.now() + 86400000).toISOString(),
      correctCount: 0,
      wrongCount: 0,
      learned: false
    });
    writeProfileStorage('dictionary', dictionary);
    dictionaryQuery = '';
    dictionaryFilter = 'all';
    dictionaryDeletePendingWordId = '';
    render();
    showToast('«' + word + '» добавлено в словарик.');
    return;
  }
  if (event.target.id === 'chatForm') {
    event.preventDefault();
    sendChatMessage();
  }
});

document.addEventListener('input', function (event) {
  if (window.LinguaFlows && window.LinguaFlows.handleInput(event)) return;
  if (window.LinguaStudy && window.LinguaStudy.handleInput(event)) return;
  if (event.target.id === 'dictionarySearch') {
    dictionaryQuery = event.target.value;
    dictionaryDeletePendingWordId = '';
    renderDictionaryList();
  } else if (event.target.id === 'chatInput') {
    const counter = document.querySelector('#chatCharacterCount');
    if (counter) counter.textContent = event.target.value.length + ' / 1000 символов · Enter — отправить · Shift+Enter — новая строка';
  }
});

document.addEventListener('keydown', function (event) {
  if (event.key === 'Escape') {
    const menu = document.querySelector('#accountMenu');
    if (menu && !menu.hidden) { closeAccountMenu(); return; }
  }
  if (window.LinguaStudy && window.LinguaStudy.handleKeydown(event)) return;
  if (event.target.id === 'chatInput' && event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    const form = document.querySelector('#chatForm');
    if (form && typeof form.requestSubmit === 'function') form.requestSubmit();
  }
});

document.addEventListener('change', function (event) {
  if (window.LinguaFlows) window.LinguaFlows.handleChange(event);
  if (window.LinguaStudy) window.LinguaStudy.handleChange(event);
});

document.querySelector('#mobileMenuToggle').addEventListener('click', function () {
  document.body.classList.toggle('sidebar-open');
});
document.querySelector('#mobileBackdrop').addEventListener('click', function () {
  document.body.classList.remove('sidebar-open');
});
window.addEventListener('hashchange', function () {
  document.body.classList.remove('sidebar-open');
  render();
});

async function loadCourseData() {
  try {
    const files = ['topics.json', 'scenarios.json', 'exercises.json', 'rules.json', 'irregular_verbs.csv', 'verb_prepositions.csv'];
    const responses = await Promise.all(files.map(function (file) { return fetch(file); }));
    if (responses.some(function (response) { return !response.ok; })) throw new Error('Не удалось загрузить файлы курса.');
    topics = await responses[0].json();
    scenarios = await responses[1].json();
    if (window.LinguaStudy) {
      window.LinguaStudy.initialize({
        topics: topics,
        exercises: await responses[2].json(),
        rules: await responses[3].json(),
        irregularVerbsCsv: await responses[4].text(),
        verbPrepositionsCsv: await responses[5].text()
      }, {
        getScenario: getScenario,
        getDictionary: function () { return dictionary; },
        saveDictionary: function (value) {
          dictionary = value;
          writeProfileStorage('dictionary', dictionary);
          render();
        },
        addVocabularyWord: function (wordId, source) {
          const word = topics.reduce(function (found, item) {
            return found || (item.vocabulary || []).find(function (entry) { return entry.word_id === wordId; });
          }, null);
          if (word) addToDictionary(word, source);
        },
        saveAccountName: function (name) {
          return window.LinguaFlows && window.LinguaFlows.saveAccountName(profileEmail(), name);
        },
        renderApp: render,
        showToast: showToast,
        currentLevel: function () { return window.LinguaFlows ? window.LinguaFlows.currentLevel(activeLevel) : activeLevel; },
        setActiveLevel: function (level) {
          activeLevel = level;
          writeStorage(activeLevelStorageKey(), level);
          writeStorage('lingua-active-level', level);
          render();
        }
      });
    }
    if (!levels.includes(activeLevel)) activeLevel = 'A2';
    render();
  } catch (error) {
    view.innerHTML = '<div class="error-state"><div><strong>Не удалось загрузить данные курса.</strong><p>Открой сайт через локальный сервер, чтобы браузер мог загрузить topics.json и scenarios.json.</p><p class="small-muted">' + escapeHtml(error.message) + '</p></div></div>';
  }
}

loadCourseData();
