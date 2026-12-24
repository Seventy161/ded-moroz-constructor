import {buildPlan, clock, defaults, normalize, GIFT_ALERT, MAIN, LIMIT} from './model.js';
import {maps, repertoire, selectRiddles, winter, quizCue} from './repertoire.js';

const byId = id => document.getElementById(id);
const storageKey = 'ded-moroz-constructor:settings';
let settings = defaults();
try {
  settings = normalize(JSON.parse(localStorage.getItem(storageKey)) ?? {});
} catch {}
let plan;
let visit = null;
let interval;

function node(tag, content, className) {
  const element = document.createElement(tag);
  if (content) element.textContent = content;
  if (className) element.className = className;
  return element;
}

function renderOptions() {
  byId('count').value = settings.count;
  byId('room').value = settings.room;
  byId('riddleMode').value = settings.riddleMode;
  for (const id of ['parents','poems','phrases','answers','rope','otters']) byId(id).checked = settings[id];
  byId('ages').replaceChildren(...settings.ages.map((age, index) => {
    const label = node('label', 'Возраст ребёнка '+(index+1));
    const input = node('select');
    input.dataset.age = index;
    for (let year = 0; year <= 17; year++) {
      const suffix = year === 1 ? ' год' : year >= 2 && year <= 4 ? ' года' : ' лет';
      input.add(new Option(year === 0 ? 'До года' : year+suffix, year));
    }
    input.value = age;
    label.append(input);
    return label;
  }));
}

function stageCard(stage, tag, displayTime) {
  const card = node(tag, null, 'stage');
  card.dataset.id = stage.id;
  const meta = displayTime
    ? clock(stage.start)+' · '+clock(stage.seconds)+' · '+stage.role
    : stage.role;
  card.append(node('p',meta,'meta'),node('h3',stage.title),node('p',stage.action));
  if (settings.phrases) {
    for (const cue of stage.cues) {
      const quote = node('blockquote');
      quote.append(node('b',cue.speaker),document.createTextNode('«'+cue.text+'»'));
      card.append(quote);
    }
  }
  for (const key of stage.cards ?? []) card.append(materialCard(key, true));
  return card;
}

function getProps() {
  return [...new Set(plan.flatMap(stage => stage.props))];
}

const riddleKit = {
  short: 'Красные круги — 6 дисков.',
  medium: 'Красные круги и синие треугольники — 10 дисков.',
  full: 'Все 15 дисков, включая диски без знака.',
};

const riddleKitHint = node('p', null, 'meta');
riddleKitHint.setAttribute('aria-live', 'polite');
byId('riddleMode').closest('label').after(riddleKitHint);

function riddleKitText() {
  return riddleKit[settings.riddleMode] ?? riddleKit.short;
}

function updatePlan() {
  riddleKitHint.textContent = 'Для печатного комплекта. ' + riddleKitText() + ' Две вступительные карточки уже входят в это число.';
  plan = buildPlan(settings);
  byId('stages').replaceChildren(...plan.map(stage => stageCard(stage,'li',true)));
  byId('props').replaceChildren(...getProps().map(prop => node('li',prop)));
  byId('materials').replaceChildren(...['winter','riddles',...Object.keys(repertoire)].map(key => materialCard(key, false)));
  try { localStorage.setItem(storageKey,JSON.stringify(settings)); } catch {}
}

function feedback(message) {
  const status = byId('feedback');
  status.textContent = message;
  status.hidden = !message;
}

byId('options').addEventListener('change', event => {
  const input = event.target;
  if (input.dataset.age !== undefined) settings.ages[Number(input.dataset.age)] = Number(input.value);
  else if (input.id === 'count') {
    settings = normalize({...settings,count:Number(input.value)});
    renderOptions();
  } else settings[input.id] = input.type === 'checkbox' ? input.checked : input.value;
  feedback('');
  updatePlan();
});

byId('reset').addEventListener('click', () => {
  settings = defaults();
  renderOptions();
  updatePlan();
  feedback('Настройки сброшены для следующей семьи.');
});

function scriptText() {
  const sections = plan.map(stage => [
    clock(stage.start)+' · '+clock(stage.seconds)+' — '+stage.title+' ('+stage.role+')',
    stage.action,
    ...(settings.phrases ? stage.cues.map(cue => cue.speaker+' — «'+cue.text+'»') : [])
  ].join('\n'));
  return ['Визит Деда Мороза и Снегурочки','13 минут + 2 минуты резерва',
    ...sections,'Реквизит\n'+getProps().map(prop => '• '+prop).join('\n')].join('\n\n');
}

byId('copy').addEventListener('click', async () => {
  const text = scriptText();
  try {
    await navigator.clipboard.writeText(text);
    feedback('Сценарий скопирован.');
  } catch {
    const field = node('textarea',null,'copy-field');
    field.value = text;
    field.readOnly = true;
    byId('feedback').replaceChildren(document.createTextNode('Выделите и скопируйте сценарий вручную. '),field);
    byId('feedback').hidden = false;
    field.focus();
    field.select();
  }
});

function tick() {
  if (!visit) return;
  const elapsed = Math.max(0, Math.floor((Date.now() - visit.started) / 1000));
  const stage = plan[visit.index];
  byId('elapsed').textContent = clock(elapsed);
  byId('remaining').textContent = clock(Math.max(0,LIMIT-elapsed));
  const stageElapsed = Math.max(0, Math.floor((Date.now() - visit.stageStarted) / 1000));
  byId('stage-time').textContent = 'По плану на этап осталось '+clock(Math.max(0,stage.seconds-stageElapsed));
  const alerts = [];
  if (elapsed >= LIMIT) alerts.push('15 минут. Время визита истекло.');
  else if (elapsed >= MAIN) alerts.push('13 минут. Основная программа завершена по времени.');
  if (elapsed >= GIFT_ALERT && !visit.giftsDone && elapsed < LIMIT) alerts.push('Пора вручать подарки.');
  const message = alerts.join(' ');
  if (byId('alert').textContent !== message) byId('alert').textContent = message;
  byId('live').classList.toggle('expired',elapsed >= LIMIT);
  byId('next').disabled = elapsed >= LIMIT;
  if (elapsed >= LIMIT) clearInterval(interval);
}

function showCurrent() {
  const stage = plan[visit.index];
  const remaining = node('p',null,'meta');
  remaining.id = 'stage-time';
  byId('current').replaceChildren(remaining,stageCard(stage,'article',false));
  byId('gifts-done').hidden = stage.id !== 'gifts' || visit.giftsDone;
  byId('next').hidden = stage.id === 'farewell';
  tick();
}

function setVisitView(active) {
  byId('live').hidden = !active;
  byId('options').querySelectorAll('input,select').forEach(input => {input.disabled = active;});
  for (const id of ['settings','stages','planning','reference','maps']) byId(id).hidden = active;
  byId('script-heading').closest('section').hidden = active;
  byId('props').closest('section').hidden = active;
}

byId('start').addEventListener('click', () => {
  const now = Date.now();
  visit = {started:now,stageStarted:now,index:0,giftsDone:false};
  feedback('');
  setVisitView(true);
  showCurrent();
  byId('live').scrollIntoView({block:'start'});
  byId('next').focus({preventScroll:true});
  interval = setInterval(tick,250);
});

byId('next').addEventListener('click', () => {
  if (!visit || visit.index >= 6 || Date.now()-visit.started >= LIMIT*1000) return;
  if (plan[visit.index].id === 'gifts') visit.giftsDone = true;
  visit.index++;
  visit.stageStarted = Date.now();
  showCurrent();
  if (byId('next').hidden) byId('finish').focus();
});

byId('gifts-done').addEventListener('click', () => {
  visit.giftsDone = true;
  byId('gifts-done').hidden = true;
  tick();
  (byId('next').disabled ? byId('finish') : byId('next')).focus();
});

byId('finish').addEventListener('click', () => {
  const elapsed = Math.max(0,Math.floor((Date.now()-visit.started)/1000));
  clearInterval(interval);
  visit = null;
  setVisitView(false);
  feedback('Визит завершён за '+clock(elapsed)+'.');
  byId('reset').focus();
});

document.addEventListener('visibilitychange',tick);

for (let count = 1; count <= 6; count++) byId('count').add(new Option(count,count));
renderOptions();
updatePlan();

function disclosure(title) {
  const details = node('details');
  details.append(node('summary',title));
  return details;
}

function materialCard(key, inStage) {
  if (key === 'winter' || key === 'riddles') {
    const details = disclosure(key === 'winter' ? 'Загадка про зиму' : 'Загадки-обманки');
    if (key === 'riddles') {
      details.append(node('p', 'Диски для этапа. ' + riddleKitText()));
      if (!inStage && settings.phrases) details.append(node('p','«'+quizCue+'»'));
      details.append(node('p','Не предупреждать детей о подвохе.'));
    }
    const items = key === 'winter' ? [winter] : selectRiddles(settings.riddleMode);
    const list = node('ol');
    for (const [question, answer, decoy] of items) {
      const row = node('li');
      row.append(node('p',question));
      if (settings.answers) row.append(node('p','Ответ: '+answer+'.'));
      row.append(node('p','Обманка: '+decoy+'.'));
      list.append(row);
    }
    details.append(list);
    return details;
  }
  const [title, raw] = repertoire[key];
  let body = settings.phrases || !inStage ? raw : raw.replace(/«[^»]+»[.]?/g,'').trim();
  if (inStage && key === 'contest' && !settings.otters) {
    body = body.split('Скороговорка про выдр используется')[0].trim();
    if (settings.phrases) body += '\n\n«Теперь я понимаю, в кого у вас такие талантливые дети! Давайте поаплодируем нашим родителям!»';
  }
  if (inStage && key === 'gifts' && !settings.poems) body = body.replace('Дед Мороз слушает подготовленные стихотворения и вручает подарки.','Дед Мороз вручает подарки.');
  const details = disclosure(title);
  details.append(node('p',body));
  return details;
}

for (const [title, body] of maps) {
  const details = disclosure(title);
  details.append(node('p',body));
  byId('map-list').append(details);
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => {byId('offline').textContent = 'Готово к работе без интернета.';})
    .catch(() => {byId('offline').textContent = 'Офлайн-режим недоступен.';});
}
