(function () {
  'use strict';

  const levelOrder = ['A1', 'A2', 'B1', 'B2'];
  const reviewDays = [1, 2, 4, 7, 14];
  const pages = ['home', 'practice', 'exercise', 'topic-test', 'level-test', 'progress', 'rules', 'rule', 'cards', 'free-chat'];
  const freeTopics = ['Мой обычный день', 'Еда и кафе', 'Путешествия', 'Музыка и фильмы', 'Мой город', 'Планы на выходные'];
  let topics = [];
  let exercises = [];
  let rules = { grammar_rules: [], error_type_rules: [] };
  let irregularVerbs = [];
  let verbPrepositions = [];
  let app = null;
  let rulesQuery = '';
  let profileNameEditing = false;

  function email() { return window.LinguaFlows ? window.LinguaFlows.currentEmail() : ''; }
  function key(name) { return 'lingua-' + name + ':' + (email() || 'guest'); }
  function read(name, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key(name)));
      return value == null ? fallback : value;
    } catch (error) { return fallback; }
  }
  function write(name, value) {
    try { localStorage.setItem(key(name), JSON.stringify(value)); return true; }
    catch (error) { return false; }
  }
  function escape(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function normalize(value) {
    const contractions = {
      "i'm": 'i am', "you're": 'you are', "we're": 'we are', "they're": 'they are',
      "he's": 'he is', "she's": 'she is', "it's": 'it is', "that's": 'that is',
      "don't": 'do not', "doesn't": 'does not', "didn't": 'did not', "isn't": 'is not',
      "aren't": 'are not', "wasn't": 'was not', "weren't": 'were not', "can't": 'cannot',
      "couldn't": 'could not', "won't": 'will not', "wouldn't": 'would not', "hasn't": 'has not',
      "haven't": 'have not', "hadn't": 'had not', "i'll": 'i will', "you'll": 'you will',
      "we'll": 'we will', "they'll": 'they will', "he'll": 'he will', "she'll": 'she will',
      "i've": 'i have', "you've": 'you have', "we've": 'we have', "they've": 'they have'
    };
    let result = String(value == null ? '' : value).toLowerCase().replace(/[’‘]/g, "'");
    Object.keys(contractions).forEach(function (shortForm) {
      result = result.replace(new RegExp('(^|[^a-z])' + shortForm + '(?=$|[^a-z])', 'g'), '$1' + contractions[shortForm]);
    });
    return result.replace(/[.!?,;:]+$/g, '').replace(/\s+/g, ' ').trim();
  }
  function shuffle(list) {
    const result = list.slice();
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  function plural(n, forms) {
    const tens = n % 100;
    const last = n % 10;
    if (tens >= 11 && tens <= 14) return forms[2];
    if (last === 1) return forms[0];
    if (last >= 2 && last <= 4) return forms[1];
    return forms[2];
  }
  function formatDate(value, options) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'сегодня';
    return new Intl.DateTimeFormat('ru-RU', options || { day: 'numeric', month: 'long' }).format(date);
  }
  function addDays(value, days) {
    const date = new Date(value || Date.now());
    date.setDate(date.getDate() + days);
    return date.toISOString();
  }
  function currentLevel() {
    const level = app && app.currentLevel ? app.currentLevel() : 'A1';
    return levelOrder.includes(level) ? level : 'A1';
  }
  function topic(id) { return topics.find(function (item) { return item.topic_id === id; }); }
  function scenarioForTopic(id) { return app && app.getScenario ? app.getScenario(id) : null; }
  function vocabularyFor(id) { const item = topic(id); return item && Array.isArray(item.vocabulary) ? item.vocabulary : []; }
  function dictionary() { return app && app.getDictionary ? app.getDictionary() : []; }
  function allVocabulary() {
    const seen = {};
    const words = [];
    topics.forEach(function (item) {
      (item.vocabulary || []).forEach(function (word) {
        const key = String(word.word || '').toLowerCase();
        if (key && !seen[key]) { seen[key] = true; words.push(word); }
      });
    });
    return words.sort(function (a, b) { return String(b.word || '').length - String(a.word || '').length; });
  }
  function escapeRegExp(value) { return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function wordAppears(text, word) {
    return new RegExp('(^|[^A-Za-z])' + escapeRegExp(word) + '(?=$|[^A-Za-z])', 'i').test(String(text || ''));
  }
  function highlightFreeChatWords(text) {
    const words = allVocabulary();
    if (!words.length) return escape(text);
    const expression = new RegExp('(^|[^A-Za-z])(' + words.map(function (word) { return escapeRegExp(word.word); }).join('|') + ')(?=$|[^A-Za-z])', 'gi');
    return escape(text).replace(expression, function (full, prefix, matched) {
      const word = words.find(function (item) { return String(item.word).toLowerCase() === matched.toLowerCase(); });
      if (!word) return full;
      const saved = dictionary().some(function (item) { return item.wordId === word.word_id; });
      return prefix + '<button type="button" class="free-chat-target-word ' + (saved ? 'is-added' : '') + '" data-study-action="save-chat-vocabulary-word" data-word-id="' + escape(word.word_id) + '" ' + (saved ? 'disabled' : '') + ' title="' + (saved ? 'Уже в словарике' : 'Добавить «' + escape(matched) + '» в словарик') + '">' + matched + '</button>';
    });
  }
  function exerciseStates() { return read('exercise-states', {}); }
  function topicTests() { return read('topic-test-results', {}); }
  function testStates() { return read('topic-test-states', {}); }
  function findRule(id) {
    if (!id || !rules) return null;
    return (rules.grammar_rules || []).concat(rules.error_type_rules || []).find(function (item) {
      return item.rule_id === id || item.id === id;
    }) || null;
  }
  function renderRuleLink(id, label) {
    const found = findRule(id);
    return found ? '<a class="text-button" href="#rule/' + encodeURIComponent(id) + '">' + escape(label || found.title) + ' →</a>' : '';
  }
  function initialize(data, appApi) {
    topics = data.topics || [];
    exercises = data.exercises || [];
    rules = data.rules || { grammar_rules: [], error_type_rules: [] };
    irregularVerbs = parseCsv(data.irregularVerbsCsv || '');
    verbPrepositions = parseCsv(data.verbPrepositionsCsv || '');
    app = appApi;
  }
  function hasPage(page) { return pages.includes(page); }
  function topicResult(topicId) { return topicTests()[topicId] || null; }
  function topicStatus(topicId) {
    const result = topicResult(topicId);
    if (result && result.bestScore >= 70) return { label: 'Пройдена · ' + result.bestScore + '%', className: 'is-passed', score: result.bestScore };
    if (read('studied-topics', {})[topicId]) return { label: 'Теория изучена', className: 'is-in-progress', score: null };
    const state = exerciseStates()[topicId];
    if ((state && state.started) || (result && result.attempts)) return { label: 'В процессе', className: 'is-in-progress', score: result ? result.bestScore : null };
    return { label: 'Не начата', className: '', score: null };
  }
  function practiceDone(topicId) {
    const state = exerciseStates()[topicId];
    const exerciseDone = state && state.completed && Object.keys(state.answers || {}).length >= Math.ceil((state.ids || []).length * .8);
    const item = topic(topicId);
    const scenario = item && scenarioForTopic(item.scenario_id);
    let chatDone = false;
    if (scenario) {
      try {
        const sessions = JSON.parse(localStorage.getItem(key('chat-sessions')) || '{}');
        const session = sessions[scenario.scenario_id];
        chatDone = !!(session && session.finished && Number(session.sends || 0) > 0);
      } catch (error) { chatDone = false; }
    }
    return { exercise: !!exerciseDone, chat: chatDone, done: !!exerciseDone || chatDone };
  }
  function render(route) {
    if (route.page === 'home') return renderHome();
    if (route.page === 'practice') return route.id ? renderPracticeChoice(route.id) : renderPracticeHome();
    if (route.page === 'exercise') return renderExercise(route.id);
    if (route.page === 'topic-test') return renderTopicTest(route.id);
    if (route.page === 'level-test') return renderLevelTest();
    if (route.page === 'progress') return renderProgress();
    if (route.page === 'rules') return renderRules(route.id);
    if (route.page === 'rule') return renderRule(route.id);
    if (route.page === 'cards') return renderCards();
    if (route.page === 'free-chat') return renderFreeChat(route.id);
    return '';
  }
  function pageHeading(kicker, title, subtitle) {
    return '<section class="page-intro study-page-intro"><p class="page-kicker"><span class="kicker-mark">●</span> ' + escape(kicker) + '</p><h1 class="page-title">' + escape(title) + '</h1>' + (subtitle ? '<p class="page-subtitle">' + escape(subtitle) + '</p>' : '') + '</section>';
  }
  function renderHome() {
    const level = currentLevel();
    const levelTopics = topics.filter(function (item) { return item.level === level; }).sort(function (a, b) { return a.order - b.order; });
    const completed = levelTopics.filter(function (item) { const result = topicResult(item.topic_id); return result && result.bestScore >= 70; });
    const next = levelTopics.find(function (item) { const result = topicResult(item.topic_id); return !result || result.bestScore < 70; }) || levelTopics[0];
    const due = dueWords().length;
    const free = read('free-chats', []);
    const levelTestCard = renderHomeLevelTestCard(level, completed.length, levelTopics.length);
    const rows = levelTopics.map(function (item) {
      const status = topicStatus(item.topic_id);
      const result = topicResult(item.topic_id);
      return '<a class="home-topic-row" href="#topic/' + escape(item.topic_id) + '"><span class="home-topic-order">' + item.order + '</span><span class="home-topic-copy"><strong>' + escape(item.title) + '</strong><small>' + escape(item.title_en || '') + '</small></span><span class="home-topic-status ' + status.className + '">' + escape(status.label) + '</span><span class="home-topic-score">' + (result ? result.bestScore + '%' : '—') + '</span></a>';
    }).join('');
    const name = email() && window.LinguaFlows ? window.LinguaFlows.accountName(email()) : 'ученик';
    return [
      '<div class="home-layout"><main class="home-primary">',
      '<section class="home-welcome"><p class="page-kicker">ЛИЧНЫЙ КАБИНЕТ</p>',
      profileNameEditing
        ? '<form class="profile-name-editor" id="profileNameForm"><label for="profileDisplayName">Имя в личном кабинете</label><input id="profileDisplayName" name="displayName" type="text" maxlength="32" value="' + escape(name) + '" required autocomplete="nickname"><div class="profile-name-actions"><button class="primary-button" type="submit">Сохранить</button><button class="secondary-button" type="button" data-study-action="cancel-profile-name">Отмена</button></div><p class="profile-name-message" aria-live="polite"></p></form>'
        : '<div class="home-welcome-title"><h1>Привет, ' + escape(name) + '!</h1><button class="text-button profile-name-edit" type="button" data-study-action="edit-profile-name">Изменить имя</button></div>',
      '<p>Вот где ты остановился. Выбери следующий шаг.</p></section>',
      '<div class="home-metrics"><article><span>Твой уровень</span><strong>' + escape(level) + '</strong><small>' + escape(levelDescription(level)) + '</small></article><article><span>Темы уровня</span><strong>' + completed.length + ' <i>/ ' + levelTopics.length + '</i></strong><small>Пройдено</small></article><article><span>Слова в словарике</span><strong>' + dictionary().length + '</strong><small>Собрано из обучения</small></article></div>',
      next ? '<section class="home-continue"><div><span class="home-label">СЛЕДУЮЩАЯ ТЕМА · ' + escape(next.level) + '</span><h2>' + escape(next.title) + '</h2><p>' + escape(next.intro) + '</p></div><a class="primary-button" href="#topic/' + escape(next.topic_id) + '">Открыть тему <span>→</span></a></section>' : '',
      '<section class="home-topic-panel"><div class="study-section-heading"><div><span class="home-label">ТВОЙ ПУТЬ</span><h2>Темы уровня ' + escape(level) + '</h2></div><a class="text-button" href="#topics">Все темы →</a></div><div class="home-topic-list">' + (rows || '<p class="study-empty">Темы этого уровня появятся здесь.</p>') + '</div></section>',
      '</main><aside class="home-aside">',
      '<article class="home-side-card home-review-card"><span class="home-label">К ПОВТОРЕНИЮ СЕГОДНЯ</span><strong>' + due + ' ' + plural(due, ['слово', 'слова', 'слов']) + '</strong><p>Повтори слова в карточках с интервалами.</p><a class="primary-button" href="#cards">Открыть карточки</a></article>',
      '<article class="home-side-card"><span class="home-label">РАЗГОВОРНАЯ ПРАКТИКА</span><h2>Выбери тему сам</h2><p>Начни короткий свободный разговор.</p><a class="secondary-button" href="#free-chat">Начать разговор</a><small class="home-side-count">' + free.length + ' ' + plural(free.length, ['разговор', 'разговора', 'разговоров']) + ' в истории</small></article>',
      levelTestCard,
      '</aside></div>'
    ].join('');
  }
  function levelDescription(level) {
    return { A1: 'Начальный', A2: 'Элементарный', B1: 'Средний', B2: 'Выше среднего' }[level] || 'Начальный';
  }
  function renderHomeLevelTestCard(level, completed, total) {
    if (!total) return '';
    const record = levelTestRecord(level);
    const outcome = read('last-level-outcome', null);
    const courseComplete = level === 'B2' && !!(outcome && outcome.completedCourse);
    const passed = !!(record && Number(record.lastScore) >= 70);
    const ready = levelReady(level);
    const available = ready && !passed && levelTestAllowed(level);
    const retryAt = record && record.nextRetakeAt;
    const percent = Math.round(completed / total * 100);
    let badge = 'Пока недоступна';
    let badgeClass = 'is-locked';
    let note = 'Сдай все 3 теста тем минимум на 70%, чтобы открыть контрольную уровня.';
    let action = '<button class="secondary-button" type="button" disabled>Контрольная закрыта</button>';

    if (courseComplete || passed) {
      badge = courseComplete ? 'Курс завершён' : 'Пройдена';
      badgeClass = 'is-complete';
      note = courseComplete ? 'Контрольная B2 пройдена на ' + Number(record.lastScore) + '%.' : 'Контрольная пройдена на ' + Number(record.lastScore) + '%.';
      action = '';
    } else if (available) {
      badge = 'Доступна';
      badgeClass = 'is-ready';
      note = 'Все три темы пройдены. Набери 70%, чтобы перейти на следующий уровень.';
      action = '<a class="primary-button" href="#level-test">Начать контрольную</a>';
    } else if (ready && retryAt && new Date(retryAt).getTime() > Date.now()) {
      badge = 'Пересдача позже';
      badgeClass = 'is-locked';
      note = 'Повторная попытка будет доступна ' + formatDate(retryAt, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + '.';
      action = '<button class="secondary-button" type="button" disabled>Пока недоступна</button>';
    }

    return '<article class="home-side-card level-test-home-card"><div class="level-test-home-heading"><h2>Контрольная ' + escape(level) + '</h2><span class="level-test-home-badge ' + badgeClass + '">' + badge + '</span></div><p>Пройдена ' + completed + ' ' + plural(completed, ['тема', 'темы', 'тем']) + ' из ' + total + '</p><div class="home-level-test-track" role="progressbar" aria-label="Пройдено тем уровня" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + completed + '"><span style="width:' + percent + '%"></span></div><p>' + note + '</p>' + action + '</article>';
  }
  function renderPracticeHome() {
    const currentIndex = levelOrder.indexOf(currentLevel());
    return [pageHeading('ПРАКТИКА', 'Практика по темам', 'Выполни задания или закончи разговор, чтобы открыть тест по теме.'),
      '<div class="study-topic-grid">', topics.slice().sort(function (a, b) { return levelOrder.indexOf(a.level) - levelOrder.indexOf(b.level) || a.order - b.order; }).map(function (item) {
        const status = topicStatus(item.topic_id);
        const locked = levelOrder.indexOf(item.level) > currentIndex;
        return locked
          ? '<article class="study-topic-card is-study-locked"><span class="topic-level-label">' + escape(item.level) + ' · ТЕМА ' + item.order + '</span><h2>' + escape(item.title) + '</h2><p>Откроется после контрольной предыдущего уровня.</p><div class="study-topic-card-foot"><span>Пока закрыта</span></div></article>'
          : '<a class="study-topic-card" href="#practice/' + escape(item.topic_id) + '"><span class="topic-level-label">' + escape(item.level) + ' · ТЕМА ' + item.order + '</span><h2>' + escape(item.title) + '</h2><p>' + escape(item.intro) + '</p><div class="study-topic-card-foot"><span class="catalog-card-status ' + status.className + '">' + escape(status.label) + '</span><span>Выбрать →</span></div></a>';
      }).join(''), '</div>'
    ].join('');
  }
  function renderPracticeChoice(topicId) {
    const item = topic(topicId);
    if (!item) return pageHeading('ПРАКТИКА', 'Тема не найдена', 'Вернись к списку и выбери другую тему.');
    const status = practiceDone(topicId);
    const scenario = scenarioForTopic(item.scenario_id);
    const state = exerciseStates()[topicId];
    return [
      '<a class="back-link" href="#topic/' + escape(topicId) + '"><span>←</span> К теме</a>',
      pageHeading(item.level + ' / ' + item.title.toUpperCase(), 'Как будем практиковаться?', 'Можно вернуться к теории в любой момент.'),
      '<div class="practice-choice-grid">',
      '<article class="practice-choice-card"><button type="button" class="practice-choice-select" data-study-action="choose-practice" data-kind="exercise" data-topic="' + escape(topicId) + '">' + (state && state.started && !state.completed ? 'Продолжить' : 'Выбрать') + '</button><h2>Практика</h2><strong>12 заданий</strong><p>Пропуски, выбор ответа, перевод и сборка фразы.</p><span class="practice-choice-status">' + (status.exercise ? 'Практика пройдена' : 'Без ограничения по времени') + '</span></article>',
      '<article class="practice-choice-card"><button type="button" class="practice-choice-select" data-study-action="choose-practice" data-kind="chat" data-topic="' + escape(topicId) + '">Выбрать</button><h2>Разговор по сценарию</h2><strong>' + escape(item.level) + ' · ' + escape(item.title) + '</strong><p>' + escape(scenario ? scenario.goal : 'Потренируйся говорить на тему урока.') + '</p><span class="practice-choice-status">' + (status.chat ? 'Разговор завершён' : 'Сценарий по теме') + '</span></article>',
      '</div>',
      '<section class="practice-gate-card"><h2>Когда откроется тест темы</h2><div class="practice-gate-columns"><p><strong>Практика</strong><br>Выполни не менее 80% набора. Прогресс сохраняется.</p><p><strong>Разговор</strong><br>Заверши сценарий после нескольких своих реплик.</p></div>',
      status.done ? '<a class="primary-button" href="#topic-test/' + escape(topicId) + '">Перейти к тесту темы</a>' : '<span class="practice-unlocked-note">Тест откроется после любого одного вида практики.</span>',
      '</section>'
    ].join('');
  }

  function exerciseState(topicId) {
    const all = exerciseStates();
    if (!all[topicId]) { all[topicId] = { started: false, ids: [], index: 0, answers: {}, drafts: {}, checked: null, completed: false, attempts: 0 }; write('exercise-states', all); }
    return all[topicId];
  }
  function saveExerciseState(topicId, state) { const all = exerciseStates(); all[topicId] = state; write('exercise-states', all); }
  function makeExerciseSet(topicId) {
    const pool = exercises.filter(function (item) { return item.topic_id === topicId && item.pool === 'exercise'; });
    const savedWords = dictionary().map(function (word) { return String(word.word || '').toLowerCase(); });
    const selected = shuffle(pool.filter(function (item) {
      return (item.words || []).some(function (word) { return savedWords.includes(String(word).toLowerCase()); });
    })).slice(0, 3);
    ['gap', 'choice', 'translate', 'order'].forEach(function (type) {
      const found = shuffle(pool.filter(function (item) { return item.type === type && !selected.some(function (picked) { return picked.exercise_id === item.exercise_id; }); }))[0];
      if (found) selected.push(found);
    });
    const remaining = shuffle(pool.filter(function (item) { return !selected.some(function (picked) { return picked.exercise_id === item.exercise_id; }); }));
    return shuffle(selected.concat(remaining.slice(0, Math.max(0, 12 - selected.length))).slice(0, 12)).map(function (item) {
      return { id: item.exercise_id, options: item.options && item.options.length ? shuffle(item.options) : [] };
    });
  }
  function startExercise(topicId, reset) {
    const state = exerciseState(topicId);
    if (reset || !state.ids || !state.ids.length) {
      state.ids = makeExerciseSet(topicId); state.index = 0; state.answers = {}; state.drafts = {}; state.checked = null;
      state.completed = false; state.started = true; state.attempts = Number(state.attempts || 0) + 1;
    }
    saveExerciseState(topicId, state);
    return state;
  }
  function exerciseItem(topicId, state) {
    const selected = state.ids[state.index];
    return selected && exercises.find(function (item) { return item.exercise_id === selected.id; });
  }
  function exerciseOptions(state) { return state.ids[state.index] && state.ids[state.index].options || []; }
  function exerciseAnswerMarkup(item, state) {
    const draft = state.drafts[state.index];
    if (item.type === 'choice') {
      return '<div class="exercise-options">' + exerciseOptions(state).map(function (option, index) {
        return '<label class="exercise-option"><input type="radio" name="exercise-answer" value="' + escape(option) + '" ' + (draft === option ? 'checked' : '') + '><span>' + String.fromCharCode(65 + index) + '</span>' + escape(option) + '</label>';
      }).join('') + '</div>';
    }
    if (item.type === 'order') {
      const options = exerciseOptions(state);
      const selected = Array.isArray(draft) ? draft : [];
      return '<div class="order-answer-line" aria-label="Собранная фраза">' + (selected.length ? selected.map(function (optionIndex, position) {
        return '<button type="button" class="order-word is-picked" data-study-action="remove-order-word" data-position="' + position + '">' + escape(options[optionIndex]) + '</button>';
      }).join('') : '<span class="order-placeholder">Нажми на слова по порядку</span>') + '</div><div class="order-options">' + options.map(function (word, index) {
        const used = selected.includes(index);
        return '<button type="button" class="order-word ' + (used ? 'is-used' : '') + '" data-study-action="add-order-word" data-index="' + index + '" ' + (used ? 'disabled' : '') + '>' + escape(word) + '</button>';
      }).join('') + '</div>';
    }
    if (item.type === 'translate') return '<textarea class="exercise-answer-input" name="exercise-answer" rows="3" autocomplete="off" placeholder="Напиши перевод...">' + escape(draft || '') + '</textarea>';
    return '<input class="exercise-answer-input" name="exercise-answer" type="text" value="' + escape(draft || '') + '" autocomplete="off" placeholder="Введи ответ...">';
  }
  function renderExercise(topicId) {
    const item = topic(topicId);
    if (!item) return pageHeading('ПРАКТИКА', 'Тема не найдена', 'Вернись к списку практики.');
    let state = exerciseState(topicId);
    if (!state.ids || !state.ids.length) state = startExercise(topicId, false);
    if (state.completed) return renderExerciseResult(topicId, state);
    const question = exerciseItem(topicId, state);
    if (!question) return renderExerciseResult(topicId, state);
    const count = state.ids.length;
    const index = state.index;
    const answered = Object.keys(state.answers || {}).length;
    const needsCorrectWrittenAnswer = question.type === 'gap' || question.type === 'translate';
    const canAddRelatedWords = !needsCorrectWrittenAnswer || !!(state.checked && state.checked.correct);
    const related = canAddRelatedWords ? (question.words || []).map(function (word) {
      const vocab = vocabularyFor(topicId).find(function (entry) { return entry.word.toLowerCase() === String(word).toLowerCase(); });
      if (!vocab) return '';
      const saved = dictionary().some(function (entry) { return entry.wordId === vocab.word_id; });
      return '<button type="button" class="exercise-vocab-chip ' + (saved ? 'is-added' : '') + '" data-study-action="save-exercise-word" data-word-id="' + escape(vocab.word_id) + '" ' + (saved ? 'disabled' : '') + ' title="' + (saved ? 'Уже в словарике' : 'Добавить в словарик') + '">' + (saved ? '✓ ' : '+ ') + escape(vocab.word) + '</button>';
    }).join('') : '';
    const rule = findRule(question.rule_id);
    const feedback = state.checked ? '<div class="exercise-feedback ' + (state.checked.correct ? 'is-correct' : 'is-incorrect') + '"><strong>' + (state.checked.correct ? 'Верно!' : 'Пока неверно') + '</strong><p>' + (state.checked.correct ? 'Ответ сохранён.' : 'Правильный ответ: <b>' + escape(question.answer) + '</b>') + '</p>' + (rule ? renderRuleLink(question.rule_id, 'Посмотреть правило') : '') + '</div>' : '';
    return [
      '<a class="back-link" href="#practice/' + escape(topicId) + '"><span>←</span> К выбору практики</a>',
      pageHeading(item.level + ' / ' + item.title.toUpperCase(), 'Практика', 'Один вопрос за раз. Проходи задания в удобном темпе.'),
      '<div class="exercise-layout"><aside class="exercise-help">',
      related ? '<section class="exercise-word-panel"><p class="context-label">СЛОВА ИЗ ЗАДАНИЯ</p><div class="exercise-word-row">' + related + '</div></section>' : '',
      '<section class="exercise-hint"><h2>Нужна подсказка?</h2>' + (rule ? renderRuleLink(question.rule_id, rule.title) : '') + '<a href="#topic/' + escape(topicId) + '">Теория: ' + escape(item.title) + '</a><p>Сначала ответь сам. После проверки можно открыть правило.</p></section></aside><main class="exercise-main"><section class="exercise-card">',
      '<div class="exercise-progress-head"><span>Выполнено ' + answered + ' / ' + count + '</span><span>Задание ' + (index + 1) + ' / ' + count + '</span></div><div class="exercise-progress-track"><span style="width:' + Math.round(index / count * 100) + '%"></span></div>',
      '<span class="exercise-skill-tag">' + escape(question.skill === 'grammar' ? 'Грамматика' : 'Лексика') + ' · ' + escape(question.type === 'gap' ? 'Пропуск' : question.type === 'choice' ? 'Выбор ответа' : question.type === 'translate' ? 'Перевод' : 'Сборка фразы') + '</span>',
      '<h2>' + escape(question.type === 'gap' ? 'Заполни пропуск' : question.type === 'choice' ? 'Выбери правильный ответ' : question.type === 'translate' ? 'Переведи на английский' : 'Собери предложение') + '</h2>',
      '<p class="exercise-prompt">' + escape(question.prompt) + '</p>',
      '<form id="exerciseForm" data-topic="' + escape(topicId) + '">' + exerciseAnswerMarkup(question, state) + feedback +
        (!state.checked ? '<p class="study-form-message" aria-live="polite"></p><button class="primary-button exercise-submit" type="submit">Проверить</button>' : '<button class="primary-button exercise-submit" type="button" data-study-action="next-exercise" data-topic="' + escape(topicId) + '">' + (index + 1 === count ? 'Завершить набор' : 'Следующее задание') + ' <span>→</span></button>') +
      '</form></section><a class="text-button exercise-exit" href="#practice/' + escape(topicId) + '">Сохранить и выйти</a></main></div>'
    ].join('');
  }
  function readExerciseAnswer(form, question, state) {
    if (question.type === 'choice') { const checked = form.querySelector('input[name="exercise-answer"]:checked'); return checked ? checked.value : ''; }
    if (question.type === 'order') return (state.drafts[state.index] || []).map(function (index) { return exerciseOptions(state)[index]; }).join(' ').replace(/\s+([,.!?])/g, '$1');
    const control = form.querySelector('[name="exercise-answer"]');
    return control ? control.value.trim() : '';
  }
  function isAnswerCorrect(question, answer) {
    return [question.answer].concat(question.accepted || []).some(function (value) { return normalize(value) === normalize(answer); });
  }
  function exerciseScore(state) {
    const answers = Object.values(state.answers || {});
    const correct = answers.filter(function (answer) { return answer && answer.correct; }).length;
    return { correct: correct, answered: answers.length, percent: answers.length ? Math.round(correct / answers.length * 100) : 0 };
  }
  function renderExerciseResult(topicId, state) {
    const item = topic(topicId);
    const score = exerciseScore(state);
    const practicePassed = score.answered >= Math.ceil((state.ids || []).length * .8);
    const test = topicResult(topicId);
    const review = (state.ids || []).map(function (selected) {
      const question = exercises.find(function (entry) { return entry.exercise_id === selected.id; });
      const answer = question && state.answers[selected.id];
      return question ? '<article class="exercise-review-row"><span class="review-mark ' + (answer && answer.correct ? 'is-right' : 'is-wrong') + '">' + (answer && answer.correct ? '✓' : '×') + '</span><div><strong>' + escape(question.prompt) + '</strong><p>' + (answer && answer.correct ? 'Верный ответ' : 'Правильный ответ: ' + escape(question.answer)) + (question.rule_id ? ' · ' + renderRuleLink(question.rule_id, 'Правило') : '') + '</p></div></article>' : '';
    }).join('');
    return [
      '<a class="back-link" href="#practice/' + escape(topicId) + '"><span>←</span> К практике</a>',
      pageHeading(item ? item.level + ' / ' + item.title.toUpperCase() : 'ПРАКТИКА', 'Практика завершена', 'Можно повторить задания или перейти к тесту темы.'),
      '<section class="exercise-result-card"><span class="result-pill ' + (practicePassed ? 'is-green' : '') + '">' + (practicePassed ? 'Практика пройдена' : 'Набор завершён') + '</span><h2>' + (practicePassed ? 'Хорошая работа' : 'Ответы сохранены') + '</h2><div class="exercise-result-metrics"><article><span>Выполнено</span><strong>' + score.answered + ' / ' + (state.ids || []).length + '</strong></article><article><span>Верных ответов</span><strong>' + score.percent + '%</strong></article></div><p>' + (practicePassed ? 'Тест по теме теперь доступен.' : 'Для допуска к тесту нужно ответить хотя бы на 80% вопросов.') + '</p>',
      practicePassed ? '<a class="primary-button" href="#topic-test/' + escape(topicId) + '">Перейти к тесту по теме</a>' : '<button class="primary-button" data-study-action="resume-exercise" data-topic="' + escape(topicId) + '">Продолжить практику</button>',
      '<button class="secondary-button" data-study-action="restart-exercise" data-topic="' + escape(topicId) + '">Пройти набор ещё раз</button>',
      item && item.scenario_id ? '<a class="text-button" href="#chat/' + escape(item.scenario_id) + '">Открыть сценарий разговора →</a>' : '',
      test ? '<p class="study-best-score">Лучший результат теста темы: ' + test.bestScore + '%</p>' : '',
      '</section><section class="exercise-review"><h2>Ответы и правила</h2>' + review + '</section>'
    ].join('');
  }

  function seenQuestions() { return read('seen-topic-questions', {}); }
  function makeTopicTestSet(topicId) {
    const pool = exercises.filter(function (item) { return item.topic_id === topicId && item.pool === 'topic_test'; });
    const seen = seenQuestions()[topicId] || [];
    const picked = [];
    ['grammar', 'vocabulary'].forEach(function (skill) {
      const group = pool.filter(function (item) { return item.skill === skill; });
      const fresh = group.filter(function (item) { return !seen.includes(item.exercise_id); });
      picked.push.apply(picked, shuffle(fresh).slice(0, 5));
      if (picked.filter(function (item) { return item.skill === skill; }).length < 5) {
        const already = picked.map(function (item) { return item.exercise_id; });
        picked.push.apply(picked, shuffle(group.filter(function (item) { return !already.includes(item.exercise_id); })).slice(0, 5 - picked.filter(function (entry) { return entry.skill === skill; }).length));
      }
    });
    return shuffle(picked).slice(0, 10).map(function (item) { return { id: item.exercise_id, options: item.options && item.options.length ? shuffle(item.options) : [] }; });
  }
  function topicTestState(topicId) {
    const all = testStates();
    if (!all[topicId]) { all[topicId] = { ids: [], index: 0, answers: {}, draft: '', completed: false }; write('topic-test-states', all); }
    return all[topicId];
  }
  function saveTopicTestState(topicId, state) { const all = testStates(); all[topicId] = state; write('topic-test-states', all); }
  function startTopicTest(topicId) {
    const state = { ids: makeTopicTestSet(topicId), index: 0, answers: {}, draft: '', completed: false, startedAt: new Date().toISOString() };
    saveTopicTestState(topicId, state);
    return state;
  }
  function questionForState(state) {
    const selection = state.ids && state.ids[state.index];
    return selection && exercises.find(function (item) { return item.exercise_id === selection.id; });
  }
  function testOptions(state) { return state.ids[state.index] && state.ids[state.index].options || []; }
  function topicTestResult(topicId, state) {
    const answers = Object.values(state.answers || {});
    const correct = answers.filter(function (entry) { return entry && entry.correct; }).length;
    const score = answers.length ? Math.round(correct / answers.length * 100) : 0;
    const all = topicTests();
    const previous = all[topicId] || { bestScore: 0, attempts: 0 };
    all[topicId] = { bestScore: Math.max(previous.bestScore || 0, score), lastScore: score, attempts: Number(previous.attempts || 0) + 1, lastAttemptAt: new Date().toISOString(), passed: Math.max(previous.bestScore || 0, score) >= 70 };
    write('topic-test-results', all);
    const seen = seenQuestions();
    seen[topicId] = Array.from(new Set((seen[topicId] || []).concat((state.ids || []).map(function (item) { return item.id; }))));
    write('seen-topic-questions', seen);
    const progress = read('topic-progress', {});
    progress[topicId] = { score: all[topicId].bestScore, status: all[topicId].passed ? 'completed' : 'started' };
    write('topic-progress', progress);
    state.completed = true; state.finishedAt = new Date().toISOString(); state.score = score; state.correct = correct;
    saveTopicTestState(topicId, state);
  }
  function renderTopicTest(topicId) {
    const item = topic(topicId);
    if (!item) return pageHeading('ТЕСТ ПО ТЕМЕ', 'Тема не найдена', 'Вернись к списку тем.');
    const done = practiceDone(topicId);
    if (!done.done) return [
      '<a class="back-link" href="#practice/' + escape(topicId) + '"><span>←</span> К практике</a>',
      pageHeading(item.level + ' / ' + item.title.toUpperCase(), 'Сначала — практика', 'Тест проверяет тему после практики или сценария.'),
      '<section class="test-gate-card"><h2>Пройди один вид практики</h2><p>Заверши практику или разговор по теме. После этого откроются 10 вопросов без подсказок.</p><a class="primary-button" href="#practice/' + escape(topicId) + '">Выбрать практику</a></section>'
    ].join('');
    let state = topicTestState(topicId);
    if (!state.ids || !state.ids.length) state = startTopicTest(topicId);
    if (state.completed) return renderTopicTestResult(topicId, state);
    const question = questionForState(state);
    if (!question) return '<section class="study-empty"><h2>В этой теме пока недостаточно вопросов</h2><p>Пул теста не удалось загрузить.</p></section>';
    const isChoice = question.type === 'choice' && testOptions(state).length;
    const answer = state.draft || '';
    const body = isChoice
      ? '<div class="test-options">' + testOptions(state).map(function (option, index) {
        return '<label class="test-option ' + (answer === option ? 'is-selected' : '') + '"><input type="radio" name="topicTestAnswer" value="' + escape(option) + '" ' + (answer === option ? 'checked' : '') + '><span class="test-option-letter">' + String.fromCharCode(65 + index) + '</span>' + escape(option) + '</label>';
      }).join('') + '</div>'
      : '<input class="test-gap-input" name="topicTestAnswer" type="text" value="' + escape(answer) + '" autocomplete="off" placeholder="Введи ответ">';
    return [
      '<a class="back-link" href="#practice/' + escape(topicId) + '"><span>←</span> К практике</a>',
      pageHeading(item.level + ' / ' + item.title.toUpperCase(), 'Тест по теме', '10 вопросов · без подсказок · проходной результат — 70%'),
      '<section class="topic-test-card"><div class="test-progress-copy">Вопрос ' + (state.index + 1) + ' из ' + state.ids.length + '</div><div class="test-progress-track"><span style="width:' + Math.round(state.index / state.ids.length * 100) + '%"></span></div>',
      '<span class="exercise-skill-tag">' + escape(question.skill === 'grammar' ? 'Грамматика' : 'Лексика') + '</span><h2>' + escape(question.prompt) + '</h2>',
      '<form id="topicTestForm" data-topic="' + escape(topicId) + '">' + body + '<p class="study-form-message" aria-live="polite"></p><div class="topic-test-actions"><button class="primary-button" type="submit">' + (state.index + 1 === state.ids.length ? 'Завершить тест' : 'Сохранить и дальше') + ' <span>→</span></button><a class="secondary-button" href="#progress">Сохранить и выйти</a></div></form></section>'
    ].join('');
  }
  function renderTopicTestResult(topicId, state) {
    const item = topic(topicId);
    const result = topicResult(topicId);
    const currentPass = Number(state.score || 0) >= 70;
    const passed = !!(result && result.bestScore >= 70);
    const next = topics.filter(function (entry) { return entry.level === item.level && entry.order > item.order; }).sort(function (a, b) { return a.order - b.order; })[0];
    const review = (state.ids || []).map(function (selection, index) {
      const question = exercises.find(function (entry) { return entry.exercise_id === selection.id; });
      const answer = state.answers[index];
      if (!question) return '';
      return '<article class="exercise-review-row"><span class="review-mark ' + (answer && answer.correct ? 'is-right' : 'is-wrong') + '">' + (answer && answer.correct ? '✓' : '×') + '</span><div><strong>' + escape(question.prompt) + '</strong><p>' + (answer && answer.correct ? 'Твой ответ верный.' : 'Правильный ответ: ' + escape(question.answer)) + (question.rule_id ? ' · ' + renderRuleLink(question.rule_id, 'Правило') : '') + '</p></div></article>';
    }).join('');
    return [
      '<a class="back-link" href="#topic/' + escape(topicId) + '"><span>←</span> К теории</a>',
      pageHeading('РЕЗУЛЬТАТ ТЕСТА', passed ? 'Тема пройдена!' : 'Попробуй ещё раз', passed ? (currentPass ? 'Результат сохранён. Можно переходить дальше.' : 'Лучший результат уже выше проходного балла.') : 'В этот раз не хватило баллов. Повтори правило и практику.'),
      '<section class="topic-test-result"><div class="test-result-level">' + Number(state.score || 0) + '%</div><div class="test-result-stats"><article><span>Верных ответов</span><strong>' + Number(state.correct || 0) + ' / ' + (state.ids || []).length + '</strong></article><article><span>Лучший результат</span><strong>' + (result ? result.bestScore : 0) + '%</strong></article></div><p>' + (passed ? (currentPass ? 'Тема отмечена как пройденная.' : 'Текущая попытка ниже, но лучший результат уже засчитывает тему.') : 'Порог прохождения — 70%. Повторная попытка доступна сразу с новым набором.') + '</p>',
      passed && levelReady(item.level) ? '<a class="primary-button" href="#level-test">Перейти к контрольной уровня <span>→</span></a>' : passed && next ? '<a class="primary-button" href="#topic/' + escape(next.topic_id) + '">Следующая тема: ' + escape(next.title) + ' <span>→</span></a>' : passed ? '<a class="primary-button" href="#home">Открыть личный кабинет</a>' : '<button class="primary-button" data-study-action="restart-topic-test" data-topic="' + escape(topicId) + '">Попробовать ещё раз</button>',
      '<a class="secondary-button" href="#practice/' + escape(topicId) + '">Вернуться к практике</a></section>',
      '<section class="exercise-review"><h2>Разбор вопросов</h2>' + review + '</section>'
    ].join('');
  }

  function levelTopics(level) { return topics.filter(function (item) { return item.level === level; }).sort(function (a, b) { return a.order - b.order; }); }
  function levelReady(level) {
    const list = levelTopics(level);
    return list.length === 3 && list.every(function (item) { const result = topicResult(item.topic_id); return result && result.bestScore >= 70; });
  }
  function seenForTopic(id) { return seenQuestions()[id] || []; }
  function makeLevelTestSet(level) {
    const selected = [];
    levelTopics(level).forEach(function (item) {
      const pool = exercises.filter(function (exercise) { return exercise.topic_id === item.topic_id && exercise.pool === 'topic_test'; });
      const seen = seenForTopic(item.topic_id);
      const fresh = shuffle(pool.filter(function (entry) { return !seen.includes(entry.exercise_id); }));
      const chosen = fresh.slice(0, 5);
      if (chosen.length < 5) {
        const used = chosen.map(function (entry) { return entry.exercise_id; });
        chosen.push.apply(chosen, shuffle(pool.filter(function (entry) { return !used.includes(entry.exercise_id); })).slice(0, 5 - chosen.length));
      }
      selected.push.apply(selected, chosen.map(function (entry) { return { id: entry.exercise_id, topicId: item.topic_id, options: entry.options && entry.options.length ? shuffle(entry.options) : [] }; }));
    });
    return shuffle(selected);
  }
  function saveLevelState(state) { write('level-test-state', state); }
  function startLevelTest(level) {
    const state = { level: level, ids: makeLevelTestSet(level), index: 0, answers: {}, draft: '', completed: false, startedAt: new Date().toISOString() };
    saveLevelState(state);
    return state;
  }
  function levelTestState() { return read('level-test-state', null); }
  function levelHistory() { return read('level-history', []); }
  function levelTestRecord(level) { return read('level-test-results', {})[level] || null; }
  function levelTestAllowed(level) {
    const record = levelTestRecord(level);
    if (!record) return true;
    if (record.lastScore >= 70) return false;
    return !record.nextRetakeAt || new Date(record.nextRetakeAt).getTime() <= Date.now();
  }
  function renderLevelTest() {
    const level = currentLevel();
    const outcome = read('last-level-outcome', null);
    if (outcome && (outcome.newLevel === level || (outcome.completedCourse && level === 'B2')) && (!outcome.dismissed || outcome.completedCourse)) return renderLevelOutcome(outcome);
    const state = levelTestState();
    if (state && state.completed && state.level === level) return renderLevelOutcome(state);
    if (!levelReady(level)) return renderLevelTestGate(level);
    if (!levelTestAllowed(level)) return renderLevelTestGate(level);
    if (state && !state.completed && state.level === level && state.ids && state.ids.length) return renderLevelTestQuestion(state);
    return [pageHeading(level + ' · КОНТРОЛЬНАЯ', 'Готова контрольная уровня ' + level + '?', 'Проверь материал всех трёх тем. Для перехода нужно набрать не менее 70%.'),
      '<section class="level-test-card"><div class="test-result-stats"><article><span>Темы уровня пройдены</span><strong>3 / 3</strong></article><article><span>Вопросов в контрольной</span><strong>15</strong></article></div><p>В контрольную войдут вопросы из всех тем этого уровня. Если результат окажется ниже 70%, повторить её можно будет завтра.</p><button class="primary-button" data-study-action="start-level-test">Начать контрольную <span>→</span></button></section>'
    ].join('');
  }
  function renderLevelTestGate(level) {
    const list = levelTopics(level);
    const record = levelTestRecord(level);
    const next = record && record.nextRetakeAt && new Date(record.nextRetakeAt).getTime() > Date.now();
    const rows = list.map(function (item) {
      const result = topicResult(item.topic_id);
      const passed = result && result.bestScore >= 70;
      return '<a class="level-topic-status" href="#topic/' + escape(item.topic_id) + '"><span>' + escape(item.title) + '</span><strong class="' + (passed ? 'is-passed' : '') + '">' + (passed ? result.bestScore + '%' : result ? result.bestScore + '% · повторить' : 'Не начата') + '</strong></a>';
    }).join('');
    return [pageHeading('ПЕРЕХОД МЕЖДУ УРОВНЯМИ', 'Сначала заверши темы ' + level, 'После трёх тестов откроется контрольная на 15 вопросов.'),
      '<section class="level-test-gate"><div class="level-topic-list">' + rows + '</div>',
      next ? '<p class="study-form-message">Повторная попытка будет доступна ' + formatDate(record.nextRetakeAt, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + '.</p>' : '<p class="study-form-message">Пройдено тем: ' + list.filter(function (item) { const result = topicResult(item.topic_id); return result && result.bestScore >= 70; }).length + ' из ' + list.length + '.</p>',
      '<a class="primary-button" href="#topics">Вернуться к темам</a><a class="text-button" href="#progress">Посмотреть прогресс →</a></section>'
    ].join('');
  }
  function renderLevelTestQuestion(state) {
    const selected = state.ids[state.index];
    const question = selected && exercises.find(function (item) { return item.exercise_id === selected.id; });
    if (!question) return renderLevelTestGate(state.level);
    const answer = state.draft || '';
    const choice = question.type === 'choice' && selected.options && selected.options.length;
    const body = choice ? '<div class="test-options">' + selected.options.map(function (option, index) {
      return '<label class="test-option ' + (answer === option ? 'is-selected' : '') + '"><input type="radio" name="levelTestAnswer" value="' + escape(option) + '" ' + (answer === option ? 'checked' : '') + '><span class="test-option-letter">' + String.fromCharCode(65 + index) + '</span>' + escape(option) + '</label>';
    }).join('') + '</div>' : '<input class="test-gap-input" name="levelTestAnswer" type="text" value="' + escape(answer) + '" autocomplete="off" placeholder="Введи ответ">';
    const sourceTopic = topic(selected.topicId);
    return [pageHeading('КОНТРОЛЬНАЯ УРОВНЯ ' + state.level, 'Проверь весь уровень ' + state.level, 'Вопросы по трём темам показываются в случайном порядке.'),
      '<section class="topic-test-card"><div class="test-progress-copy">Вопрос ' + (state.index + 1) + ' из ' + state.ids.length + ' · ' + escape(sourceTopic ? sourceTopic.title : '') + '</div><div class="test-progress-track"><span style="width:' + Math.round(state.index / state.ids.length * 100) + '%"></span></div><span class="exercise-skill-tag">' + escape(question.skill === 'grammar' ? 'Грамматика' : 'Лексика') + '</span><h2>' + escape(question.prompt) + '</h2>',
      '<form id="levelTestForm">' + body + '<p class="study-form-message" aria-live="polite"></p><div class="topic-test-actions"><button class="primary-button" type="submit">' + (state.index + 1 === state.ids.length ? 'Завершить' : 'Дальше') + ' <span>→</span></button><a class="secondary-button" href="#progress">Сохранить и выйти</a></div></form></section>'
    ].join('');
  }
  function finishLevelTest(state) {
    const answers = Object.values(state.answers || {});
    const correct = answers.filter(function (entry) { return entry && entry.correct; }).length;
    const score = Math.round(correct / Math.max(1, state.ids.length) * 100);
    const passed = score >= 70;
    const all = read('level-test-results', {});
    const previous = all[state.level] || { attempts: 0, bestScore: 0 };
    const nextLevel = levelOrder[levelOrder.indexOf(state.level) + 1] || null;
    state.completed = true; state.score = score; state.correct = correct; state.completedAt = new Date().toISOString(); state.passed = passed;
    all[state.level] = { attempts: Number(previous.attempts || 0) + 1, bestScore: Math.max(previous.bestScore || 0, score), lastScore: score, lastAttemptAt: state.completedAt, nextRetakeAt: passed ? null : addDays(state.completedAt, 1), passed: passed };
    write('level-test-results', all);
    const seen = seenQuestions();
    state.ids.forEach(function (selection) {
      const list = seen[selection.topicId] || [];
      if (!list.includes(selection.id)) list.push(selection.id);
      seen[selection.topicId] = list;
    });
    write('seen-topic-questions', seen);
    if (passed) {
      if (nextLevel) {
        const history = levelHistory();
        history.push({ oldLevel: state.level, newLevel: nextLevel, date: state.completedAt, method: 'level_test' });
        write('level-history', history);
        state.newLevel = nextLevel;
        if (app && app.setActiveLevel) app.setActiveLevel(nextLevel);
      } else {
        state.completedCourse = true;
      }
    }
    saveLevelState(state);
    write('last-level-outcome', state);
  }
  function renderLevelOutcome(state) {
    const passed = !!(state.passed || state.completedCourse);
    const weakTopics = levelTopics(state.level).map(function (item) {
      const questions = (state.ids || []).filter(function (selection) { return selection.topicId === item.topic_id; });
      const mistakes = questions.filter(function (selection) { const index = state.ids.indexOf(selection); return !(state.answers[index] && state.answers[index].correct); }).length;
      return { item: item, mistakes: mistakes };
    }).sort(function (a, b) { return b.mistakes - a.mistakes; });
    const detail = weakTopics.map(function (entry) { return '<a class="level-topic-status" href="#topic/' + escape(entry.item.topic_id) + '"><span>' + escape(entry.item.title) + '</span><strong>' + (5 - entry.mistakes) + ' / 5</strong></a>'; }).join('');
    if (state.completedCourse) return [pageHeading('КУРС ЗАВЕРШЁН', 'Ты прошёл путь от A1 до B2', 'Темы, словарик и свободный разговор остаются доступны.'),
      '<section class="level-outcome-card is-passed"><span class="result-pill is-green">Курс завершён</span><h2>Все уровни пройдены</h2><p>Можно повторять пройденные темы, возвращаться к словам и продолжать разговорную практику.</p><div class="test-result-stats"><article><span>Результат контрольной</span><strong>' + state.score + '%</strong></article><article><span>Верных ответов</span><strong>' + state.correct + ' / 15</strong></article></div><a class="primary-button" href="#topics" data-study-action="dismiss-level-result">Вернуться к темам</a><a class="secondary-button" href="#cards">Повторить слова</a></section>'
    ].join('');
    if (passed) return [pageHeading('НОВЫЙ УРОВЕНЬ', 'Теперь твой уровень — ' + escape(state.newLevel || currentLevel()), 'Контрольная завершена. Темы следующего уровня открыты.'),
      '<section class="level-outcome-card is-passed"><span class="result-pill is-green">Уровень повышен</span><h2>' + escape(state.level) + ' → ' + escape(state.newLevel || currentLevel()) + '</h2><p>Продолжай с тем, что уже знаешь. Результат контрольной сохранён.</p><div class="test-result-stats"><article><span>Результат контрольной</span><strong>' + state.score + '%</strong></article><article><span>Верных ответов</span><strong>' + state.correct + ' / 15</strong></article></div><a class="primary-button" href="#topics" data-study-action="dismiss-level-result">Открыть темы ' + escape(state.newLevel || currentLevel()) + '</a><a class="secondary-button" href="#home">Личный кабинет</a></section>'
    ].join('');
    const record = levelTestRecord(state.level);
    return [pageHeading('КОНТРОЛЬНАЯ ' + escape(state.level), 'Нужно повторить темы', 'Уровень пока не изменился. Пересдать контрольную можно завтра.'),
      '<section class="level-outcome-card"><span class="result-pill">Нужна ещё одна попытка</span><div class="test-result-level is-muted">' + state.score + '%</div><div class="test-result-stats"><article><span>Верных ответов</span><strong>' + state.correct + ' / 15</strong></article><article><span>Порог перехода</span><strong>70%</strong></article></div><h2>Где стоит повторить</h2><div class="level-topic-list">' + detail + '</div><p>Новая попытка будет доступна ' + formatDate(record && record.nextRetakeAt, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + '.</p><a class="primary-button" href="#progress" data-study-action="dismiss-level-result">Открыть прогресс</a></section>'
    ].join('');
  }

  function renderProgress() {
    const level = currentLevel();
    const courseComplete = !!(read('last-level-outcome', null) || {}).completedCourse;
    const list = levelTopics(level);
    const rows = list.map(function (item) {
      const result = topicResult(item.topic_id);
      const status = topicStatus(item.topic_id);
      return '<a class="progress-topic-row" href="#topic/' + escape(item.topic_id) + '"><span class="progress-topic-order">' + item.order + '</span><span class="progress-topic-name"><strong>' + escape(item.title) + '</strong><small>' + escape(status.label) + '</small></span><span class="progress-topic-score ' + status.className + '">' + (result ? result.bestScore + '%' : '—') + '</span></a>';
    }).join('');
    const completed = list.filter(function (item) { const result = topicResult(item.topic_id); return result && result.bestScore >= 70; }).length;
    const levelRecord = levelTestRecord(level);
    const previousLevels = levelHistory().map(function (entry) { return '<li>' + escape(entry.oldLevel) + ' → ' + escape(entry.newLevel) + ' · ' + formatDate(entry.date) + '</li>'; }).join('');
    const free = read('free-chats', []);
    return [pageHeading('ТВОЙ ПРОГРЕСС', 'Учёба по шагам', 'Результаты тестов и словарик помогают видеть, что уже пройдено.'),
      '<div class="progress-summary-grid"><article><span>Текущий уровень</span><strong>' + escape(level) + '</strong><small>' + escape(levelDescription(level)) + '</small></article><article><span>Темы пройдены</span><strong>' + completed + ' / ' + list.length + '</strong><small>На уровне ' + escape(level) + '</small></article><article><span>Слова в словарике</span><strong>' + dictionary().length + '</strong><small>' + dueWords().length + ' к повторению</small></article><article><span>Свободные разговоры</span><strong>' + free.length + '</strong><small>Сохранено в истории</small></article></div>',
      '<section class="progress-panel"><div class="study-section-heading"><div><span class="home-label">УРОВЕНЬ ' + escape(level) + '</span><h2>Результаты по темам</h2></div><span>' + completed + ' из ' + list.length + '</span></div><div class="progress-topic-list">' + (rows || '<p class="study-empty">Для этого уровня пока нет тем.</p>') + '</div></section>',
      levelReady(level) && level !== 'B2' ? '<section class="level-next-card"><div><span class="home-label">ВСЕ ТЕМЫ УРОВНЯ ПРОЙДЕНЫ</span><h2>Готова контрольная на 15 вопросов</h2><p>Набери 70%, чтобы открыть следующий уровень.</p></div><a class="primary-button" href="#level-test">Перейти к следующему уровню <span>→</span></a></section>' : level === 'B2' && levelReady(level) && !courseComplete ? '<section class="level-next-card"><div><span class="home-label">ФИНИШ КУРСА</span><h2>Осталась контрольная уровня B2</h2><p>После неё откроется экран завершения курса.</p></div><a class="primary-button" href="#level-test">Начать контрольную <span>→</span></a></section>' : courseComplete ? '<section class="level-next-card"><div><span class="home-label">КУРС ЗАВЕРШЁН</span><h2>Ты прошёл путь от A1 до B2</h2><p>Можно повторять темы и слова или продолжать свободные разговоры.</p></div><a class="primary-button" href="#cards">Повторить слова <span>→</span></a></section>' : '',
      levelRecord && levelRecord.lastScore != null ? '<section class="progress-panel"><h2>Последняя контрольная ' + escape(level) + '</h2><p>' + levelRecord.lastScore + '% · ' + formatDate(levelRecord.lastAttemptAt) + (levelRecord.passed ? ' · пройдена' : ' · пересдача доступна завтра') + '</p></section>' : '',
      previousLevels ? '<section class="progress-panel"><h2>История уровней</h2><ul class="level-history-list">' + previousLevels + '</ul></section>' : ''
    ].join('');
  }

  function parseCsv(csv) {
    const lines = String(csv || '').trim().split(/\r?\n/);
    if (lines.length < 2) return [];
    function split(line) {
      const values = []; let value = ''; let quoted = false;
      for (let i = 0; i < line.length; i += 1) {
        const c = line[i];
        if (c === '"' && line[i + 1] === '"' && quoted) { value += '"'; i += 1; }
        else if (c === '"') quoted = !quoted;
        else if (c === ',' && !quoted) { values.push(value); value = ''; }
        else value += c;
      }
      values.push(value);
      return values;
    }
    const headers = split(lines.shift()).map(function (item) { return item.trim(); });
    return lines.map(function (line) {
      const values = split(line);
      return headers.reduce(function (row, header, index) { row[header] = values[index] || ''; return row; }, {});
    }).filter(function (row) { return Object.values(row).some(Boolean); });
  }
  function renderRules(id) {
    if (id === 'irregular_verbs') return renderTable('Неправильные глаголы', irregularVerbs, ['base', 'past_simple', 'past_participle', 'translation_ru'], ['Начальная форма', 'Past Simple', 'Причастие', 'Перевод']);
    if (id === 'verb_prepositions') return renderTable('Глаголы с предлогами', verbPrepositions, ['word', 'preposition', 'translation_ru', 'example'], ['Глагол', 'Предлог', 'Перевод', 'Пример']);
    const grammar = rules.grammar_rules || [];
    const error = rules.error_type_rules || [];
    const ruleCard = function (item, type) {
      const idValue = item.rule_id || item.id;
      return '<a class="rule-row" data-rule-search="' + escape((item.title || '') + ' ' + (item.level || '') + ' ' + (item.rule || item.rule_ru_generic || '')).toLowerCase() + '" href="#rule/' + encodeURIComponent(idValue) + '"><span class="rule-level">' + escape(item.level || '') + '</span><span class="rule-row-copy"><strong>' + escape(item.title || 'Правило') + '</strong><small>' + escape(type) + ' · ' + escape(item.rule || item.rule_ru_generic || item.rule_ru || '') + '</small></span><span class="rule-row-arrow">→</span></a>';
    };
    return [pageHeading('СПРАВОЧНИК', 'Правила английского', 'Короткие объяснения и таблицы из материалов курса.'),
      '<section class="rules-tools"><label class="dictionary-search"><span class="dictionary-search-icon">⌕</span><input id="rulesSearch" type="search" value="' + escape(rulesQuery) + '" placeholder="Найти правило..." aria-label="Поиск по правилам"></label><div class="rules-table-links"><a class="secondary-button" href="#rules/irregular_verbs">Неправильные глаголы · ' + irregularVerbs.length + '</a><a class="secondary-button" href="#rules/verb_prepositions">Глаголы с предлогами · ' + verbPrepositions.length + '</a></div></section>',
      '<section class="rules-list"><h2>Грамматика тем</h2>' + grammar.map(function (item) { return ruleCard(item, 'Грамматика темы'); }).join(''),
      '<h2>Типичные ошибки</h2>' + error.map(function (item) { return ruleCard(item, 'Подсказка по ошибке'); }).join('') + '</section>'
    ].join('');
  }
  function renderTable(title, rows, keys, labels) {
    const table = rows.length ? '<div class="reference-table-wrap"><table class="reference-table"><thead><tr>' + labels.map(function (label) { return '<th>' + escape(label) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (row) { return '<tr>' + keys.map(function (keyName) { return '<td>' + escape(row[keyName]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' : '<p class="study-empty">В этой таблице пока нет данных.</p>';
    return '<a class="back-link" href="#rules"><span>←</span> Справочник</a>' + pageHeading('ТАБЛИЦА', title, 'Таблица загружена из файла проекта.') + table;
  }
  function renderRule(id) {
    const item = findRule(decodeURIComponent(id || ''));
    if (!item) return '<a class="back-link" href="#rules"><span>←</span> Справочник</a>' + pageHeading('ПРАВИЛО', 'Правило не найдено', 'Вернись в каталог справочника.');
    const level = item.level || '';
    const explanation = levelOrder.indexOf(level) >= 2 ? (item.rule_en || item.rule_en_generic || item.rule || item.rule_ru_generic || '') : (item.rule_ru || item.rule_ru_generic || item.rule || item.rule_text || '');
    const examples = Array.isArray(item.examples) ? item.examples : [];
    const cases = item.cases || {};
    const caseRows = Object.keys(cases).map(function (caseKey) {
      const value = cases[caseKey] || {};
      return '<article class="rule-case"><strong>' + escape(caseKey.replace(/_/g, ' ')) + '</strong><p>' + escape(levelOrder.indexOf(level) >= 2 ? (value.en || value.ru || '') : (value.ru || value.en || '')) + '</p></article>';
    }).join('');
    return ['<a class="back-link" href="#rules"><span>←</span> Справочник</a>',
      pageHeading((item.level || '') + ' · СПРАВОЧНИК', item.title || 'Правило', 'Короткое объяснение, примеры и формула.'),
      '<article class="rule-detail-card"><span class="rule-level">' + escape(item.level || '') + '</span><p class="grammar-rule">' + escape(explanation) + '</p>',
      item.formula ? '<div class="formula-box"><span class="formula-label">Формула</span><div class="formula-text">' + escape(item.formula) + '</div></div>' : '',
      (examples.length || item.example_wrong || item.example_right) ? '<div class="examples-title">Примеры</div><div class="examples-grid">' + (examples.length ? examples.map(function (example) { return '<div class="example-line"><span class="example-check">○</span><span>' + escape(example) + '</span></div>'; }).join('') : '<div class="mistake-box"><span class="mistake-wrong">' + escape(item.example_wrong || item.mistake_wrong || '') + '</span><span class="mistake-arrow">→</span><span class="mistake-right">' + escape(item.example_right || item.mistake_right || '') + '</span></div>') + '</div>' : '',
      caseRows ? '<section class="rule-cases"><h2>Частые случаи</h2>' + caseRows + '</section>' : '',
      item.table === 'irregular_verbs' ? '<a class="text-button" href="#rules/irregular_verbs">Открыть таблицу неправильных глаголов →</a>' : item.table === 'verb_prepositions' ? '<a class="text-button" href="#rules/verb_prepositions">Открыть таблицу глаголов с предлогами →</a>' : '',
      '</article>'
    ].join('');
  }

  function dueWords() {
    const now = Date.now();
    return dictionary().filter(function (word) {
      if (word.learned) return false;
      const dueAt = word.nextReviewAt || addDays(word.addedAt, 1);
      return new Date(dueAt).getTime() <= now;
    }).sort(function (a, b) { return new Date(a.nextReviewAt || 0) - new Date(b.nextReviewAt || 0); });
  }
  function renderCards() {
    const session = read('card-session', null);
    const due = dueWords();
    if (session && session.ids && session.ids.length && !session.completed) return renderCardQuestion(session);
    if (session && session.completed) return renderCardResult(session);
    return [pageHeading('СЛОВАРИК', 'Повторение слов', 'Карточки используют интервалы 1, 2, 4, 7 и 14 дней.'),
      '<section class="cards-intro-card"><div class="cards-intro-count"><span>К повторению сегодня</span><strong>' + due.length + '</strong><small>' + plural(due.length, ['слово', 'слова', 'слов']) + '</small></div>',
      due.length ? '<p>Сначала попробуй вспомнить перевод. Затем переверни карточку и отметь ответ.</p><button class="primary-button" data-study-action="start-card-session">Начать повторение</button>' : '<div><h2>На сегодня слов больше нет</h2><p>Новые слова появятся в карточках на следующий день. Можно добавить слова в теории или посмотреть весь словарик.</p><a class="primary-button" href="#dictionary">Открыть словарик</a></div>',
      '</section><section class="cards-help"><h2>Как работают интервалы</h2><p>Если помнишь слово, оно переместится в следующую коробку. Если забыл — вернётся в первую и появится завтра.</p><a class="text-button" href="#dictionary">Посмотреть все слова →</a></section>'
    ].join('');
  }
  function renderCardQuestion(session) {
    const word = dictionary().find(function (item) { return item.wordId === session.ids[session.index]; });
    if (!word) return renderCardResult(Object.assign({}, session, { completed: true }));
    const box = Math.max(1, Math.min(5, Number(word.box || 1)));
    return [pageHeading('ПОВТОРЕНИЕ', 'Повторение слов', 'Коробка ' + box + ' · карточка ' + (session.index + 1) + ' из ' + session.ids.length),
      '<div class="cards-progress"><div><span>Коробка ' + box + ' / 5</span><span>Повторено ' + session.index + ' из ' + session.ids.length + '</span></div><div class="exercise-progress-track"><span style="width:' + Math.round(session.index / session.ids.length * 100) + '%"></span></div></div>',
      '<button type="button" class="flashcard ' + (session.flipped ? 'is-flipped' : '') + '" data-study-action="flip-card" aria-pressed="' + !!session.flipped + '"><span class="flashcard-face flashcard-front"><span class="flashcard-label">АНГЛИЙСКОЕ СЛОВО</span><strong>' + escape(word.word) + '</strong><span>' + escape(word.ipa || '') + '</span><small>Нажми, чтобы увидеть перевод</small></span><span class="flashcard-face flashcard-back"><span class="flashcard-label">ПЕРЕВОД</span><strong>' + escape(word.translation || '') + '</strong><span>' + escape(word.exampleEn || '') + '</span><small>' + escape(word.exampleRu || '') + '</small></span></button>',
      '<div class="flashcard-actions"><button class="secondary-button" data-study-action="forget-card" ' + (!session.flipped ? 'disabled' : '') + '>Не помню</button><button class="primary-button" data-study-action="remember-card" ' + (!session.flipped ? 'disabled' : '') + '>Помню</button></div>'
    ].join('');
  }
  function saveDictionary() { if (app && app.saveDictionary) app.saveDictionary(dictionary()); }
  function reviewCard(remembered) {
    const session = read('card-session', null);
    if (!session || !session.ids || !session.ids.length) return;
    const id = session.ids[session.index];
    const words = dictionary();
    const word = words.find(function (item) { return item.wordId === id; });
    if (word) {
      const box = Math.max(1, Math.min(5, Number(word.box || 1)));
      if (remembered) {
        word.correctCount = Number(word.correctCount || 0) + 1;
        if (box >= 5) word.learned = true;
        else word.box = box + 1;
        word.nextReviewAt = addDays(Date.now(), reviewDays[Math.min(4, box)]);
        session.known = Number(session.known || 0) + 1;
      } else {
        word.wrongCount = Number(word.wrongCount || 0) + 1;
        word.box = 1; word.learned = false; word.nextReviewAt = addDays(Date.now(), reviewDays[0]);
        session.forgotten = Number(session.forgotten || 0) + 1;
      }
      saveDictionary();
    }
    session.index += 1; session.flipped = false;
    if (session.index >= session.ids.length) session.completed = true;
    write('card-session', session);
    render();
  }
  function renderCardResult(session) {
    return [pageHeading('ПОВТОРЕНИЕ', 'На сегодня всё', 'Результат записан в словарик.'),
      '<section class="cards-result-card"><span class="result-pill is-green">Повторение завершено</span><h2>' + (session.ids || []).length + ' ' + plural((session.ids || []).length, ['слово повторено', 'слова повторено', 'слов повторено']) + '</h2><div class="test-result-stats"><article><span>Помнил</span><strong>' + Number(session.known || 0) + '</strong></article><article><span>Повторить завтра</span><strong>' + Number(session.forgotten || 0) + '</strong></article></div><p>Слова, которые помнишь, переходят в следующую коробку. На пятой коробке слово отмечается как выученное.</p>' + (dueWords().length ? '<button class="primary-button" data-study-action="start-card-session">Начать повторение доступных слов</button>' : '') + '<button class="secondary-button" data-study-action="close-card-session">Вернуться к обучению</button><a class="text-button" href="#dictionary">Открыть словарик</a></section>'
    ].join('');
  }

  function freeChats() { return read('free-chats', []); }
  function saveFreeChats(list) { write('free-chats', list); }
  function renderFreeChatHistory(list) {
    const rows = list.map(function (session) {
      const replies = (session.messages || []).filter(function (message) { return message.role === 'user'; }).length;
      return '<article class="chat-history-row"><div><span class="topic-level-label">Свободный разговор · ' + escape(session.level || '') + '</span><h3>' + escape(session.title) + '</h3><p>' + formatDate(session.createdAt) + ' · ' + replies + ' ' + plural(replies, ['ответ', 'ответа', 'ответов']) + '</p></div><a class="secondary-button" href="#free-chat/' + encodeURIComponent(session.id) + '">Открыть</a></article>';
    }).join('');
    return '<section class="chat-history-section"><div class="study-section-heading"><div><h2>История свободных разговоров</h2></div><span>' + list.length + '</span></div>' + (rows || '<p class="study-empty">Здесь появятся начатые свободные разговоры.</p>') + '</section>';
  }
  function renderFreeChat(id) {
    const list = freeChats();
    const session = list.find(function (item) { return item.id === id; });
    if (!session) return [pageHeading('РАЗГОВОРНАЯ ПРАКТИКА', 'Свободный разговор', 'Выбери тему, о которой хочешь поговорить.'),
      '<form class="free-chat-start" id="freeChatStartForm"><label for="freeChatTopic">Тема разговора</label><input id="freeChatTopic" name="topic" maxlength="80" required placeholder="Например, мои планы на выходные"><div class="free-chat-start-actions"><button class="primary-button" type="submit">Начать разговор <span>→</span></button><button class="secondary-button" type="button" data-study-action="suggest-free-topic">Предложить тему</button></div></form>',
      '<section class="free-chat-suggestions"><h2>Идеи для начала</h2><div>' + freeTopics.map(function (value) { return '<button type="button" class="filter-chip" data-study-action="choose-free-topic" data-topic-title="' + escape(value) + '">' + escape(value) + '</button>'; }).join('') + '</div></section>',
      renderFreeChatHistory(list),
    ].join('');
    const messages = session.messages || [];
    const visibleAssistantText = messages.filter(function (message) { return message.role !== 'user'; }).map(function (message) { return message.text || ''; }).join(' ');
    const availableWords = allVocabulary().filter(function (word) { return wordAppears(visibleAssistantText, word.word); });
    return [pageHeading('СВОБОДНЫЙ РАЗГОВОР', session.title, escape(session.level) + ' · ' + formatDate(session.createdAt)),
      '<div class="free-chat-layout"><aside class="free-chat-aside"><article class="chat-context chat-vocab-context"><p class="context-label">СЛОВА ИЗ ДИАЛОГА</p><div class="target-vocabulary">' + (availableWords.map(function (word) {
        const saved = dictionary().some(function (item) { return item.wordId === word.word_id; });
        return '<button type="button" class="target-vocab-chip" data-study-action="save-chat-vocabulary-word" data-word-id="' + escape(word.word_id) + '" ' + (saved ? 'disabled' : '') + ' title="' + (saved ? 'Уже в словарике' : 'Добавить в словарик') + '">' + (saved ? '✓ ' : '+ ') + escape(word.word) + '</button>';
      }).join('') || '<span class="chat-vocab-empty">Слова появятся по ходу диалога.</span>') + '</div><a href="#dictionary" class="text-button chat-dictionary-link">Открыть словарик <span>↗</span></a></article></aside>',
      '<section class="free-chat-panel"><div class="free-chat-messages" id="freeChatMessages">' + messages.map(function (message) {
        return '<article class="free-chat-message ' + (message.role === 'user' ? 'is-user' : '') + '"><span>' + (message.role === 'user' ? 'Ты' : 'Собеседник') + '</span><p>' + (message.role === 'user' ? escape(message.text) : highlightFreeChatWords(message.text)) + '</p></article>';
      }).join('') + '</div>',
      session.finished ? '<div class="free-chat-finished"><strong>Разговор сохранён</strong><p>Можно начать новую тему или вернуться к истории свободных разговоров.</p><a class="primary-button" href="#free-chat">Новая тема</a><a class="secondary-button" href="#free-chat">К истории разговоров</a></div>' : '<form id="freeChatForm" data-chat-id="' + escape(session.id) + '"><label class="visually-hidden" for="freeChatMessage">Сообщение</label><textarea id="freeChatMessage" name="message" rows="3" maxlength="1000" required placeholder="Напиши ответ..."></textarea><div class="chat-composer-foot"><span id="freeChatCharacterCount">0 / 1000 символов</span><button class="primary-button" type="submit">Отправить <span>→</span></button></div></form><div class="free-chat-actions"><button type="button" class="secondary-button" data-study-action="finish-free-chat" data-chat-id="' + escape(session.id) + '">Завершить разговор</button><a class="text-button" href="#free-chat">История свободных разговоров →</a></div>',
      '</section></div>'
    ].join('');
  }
  function createFreeChat(title) {
    const id = String(Date.now()) + '-' + Math.random().toString(36).slice(2, 6);
    const session = { id: id, title: title, level: currentLevel(), createdAt: new Date().toISOString(), messages: [{ role: 'assistant', text: 'Let’s talk about ' + title.toLowerCase() + '. What would you like to tell me?' }], finished: false };
    const all = freeChats(); all.unshift(session); saveFreeChats(all);
    window.location.hash = '#free-chat/' + encodeURIComponent(id);
  }
  function demoReply(session) {
    const replies = [
      'That sounds nice. What do you like most about it?',
      'I see. Can you tell me a little more?',
      'That is interesting. When did you start doing that?',
      'Thanks for sharing. What would you like to try next?'
    ];
    return replies[(session.messages.filter(function (item) { return item.role === 'user'; }).length - 1) % replies.length];
  }
  function handleExerciseSubmit(form) {
    const topicId = form.dataset.topic;
    const state = exerciseState(topicId);
    const question = exerciseItem(topicId, state);
    if (!question) return true;
    const answer = readExerciseAnswer(form, question, state);
    if (!answer) { const message = form.querySelector('.study-form-message'); if (message) message.textContent = 'Сначала введи ответ или выбери вариант.'; return true; }
    const correct = isAnswerCorrect(question, answer);
    state.answers[question.exercise_id] = { answer: answer, correct: correct, index: state.index };
    state.checked = { answer: answer, correct: correct };
    saveExerciseState(topicId, state);
    render();
    return true;
  }
  function handleTopicTestSubmit(form) {
    const topicId = form.dataset.topic;
    const state = topicTestState(topicId);
    const question = questionForState(state);
    if (!question) return true;
    const answer = state.draft || '';
    if (!answer) { const message = form.querySelector('.study-form-message'); if (message) message.textContent = 'Выбери или введи ответ.'; return true; }
    state.answers[state.index] = { id: question.exercise_id, answer: answer, correct: isAnswerCorrect(question, answer) };
    state.draft = '';
    state.index += 1;
    if (state.index >= state.ids.length) topicTestResult(topicId, state);
    else saveTopicTestState(topicId, state);
    render();
    return true;
  }
  function handleLevelTestSubmit(form) {
    const state = levelTestState();
    if (!state || state.completed) return true;
    const selected = state.ids[state.index];
    const question = selected && exercises.find(function (item) { return item.exercise_id === selected.id; });
    if (!question) return true;
    const answer = state.draft || '';
    if (!answer) { const message = form.querySelector('.study-form-message'); if (message) message.textContent = 'Выбери или введи ответ.'; return true; }
    state.answers[state.index] = { id: question.exercise_id, answer: answer, correct: isAnswerCorrect(question, answer), topicId: selected.topicId };
    state.draft = '';
    state.index += 1;
    if (state.index >= state.ids.length) finishLevelTest(state);
    else saveLevelState(state);
    render();
    return true;
  }
  function handleSubmit(event) {
    const form = event.target;
    if (form.id === 'profileNameForm') {
      event.preventDefault();
      const value = String(new FormData(form).get('displayName') || '').replace(/\s+/g, ' ').trim();
      const message = form.querySelector('.profile-name-message');
      if (!value) { if (message) message.textContent = 'Введи имя.'; return true; }
      if (!app || !app.saveAccountName || !app.saveAccountName(value)) { if (message) message.textContent = 'Не удалось сохранить имя.'; return true; }
      profileNameEditing = false;
      if (app.renderApp) app.renderApp();
      if (app.showToast) app.showToast('Имя сохранено.');
      return true;
    }
    if (form.id === 'exerciseForm') { event.preventDefault(); return handleExerciseSubmit(form); }
    if (form.id === 'topicTestForm') { event.preventDefault(); return handleTopicTestSubmit(form); }
    if (form.id === 'levelTestForm') { event.preventDefault(); return handleLevelTestSubmit(form); }
    if (form.id === 'freeChatStartForm') {
      event.preventDefault();
      const title = String(new FormData(form).get('topic') || '').trim();
      if (title) createFreeChat(title);
      return true;
    }
    if (form.id === 'freeChatForm') {
      event.preventDefault();
      const message = String(new FormData(form).get('message') || '').trim();
      const id = form.dataset.chatId;
      const all = freeChats();
      const session = all.find(function (item) { return item.id === id; });
      if (!session || !message) return true;
      session.messages.push({ role: 'user', text: message });
      session.messages.push({ role: 'assistant', text: demoReply(session) });
      saveFreeChats(all); render();
      const input = document.querySelector('#freeChatMessage');
      if (input) input.focus();
      const box = document.querySelector('#freeChatMessages');
      if (box) box.scrollTop = box.scrollHeight;
      return true;
    }
    return false;
  }
  function saveDraftFrom(form, value, fieldName) {
    const state = fieldName === 'exercise-answer' ? exerciseState(form.dataset.topic) : fieldName === 'topicTestAnswer' ? topicTestState(form.dataset.topic) : levelTestState();
    if (!state) return;
    if (fieldName === 'exercise-answer') { state.drafts[state.index] = value; saveExerciseState(form.dataset.topic, state); }
    else { state.draft = value; if (fieldName === 'topicTestAnswer') saveTopicTestState(form.dataset.topic, state); else saveLevelState(state); }
  }
  function handleInput(event) {
    const target = event.target;
    if (target.name === 'exercise-answer') { saveDraftFrom(target.form, target.value, target.name); return true; }
    if (target.name === 'topicTestAnswer') { saveDraftFrom(target.form, target.value, target.name); return true; }
    if (target.name === 'levelTestAnswer') { saveDraftFrom(target.form, target.value, target.name); return true; }
    if (target.id === 'freeChatMessage') {
      const count = document.querySelector('#freeChatCharacterCount');
      if (count) count.textContent = target.value.length + ' / 1000 символов';
      return true;
    }
    if (target.id === 'rulesSearch') {
      rulesQuery = target.value.toLowerCase();
      document.querySelectorAll('.rule-row').forEach(function (row) { row.hidden = !row.dataset.ruleSearch.includes(rulesQuery); });
      return true;
    }
    return false;
  }
  function handleChange(event) {
    const target = event.target;
    if (target.name === 'exercise-answer' || target.name === 'topicTestAnswer' || target.name === 'levelTestAnswer') saveDraftFrom(target.form, target.value, target.name);
  }
  function handleKeydown(event) {
    const input = event.target;
    if (event.key !== 'Enter' || event.shiftKey) return false;
    if (input.name === 'exercise-answer' && input.tagName === 'INPUT') { event.preventDefault(); input.form.requestSubmit(); return true; }
    if ((input.name === 'topicTestAnswer' || input.name === 'levelTestAnswer') && input.tagName === 'INPUT') { event.preventDefault(); input.form.requestSubmit(); return true; }
    return false;
  }
  function handleClick(event) {
    const action = event.target.closest('[data-study-action]');
    if (!action) return false;
    const name = action.dataset.studyAction;
    const topicId = action.dataset.topic;
    if (name === 'edit-profile-name') {
      profileNameEditing = true;
      if (app && app.renderApp) app.renderApp();
      window.requestAnimationFrame(function () {
        const input = document.querySelector('#profileDisplayName');
        if (input) { input.focus(); input.select(); }
      });
    } else if (name === 'cancel-profile-name') {
      profileNameEditing = false;
      if (app && app.renderApp) app.renderApp();
    } else if (name === 'choose-practice') {
      if (action.dataset.kind === 'chat') { const item = topic(topicId); if (item) window.location.hash = '#chat/' + encodeURIComponent(item.scenario_id); }
      else window.location.hash = '#exercise/' + encodeURIComponent(topicId);
    } else if (name === 'add-order-word' || name === 'remove-order-word') {
      const state = exerciseState(getRouteId());
      const draft = Array.isArray(state.drafts[state.index]) ? state.drafts[state.index].slice() : [];
      if (name === 'add-order-word') draft.push(Number(action.dataset.index)); else draft.splice(Number(action.dataset.position), 1);
      state.drafts[state.index] = draft; saveExerciseState(getRouteId(), state); render();
    } else if (name === 'next-exercise') {
      const state = exerciseState(topicId); state.index += 1; state.checked = null;
      if (state.index >= state.ids.length) { state.completed = true; state.finishedAt = new Date().toISOString(); }
      saveExerciseState(topicId, state); render();
    } else if (name === 'resume-exercise') { window.location.hash = '#exercise/' + encodeURIComponent(topicId); }
    else if (name === 'restart-exercise') { startExercise(topicId, true); window.location.hash = '#exercise/' + encodeURIComponent(topicId); render(); }
    else if (name === 'save-exercise-word') { if (app && app.addVocabularyWord) app.addVocabularyWord(action.dataset.wordId, 'exercise'); }
    else if (name === 'save-chat-vocabulary-word') { if (app && app.addVocabularyWord) app.addVocabularyWord(action.dataset.wordId, 'chat'); }
    else if (name === 'start-topic-test') { startTopicTest(topicId); render(); }
    else if (name === 'restart-topic-test') { startTopicTest(topicId); render(); }
    else if (name === 'start-level-test') { startLevelTest(currentLevel()); render(); }
    else if (name === 'dismiss-level-result') { const outcome = read('last-level-outcome', null); if (outcome) { outcome.dismissed = true; write('last-level-outcome', outcome); } const levelState = levelTestState(); if (levelState && levelState.completed) saveLevelState(null); render(); }
    else if (name === 'mark-topic-studied') { const all = read('studied-topics', {}); all[topicId] = new Date().toISOString(); write('studied-topics', all); if (app && app.showToast) app.showToast('Теория отмечена как изученная.'); render(); }
    else if (name === 'start-card-session') {
      const words = dueWords();
      write('card-session', { ids: words.map(function (word) { return word.wordId; }), index: 0, known: 0, forgotten: 0, flipped: false, completed: false }); render();
    } else if (name === 'flip-card') { const session = read('card-session', null); if (session) { session.flipped = !session.flipped; write('card-session', session); render(); } }
    else if (name === 'remember-card') reviewCard(true);
    else if (name === 'forget-card') reviewCard(false);
    else if (name === 'close-card-session') { write('card-session', null); window.location.hash = '#home'; }
    else if (name === 'choose-free-topic') { const input = document.querySelector('#freeChatTopic'); if (input) { input.value = action.dataset.topicTitle; input.focus(); } }
    else if (name === 'suggest-free-topic') { const input = document.querySelector('#freeChatTopic'); if (input) { input.value = freeTopics[Math.floor(Math.random() * freeTopics.length)]; input.focus(); } }
    else if (name === 'finish-free-chat') {
      const all = freeChats(); const session = all.find(function (item) { return item.id === action.dataset.chatId; });
      if (session) { session.finished = true; session.finishedAt = new Date().toISOString(); saveFreeChats(all); render(); }
    }
    return true;
  }
  function getRouteId() { return window.location.hash.replace(/^#/, '').split('/')[1] || ''; }

  window.LinguaStudy = {
    initialize: initialize,
    hasPage: hasPage,
    render: render,
    handleClick: handleClick,
    handleSubmit: handleSubmit,
    handleInput: handleInput,
    handleChange: handleChange,
    handleKeydown: handleKeydown,
    topicResult: topicResult,
    topicStatus: topicStatus,
    topicStudied: function (topicId) { return !!read('studied-topics', {})[topicId]; }
  };
}());
