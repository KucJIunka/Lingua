(function () {
  const userKey = 'lingua-current-user';
  const usersKey = 'lingua-users';
  const testsKey = 'lingua-entry-tests';
  const resultsKey = 'lingua-test-results';
  const resetKey = 'lingua-pending-reset-email';
  const levelOrder = ['A1', 'A2', 'B1', 'B2'];

  function read(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      return false;
    }
    return true;
  }

  function escape(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  function normalize(value) {
    return String(value == null ? '' : value).toLowerCase().replace(/[’‘]/g, "'").replace(/[.!?]+$/g, '').replace(/\s+/g, ' ').trim();
  }

  function currentEmail() {
    return String(read(userKey, '') || '').toLowerCase();
  }

  function users() {
    return read(usersKey, {});
  }

  function tests() {
    return read(testsKey, {});
  }

  function results() {
    return read(resultsKey, {});
  }

  function getTestState(email) {
    const all = tests();
    const key = String(email || currentEmail()).toLowerCase();
    return all[key] || { index: 0, answers: [], draft: '', completed: false, earlyEnd: false };
  }

  function saveTestState(email, state) {
    const all = tests();
    all[String(email || currentEmail()).toLowerCase()] = state;
    write(testsKey, all);
  }

  function savedResult(email) {
    return results()[String(email || currentEmail()).toLowerCase()] || null;
  }

  function accountName(email) {
    const accountEmail = String(email || currentEmail()).trim().toLowerCase();
    const savedName = accountEmail ? String(read('lingua-display-name:' + accountEmail, '') || '').trim() : '';
    if (savedName) return savedName;
    const part = accountEmail.split('@')[0] || 'Ученик';
    return part.charAt(0).toUpperCase() + part.slice(1);
  }

  function saveAccountName(email, value) {
    const accountEmail = String(email || currentEmail()).trim().toLowerCase();
    const displayName = String(value || '').replace(/\s+/g, ' ').trim().slice(0, 32);
    if (!accountEmail || !displayName) return false;
    return write('lingua-display-name:' + accountEmail, displayName);
  }

  const questions = [
    { level: 'A1', skill: 'Грамматика', prompt: 'I ___ from Kazan.', options: ['am', 'is', 'are', 'be'], answer: 'am' },
    { level: 'A1', skill: 'Лексика', prompt: 'Какое слово означает «семья»?', options: ['friend', 'family', 'room', 'home'], answer: 'family' },
    { level: 'A1', skill: 'Грамматика', prompt: 'She ___ a teacher.', options: ['am', 'is', 'are', 'be'], answer: 'is' },
    { level: 'A1', skill: 'Лексика', prompt: 'Выбери перевод слова «age».', options: ['имя', 'страна', 'возраст', 'работа'], answer: 'возраст' },
    { level: 'A1', skill: 'Чтение', passage: 'Hi! My name is Ben. I am 12 years old and I am from Bristol.', prompt: 'Where is Ben from?', options: ['London', 'Bristol', 'Dublin', 'Canada'], answer: 'Bristol' },
    { level: 'A2', skill: 'Грамматика', prompt: 'They ___ dinner now.', options: ['are having', 'have', 'has', 'had'], answer: 'are having' },
    { level: 'A2', skill: 'Лексика', prompt: 'Выбери перевод слова «schedule».', options: ['расписание', 'встреча', 'задание', 'урок'], answer: 'расписание' },
    { level: 'A2', skill: 'Грамматика', prompt: 'We ___ to a museum last weekend.', options: ['go', 'went', 'are going', 'gone'], answer: 'went' },
    { level: 'A2', skill: 'Лексика', prompt: 'Как переводится «usually»?', options: ['редко', 'вчера', 'обычно', 'сейчас'], answer: 'обычно' },
    { level: 'A2', skill: 'Чтение', passage: 'Olga usually gets up at seven. Last Sunday she got up at nine and went to the museum with her brother.', prompt: 'Where did Olga go last Sunday?', options: ['To the park', 'To the museum', 'To school', 'To the café'], answer: 'To the museum' },
    { level: 'B1', skill: 'Грамматика', prompt: 'I ___ never ___ to Canada.', options: ['have / been', 'am / going', 'did / go', 'was / be'], answer: 'have / been' },
    { level: 'B1', skill: 'Лексика', prompt: 'What is an «appointment»?', options: ['A planned meeting', 'A long journey', 'A written exam', 'A free evening'], answer: 'A planned meeting' },
    { level: 'B1', skill: 'Грамматика', prompt: 'If it rains tomorrow, we ___ inside.', options: ['stay', 'will stay', 'stayed', 'would stay'], answer: 'will stay' },
    { level: 'B1', skill: 'Лексика', prompt: 'Choose the closest meaning of «reliable».', options: ['Easy to carry', 'Can be trusted', 'Very expensive', 'Difficult to find'], answer: 'Can be trusted' },
    { level: 'B1', skill: 'Чтение', passage: 'Maya had planned a weekend by the sea, but the train was cancelled. She and her friends rented a car, visited a small town on the way, and reached the coast late on Saturday.', prompt: 'How did Maya and her friends travel to the coast?', options: ['By train', 'By car', 'By boat', 'By plane'], answer: 'By car' },
    { level: 'B2', skill: 'Грамматика', prompt: 'By the time we arrived, the meeting ___.', options: ['had already started', 'has already started', 'will already start', 'already starts'], answer: 'had already started' },
    { level: 'B2', skill: 'Лексика', prompt: 'What does «sustainable» mean?', options: ['Able to continue without causing harm', 'Made for one person', 'Expensive to maintain', 'Ready to be replaced'], answer: 'Able to continue without causing harm' },
    { level: 'B2', skill: 'Грамматика', prompt: 'The new library ___ next month.', options: ['will open', 'will be opened', 'opened', 'has opening'], answer: 'will be opened' },
    { level: 'B2', skill: 'Лексика', prompt: 'Choose the closest meaning of «to outweigh».', options: ['To be more important than', 'To make something lighter', 'To measure a distance', 'To disagree politely'], answer: 'To be more important than' },
    { level: 'B2', skill: 'Чтение', passage: 'The city council considered replacing the old market with a car park. Residents argued that the market supported local businesses and reduced the need to travel elsewhere. After reviewing the proposal, the council agreed to renovate the building instead.', prompt: 'What did the council decide to do?', options: ['Build a car park', 'Close the market', 'Renovate the market', 'Move local businesses'], answer: 'Renovate the market' }
  ];

  function authPages() {
    return ['register', 'login', 'forgot', 'recovery-sent', 'new-password'];
  }

  function testPages() {
    return ['test-intro', 'test-question', 'test-result'];
  }

  function defaultPage() {
    const email = currentEmail();
    if (!email) return 'register';
    return savedResult(email) ? 'topics' : 'test-intro';
  }

  function getCurrentLevel(fallback) {
    const email = currentEmail();
    const savedLevel = email ? read('lingua-active-level:' + email, '') : read('lingua-active-level', '');
    if (levelOrder.includes(savedLevel)) return savedLevel;
    const result = savedResult();
    return result && levelOrder.includes(result.level) ? result.level : fallback || 'A2';
  }

  function authHeader() {
    return '<header class="auth-brandbar"><a class="brand auth-brand" href="#register" aria-label="Lingua"><span class="brand-mark">L</span><span class="brand-name">Lingua<span>.</span></span><span class="brand-caption">English learning</span></a></header>';
  }

  function field(label, id, type, placeholder, attributes) {
    return '<label class="auth-field" for="' + escape(id) + '"><span>' + escape(label) + '</span><input id="' + escape(id) + '" name="' + escape(id) + '" type="' + escape(type) + '" placeholder="' + escape(placeholder) + '" ' + (attributes || '') + '></label>';
  }

  function renderRegister() {
    return [
      '<div class="auth-page auth-register">', authHeader(),
        '<main class="auth-register-layout"><section class="auth-form-column"><div class="auth-form-intro"><h1>Создай аккаунт</h1><p>После регистрации пройди тест уровня и учись в своём темпе.</p></div>',
          '<form class="auth-form-card" id="registerForm" novalidate>',
            field('Электронная почта', 'email', 'email', 'you@example.com', 'autocomplete="email" required'),
            field('Пароль', 'password', 'password', 'Не менее 8 символов', 'autocomplete="new-password" minlength="8" required'),
            field('Повтор пароля', 'passwordConfirm', 'password', 'Повторите пароль', 'autocomplete="new-password" minlength="8" required'),
            '<p class="auth-form-message" role="alert" aria-live="polite"></p><button class="primary-button auth-submit" type="submit">Зарегистрироваться</button>',
            '<a class="auth-switch" href="#login">Уже есть аккаунт? Войти</a>',
          '</form></section>',
          '<aside class="auth-promo"><div class="auth-promo-copy"><span class="auth-eyebrow">ENGLISH FOR LIFE</span><h2>Английский для жизни.<br>Не только для тестов.</h2><p>Понимай, общайся и открывай новое.<br>В своём темпе — от первых слов до уверенных разговоров.</p></div>',
            '<img class="auth-illustration" src="assets/auth-illustration.png" alt="Двое друзей разговаривают на скамейке в парке">',
            '<div class="auth-feature-grid"><article><span>01</span><strong>Темы из жизни</strong><small>Учи то, что пригодится</small></article><article><span>02</span><strong>Разговорная практика</strong><small>Пробуй новые фразы</small></article><article><span>03</span><strong>От A1 до B2</strong><small>Твой путь к уверенности</small></article></div>',
          '</aside></main></div>'
    ].join('');
  }

  function renderLogin() {
    return [
      '<div class="auth-page">', authHeader(), '<main class="auth-centered"><section class="auth-centered-content"><h1>С возвращением</h1><p class="auth-subtitle">Войди, чтобы продолжить с того места, где остановился.</p>',
        '<form class="auth-form-card" id="loginForm" novalidate>',
          field('Электронная почта', 'email', 'email', 'anna@example.com', 'autocomplete="email" required'),
          field('Пароль', 'password', 'password', 'Введи пароль', 'autocomplete="current-password" required'),
          '<a class="auth-inline-link auth-forgot-link" href="#forgot">Забыли пароль?</a><p class="auth-form-message" role="alert" aria-live="polite"></p>',
          '<button class="primary-button auth-submit" type="submit">Войти</button><a class="auth-switch" href="#register">Нет аккаунта? Зарегистрироваться</a>',
        '</form></section></main></div>'
    ].join('');
  }

  function renderForgot() {
    return [
      '<div class="auth-page">', authHeader(), '<main class="auth-centered"><section class="auth-centered-content"><h1>Забыли пароль?</h1><p class="auth-subtitle">Восстановление доступа к Lingua</p>',
        '<form class="auth-form-card" id="forgotForm" novalidate>',
          field('Электронная почта', 'email', 'email', 'you@example.com', 'autocomplete="email" required'),
          '<p class="auth-help">Если аккаунт с этим email существует, на него придёт ссылка для сброса. Ссылка действует 1 час.</p><p class="auth-form-message" role="alert" aria-live="polite"></p>',
          '<button class="primary-button auth-submit" type="submit">Отправить письмо</button><a class="auth-switch auth-back-link" href="#login">← Вернуться ко входу</a>',
        '</form></section></main></div>'
    ].join('');
  }

  function renderRecoverySent() {
    const pending = read(resetKey, '');
    const email = String(pending && typeof pending === 'object' ? pending.email || '' : pending || '');
    return [
      '<div class="auth-page">', authHeader(), '<main class="auth-centered"><section class="auth-centered-content"><h1>Проверь почту</h1><p class="auth-subtitle">Восстановление доступа к Lingua</p>',
        '<div class="auth-form-card recovery-card"><div class="recovery-notice"><strong>Если аккаунт существует, письмо придёт на указанный email</strong><p>Проверь ', escape(email || 'указанную почту'), ', включая папку «Спам».</p></div>',
          '<p class="auth-help">Ссылка действует 1 час с момента запроса. Если письма нет, можно запросить новое.</p>',
          '<a class="primary-button auth-submit auth-button-link" href="#new-password">Создать новый пароль</a>',
          '<a class="auth-switch" href="#login">Вернуться ко входу</a><button class="auth-text-button" type="button" data-flow-action="resend-reset">Запросить письмо повторно</button>',
        '</div></section></main></div>'
    ].join('');
  }

  function renderNewPassword() {
    return [
      '<div class="auth-page">', authHeader(), '<main class="auth-centered"><section class="auth-centered-content"><h1>Новый пароль</h1><p class="auth-subtitle">Восстановление доступа к Lingua</p>',
        '<form class="auth-form-card" id="newPasswordForm" novalidate>',
          field('Новый пароль', 'newPassword', 'password', 'Не менее 8 символов', 'autocomplete="new-password" minlength="8" required'),
          '<p class="auth-help auth-password-hint">Минимум 8 символов</p>',
          field('Повтор пароля', 'passwordConfirm', 'password', 'Повторите пароль', 'autocomplete="new-password" minlength="8" required'),
          '<p class="auth-form-message" role="alert" aria-live="polite"></p><button class="primary-button auth-submit" type="submit">Сохранить новый пароль</button><a class="auth-switch auth-back-link" href="#login">← Вернуться ко входу</a>',
        '</form></section></main></div>'
    ].join('');
  }

  function renderAuth(route) {
    if (route.page === 'login') return renderLogin();
    if (route.page === 'forgot') return renderForgot();
    if (route.page === 'recovery-sent') return renderRecoverySent();
    if (route.page === 'new-password') return renderNewPassword();
    return renderRegister();
  }

  function getIntroState() {
    const state = getTestState();
    const answered = Math.min(Number(state.index || 0), questions.length);
    const currentQuestion = questions[Math.min(answered, questions.length - 1)];
    return { state: state, answered: answered, question: currentQuestion };
  }

  function retakeInfo() {
    const result = savedResult();
    if (!result || !result.finishedAt) return { available: true, daysLeft: 0 };
    const availableAt = new Date(result.finishedAt).getTime() + 7 * 24 * 60 * 60 * 1000;
    const left = Math.max(0, availableAt - Date.now());
    return { available: left === 0, daysLeft: Math.ceil(left / (24 * 60 * 60 * 1000)) };
  }

  function renderTestIntro() {
    const previousResult = savedResult();
    const retake = retakeInfo();
    if (previousResult && !retake.available) {
      const dayWord = retake.daysLeft === 1 ? 'день' : retake.daysLeft < 5 ? 'дня' : 'дней';
      return [
        '<section class="test-page-heading"><h1>Твой стартовый уровень — ' + escape(previousResult.level) + '</h1><p>Результат уже сохранён в профиле</p></section>',
        '<section class="test-result-card test-retake-card"><span class="test-result-badge">Тест завершён</span><div class="test-result-level">' + escape(previousResult.level) + '</div>',
        '<h2>' + escape(levelDescription(previousResult.level)) + '</h2><p class="test-result-guidance">Новый тест можно пройти через ' + retake.daysLeft + ' ' + dayWord + '. Текущий уровень останется в профиле.</p>',
        '<a class="primary-button test-wide-button" href="#topics">Перейти к темам</a></section>'
      ].join('');
    }
    const intro = getIntroState();
    const hasResume = intro.answered > 0 && !intro.state.completed;
    const currentBlock = intro.question ? intro.question.level : 'A1';
    const questionNumber = Math.min(intro.answered + 1, questions.length);
    return [
      '<section class="test-page-heading"><h1>Тест на уровень английского</h1><p>20 вопросов · A1–B2 · около 15 минут · без ограничения времени</p></section>',
      '<div class="test-intro-layout"><section class="test-info-card"><h2>Начни с короткого знакомства с языком</h2><p>Вопросы идут от простых к сложным. Выбирай один ответ или вводи пропущенное слово. Если не знаешь, так и отметь — это поможет выбрать подходящий старт.</p>',
        '<div class="test-stat-grid"><article><span>Вопросов</span><strong>20</strong><small>По 5 на каждый уровень</small></article><article><span>Обычно</span><strong>15 мин</strong><small>Жёсткого таймера нет</small></article></div>',
        '<h3>Что будет в каждом блоке</h3><p>2 вопроса на грамматику, 2 на лексику и 1 короткий текст. Каждый ответ сохраняется автоматически.</p>',
        hasResume ? '<button class="primary-button test-wide-button" type="button" data-flow-action="continue-test">Продолжить с вопроса ' + questionNumber + '</button><div class="saved-test-note"><strong>Найден незавершённый тест</strong><span>Сохранено ' + intro.answered + ' ответов из 20. Продолжи с вопроса ' + questionNumber + ' в блоке ' + escape(currentBlock) + '. Повторно отвечать не нужно.</span></div><button class="secondary-button test-wide-button" type="button" data-flow-action="restart-test">Начать тест заново</button>' :
          '<button class="primary-button test-wide-button" type="button" data-flow-action="start-test">Начать тест</button>',
      '</section>',
      '<aside class="test-intro-aside"><article class="test-info-card"><h2>Четыре уровня</h2><p class="level-sequence">A1 → A2 → B1 → B2</p><p>Пять вопросов в каждом блоке. Двигайся в своём темпе, без таймера.</p></article>',
        '<article class="test-info-card"><h2>Как определяется результат</h2><p>Уровень подтверждается при 3 из 5 верных. Учитывается самый высокий уровень в непрерывной цепочке подтверждённых блоков.</p><p>Если в блоке 0 или 1 верный ответ, тест завершится раньше. Минимальный старт — A1.</p></article>',
        '<div class="test-blue-note"><strong>Можно вернуться позже</strong><p>Ответы сохраняются после каждого вопроса. Выход из аккаунта не удалит незавершённый тест.</p></div>',
      '</aside></div>'
    ].join('');
  }

  function renderTestQuestion() {
    const state = getTestState();
    const index = Math.min(Number(state.index || 0), questions.length - 1);
    const question = questions[index];
    const draft = String(state.draft == null ? '' : state.draft);
    const progress = Math.round(index / questions.length * 100);
    const answerMarkup = question.options ? '<div class="test-options">' + question.options.map(function (option, optionIndex) {
      const checked = draft === option ? 'checked' : '';
      const letter = String.fromCharCode(65 + optionIndex);
      return '<label class="test-option ' + (checked ? 'is-selected' : '') + '"><input type="radio" name="entryAnswer" value="' + escape(option) + '" ' + checked + '><span class="test-option-letter">' + letter + '</span><span>' + escape(option) + '</span></label>';
    }).join('') + '</div>' : '<input class="test-gap-input" name="entryAnswer" type="text" autocomplete="off" placeholder="Введи пропущенное слово..." value="' + escape(draft) + '">';
    return [
      '<section class="test-page-heading"><h1>Тест на уровень английского</h1><p>20 вопросов · A1–B2 · около 15 минут · без ограничения времени</p></section>',
      '<form class="test-question-card" id="entryQuestionForm" novalidate>',
        '<div class="test-question-meta"><span class="test-question-tag">' + escape(question.level) + ' · ' + escape(question.skill) + '</span><span class="test-question-number">Вопрос ' + (index + 1) + ' / ' + questions.length + '</span></div>',
        '<div class="test-progress-copy">Пройдено ' + index + ' из ' + questions.length + ' вопросов · ' + progress + '%</div><div class="test-progress-track"><span style="width:' + progress + '%"></span></div>',
        question.passage ? '<div class="test-reading-passage">' + escape(question.passage) + '</div>' : '',
        '<h2 class="test-question-prompt">' + escape(question.prompt) + '</h2><p class="test-question-hint">Один правильный ответ. Если не уверена, выбери «Не знаю».</p>',
        answerMarkup,'<p class="auth-form-message test-form-message" role="alert" aria-live="polite"></p>',
        '<div class="test-question-actions"><button class="secondary-button test-unknown-button" type="button" data-flow-action="unknown-answer">Не знаю</button><button class="primary-button test-next-button" type="submit">Сохранить и далее <span>→</span></button></div>',
        '<p class="test-footnote">«Не знаю» считается неверным ответом. После ответа откроется следующий вопрос.</p>',
      '</form>'
    ].join('');
  }

  function blockScores(state) {
    const scores = {};
    levelOrder.forEach(function (level, blockIndex) {
      const start = blockIndex * 5;
      const end = Math.min(start + 5, Number(state.index || 0));
      if (end <= start) return;
      let correct = 0;
      for (let i = start; i < end; i += 1) {
        if (normalize(state.answers[i]) === normalize(questions[i].answer)) correct += 1;
      }
      scores[level] = { correct: correct, total: end - start };
    });
    return scores;
  }

  function computedLevel(scores) {
    let result = 'A1';
    for (const level of levelOrder) {
      const block = scores[level];
      if (!block || block.correct < 3) break;
      result = level;
    }
    return result;
  }

  function levelDescription(level) {
    const text = {
      A1: 'Ты начинаешь знакомиться с английским и можешь освоить простые фразы.',
      A2: 'Ты можешь общаться в простых повседневных ситуациях.',
      B1: 'Ты можешь поддержать разговор на знакомые темы и рассказать о своём опыте.',
      B2: 'Ты уверенно обсуждаешь разные темы и понимаешь сложные тексты.'
    };
    return text[level] || text.A1;
  }

  function renderTestResult() {
    const result = savedResult();
    if (!result) return renderTestIntro();
    const scoreRows = levelOrder.map(function (level) {
      const block = result.scores[level];
      if (!block) return '<div class="test-score-row"><span>' + level + ' · Не проходили</span><span>—</span></div>';
      return '<div class="test-score-row"><span>' + level + ' · ' + block.correct + ' / 5 · ' + (block.correct >= 3 ? 'Подтверждён' : 'Не подтверждён') + '</span><span>' + (block.correct >= 3 ? '✓' : '·') + '</span></div>';
    }).join('');
    return [
      '<section class="test-page-heading"><h1>Твой стартовый уровень — ' + escape(result.level) + '</h1><p>' + escape(new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(result.finishedAt))) + ' · Ответы сохранены в профиле</p></section>',
      '<section class="test-result-card"><span class="test-result-badge">Тест завершён</span><div class="test-result-level">' + escape(result.level) + '</div>',
        '<h2>' + escape(levelDescription(result.level)) + '</h2><p class="test-result-guidance">' + escape(result.level === 'A1' ? 'Начни с тем A1, чтобы освоить основы английского.' : 'Начни с тем ' + result.level + ', чтобы увереннее говорить в повседневных ситуациях.') + '</p>',
        '<div class="test-result-stats"><article><span>Верных ответов</span><strong>' + result.correct + ' / ' + result.answered + '</strong></article><article><span>Старт</span><strong>' + escape(result.level) + '</strong><small>Самый высокий подтверждённый блок</small></article></div>',
        '<div class="test-score-list">' + scoreRows + '</div>',
        '<a class="primary-button test-wide-button" href="#topics" data-flow-action="begin-learning">Начать обучение</a>',
        '<p class="test-footnote">Повторный тест будет доступен через 7 дней. Более низкий результат не снизит текущий уровень.</p>',
      '</section>'
    ].join('');
  }

  function renderTest(route) {
    if (route.page === 'test-question' && getTestState().completed) return renderTestResult();
    if (route.page === 'test-question') return renderTestQuestion();
    if (route.page === 'test-result') return renderTestResult();
    return renderTestIntro();
  }

  function showMessage(form, message) {
    const target = form.querySelector('.auth-form-message');
    if (target) target.textContent = message;
  }

  function saltValue() {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes).map(function (byte) { return byte.toString(16).padStart(2, '0'); }).join('');
  }

  async function passwordHash(password, salt) {
    const bytes = new TextEncoder().encode(String(salt) + ':' + String(password));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest)).map(function (byte) { return byte.toString(16).padStart(2, '0'); }).join('');
  }

  function validEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  async function register(form) {
    const email = String(form.elements.email.value || '').trim().toLowerCase();
    const password = String(form.elements.password.value || '');
    const confirmation = String(form.elements.passwordConfirm.value || '');
    if (!validEmail(email)) return showMessage(form, 'Проверь адрес электронной почты.');
    if (password.length < 8) return showMessage(form, 'Пароль должен содержать не менее 8 символов.');
    if (password !== confirmation) return showMessage(form, 'Пароли не совпадают.');
    const allUsers = users();
    if (allUsers[email]) return showMessage(form, 'Аккаунт с этой почтой уже есть. Войди в него.');
    const salt = saltValue();
    allUsers[email] = { salt: salt, passwordHash: await passwordHash(password, salt), createdAt: new Date().toISOString() };
    if (!write(usersKey, allUsers)) return showMessage(form, 'Не удалось сохранить аккаунт. Попробуй ещё раз.');
    write(userKey, email);
    window.location.hash = '#test-intro';
  }

  async function login(form) {
    const email = String(form.elements.email.value || '').trim().toLowerCase();
    const password = String(form.elements.password.value || '');
    const user = users()[email];
    if (!validEmail(email) || !user || await passwordHash(password, user.salt) !== user.passwordHash) {
      return showMessage(form, 'Не получилось войти. Проверь почту и пароль.');
    }
    write(userKey, email);
    window.location.hash = savedResult(email) ? '#topics' : '#test-intro';
  }

  function requestReset(form) {
    const email = String(form.elements.email.value || '').trim().toLowerCase();
    if (!validEmail(email)) return showMessage(form, 'Проверь адрес электронной почты.');
    write(resetKey, { email: email, requestedAt: new Date().toISOString() });
    window.location.hash = '#recovery-sent';
  }

  async function changePassword(form) {
    const pending = read(resetKey, '');
    const pendingEmail = pending && typeof pending === 'object' ? pending.email : pending;
    const email = String(pendingEmail || currentEmail()).toLowerCase();
    const password = String(form.elements.newPassword.value || '');
    const confirmation = String(form.elements.passwordConfirm.value || '');
    if (password.length < 8) return showMessage(form, 'Пароль должен содержать не менее 8 символов.');
    if (password !== confirmation) return showMessage(form, 'Пароли не совпадают.');
    if (pending && typeof pending === 'object' && pending.requestedAt && Date.now() - new Date(pending.requestedAt).getTime() > 60 * 60 * 1000) {
      localStorage.removeItem(resetKey);
      window.location.hash = '#forgot';
      return;
    }
    const allUsers = users();
    if (!email || !allUsers[email]) return showMessage(form, 'Не удалось найти аккаунт. Проверь адрес и попробуй снова.');
    const salt = saltValue();
    allUsers[email] = Object.assign({}, allUsers[email], { salt: salt, passwordHash: await passwordHash(password, salt) });
    write(usersKey, allUsers);
    localStorage.removeItem(resetKey);
    if (currentEmail() === email && savedResult(email)) window.location.hash = '#topics';
    else window.location.hash = '#login';
  }

  function startTest(restart) {
    const email = currentEmail();
    if (!email) {
      window.location.hash = '#register';
      return;
    }
    if (savedResult(email) && !retakeInfo().available) {
      window.location.hash = '#test-intro';
      return;
    }
    if (restart) {
      const all = tests();
      all[email] = { index: 0, answers: [], draft: '', completed: false, earlyEnd: false };
      write(testsKey, all);
    } else if (getTestState(email).completed) {
      const all = tests();
      all[email] = { index: 0, answers: [], draft: '', completed: false, earlyEnd: false };
      write(testsKey, all);
    }
    window.location.hash = '#test-question';
  }

  function showNextQuestion() {
    if (window.location.hash === '#test-question') {
      const view = document.querySelector('#view');
      if (view) view.innerHTML = renderTestQuestion();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.location.hash = '#test-question';
  }

  function finishTest(state) {
    const scores = blockScores(state);
    const attemptLevel = computedLevel(scores);
    const previousResult = savedResult();
    const previousLevelIndex = Math.max(
      previousResult ? levelOrder.indexOf(previousResult.level) : -1,
      levelOrder.indexOf(getCurrentLevel(previousResult ? previousResult.level : 'A1'))
    );
    const currentLevel = levelOrder[previousLevelIndex] || 'A1';
    const level = previousLevelIndex > levelOrder.indexOf(attemptLevel) ? currentLevel : attemptLevel;
    let correct = 0;
    let answered = 0;
    Object.keys(scores).forEach(function (key) {
      correct += scores[key].correct;
      answered += scores[key].total;
    });
    const result = { level: level, attemptLevel: attemptLevel, scores: scores, correct: correct, answered: answered, finishedAt: new Date().toISOString(), earlyEnd: !!state.earlyEnd };
    const all = results();
    all[currentEmail()] = result;
    write(resultsKey, all);
    const testAll = tests();
    state.completed = true;
    testAll[currentEmail()] = state;
    write(testsKey, testAll);
    write('lingua-active-level:' + currentEmail(), level);
    write('lingua-active-level', level);
    window.location.hash = '#test-result';
  }

  function submitAnswer(form) {
    const state = getTestState();
    const index = Number(state.index || 0);
    if (index >= questions.length) {
      finishTest(state);
      return;
    }
    const selected = form.querySelector('input[name="entryAnswer"]:checked');
    const textInput = form.querySelector('input[name="entryAnswer"]:not([type="radio"])');
    const question = questions[index];
    const answer = question.options ? (selected ? selected.value : '') : (textInput ? textInput.value.trim() : '');
    if (!answer) {
      showMessage(form, 'Выбери ответ или нажми «Не знаю».');
      return;
    }
    state.answers[index] = answer;
    state.draft = '';
    state.index = index + 1;
    saveTestState(currentEmail(), state);
    const blockEnd = state.index % 5 === 0;
    if (blockEnd) {
      const scores = blockScores(state);
      const block = scores[question.level];
      if (block && block.correct <= 1 && state.index < questions.length) {
        state.earlyEnd = true;
        finishTest(state);
        return;
      }
    }
    if (state.index >= questions.length) {
      finishTest(state);
      return;
    }
    showNextQuestion();
  }

  function answerUnknown() {
    const state = getTestState();
    const index = Number(state.index || 0);
    if (index >= questions.length) return finishTest(state);
    state.answers[index] = null;
    state.draft = '';
    state.index = index + 1;
    saveTestState(currentEmail(), state);
    if (state.index % 5 === 0) {
      const block = blockScores(state)[questions[index].level];
      if (block && block.correct <= 1 && state.index < questions.length) {
        state.earlyEnd = true;
        return finishTest(state);
      }
    }
    if (state.index >= questions.length) return finishTest(state);
    showNextQuestion();
  }

  function handleSubmit(event) {
    const form = event.target;
    if (form.id === 'registerForm') {
      event.preventDefault();
      register(form);
      return true;
    }
    if (form.id === 'loginForm') {
      event.preventDefault();
      login(form);
      return true;
    }
    if (form.id === 'forgotForm') {
      event.preventDefault();
      requestReset(form);
      return true;
    }
    if (form.id === 'newPasswordForm') {
      event.preventDefault();
      changePassword(form);
      return true;
    }
    if (form.id === 'entryQuestionForm') {
      event.preventDefault();
      submitAnswer(form);
      return true;
    }
    return false;
  }

  function handleChange(event) {
    if (event.target.name !== 'entryAnswer') return;
    const state = getTestState();
    state.draft = event.target.value;
    saveTestState(currentEmail(), state);
    document.querySelectorAll('.test-option').forEach(function (label) {
      const input = label.querySelector('input');
      label.classList.toggle('is-selected', !!(input && input.checked));
    });
  }

  function handleInput(event) {
    if (event.target.name !== 'entryAnswer' || event.target.type === 'radio') return false;
    const state = getTestState();
    state.draft = event.target.value;
    saveTestState(currentEmail(), state);
    return true;
  }

  function handleClick(action) {
    const name = action.dataset.flowAction;
    if (!name) return false;
    if (name === 'logout') {
      localStorage.removeItem(userKey);
      window.location.hash = '#login';
    } else if (name === 'change-account-password') {
      localStorage.removeItem(resetKey);
    } else if (name === 'toggle-account') {
      const menu = document.querySelector('#accountMenu');
      if (menu) {
        menu.hidden = !menu.hidden;
        action.setAttribute('aria-expanded', String(!menu.hidden));
      }
    } else if (name === 'resend-reset') {
      window.location.hash = '#forgot';
    } else if (name === 'start-test') {
      startTest(false);
    } else if (name === 'continue-test') {
      window.location.hash = '#test-question';
    } else if (name === 'restart-test') {
      startTest(true);
    } else if (name === 'unknown-answer') {
      answerUnknown();
    } else if (name === 'begin-learning') {
      const result = savedResult();
      if (result) {
        write('lingua-active-level:' + currentEmail(), result.level);
        write('lingua-active-level', result.level);
      }
      window.location.hash = '#topics';
    }
    return true;
  }

  function accessAllowed(page) {
    const email = currentEmail();
    if (!email) return false;
    if (testPages().includes(page)) return true;
    if (authPages().includes(page)) return true;
    return !!savedResult(email);
  }

  window.LinguaFlows = {
    authPages: authPages,
    testPages: testPages,
    defaultPage: defaultPage,
    currentEmail: currentEmail,
    currentLevel: getCurrentLevel,
    accountName: accountName,
    saveAccountName: saveAccountName,
    savedResult: savedResult,
    accessAllowed: accessAllowed,
    renderAuth: renderAuth,
    renderTest: renderTest,
    handleSubmit: handleSubmit,
    handleChange: handleChange,
    handleInput: handleInput,
    handleClick: handleClick
  };
}());
