export const orders = [
  { id: 'bread', name: 'Батон', price: 120, paid: 200, line: 'Один батон, пожалуйста. Только посвежее.' },
  { id: 'milk', name: 'Молоко', price: 235, paid: 500, line: 'Молоко осталось? Успела, значит.' },
  { id: 'fruit', name: 'Мандарины', price: 450, paid: 500, line: 'Мандарины. Самые яркие. Дети ждут.' },
];
export const coins = [50, 20, 10, 5, 2, 1, 100, 200];
export const family = {
  wife: ['Жена', 'Напомни мне утром про список.', 'Разбуди пораньше. Схожу сам.'],
  daughter: ['Дочка', 'Смотри, я повесила звезду сама!', 'Из нашего окна теперь видно весь Минск.'],
  son: ['Сын', 'Пап, а почему у тебя в кармане звенит?', 'Пусто ведь… Слышишь? Опять.'],
};
export const groceries = ['Мандарины', 'Горошек', 'Яйца', 'Майонез', 'Хлеб, если останется'];
export const note = 'Мандарины, горошек, яйца, майонез. И хлеб, если останется.';
export const money = n => `${Math.floor(n / 100)},${String(n % 100).padStart(2, '0')} BYN`;
export const total = list => list.reduce((a, b) => a + b, 0);
export function checkChange(price, paid, list) {
  if (![price, paid].every(n => Number.isSafeInteger(n) && n >= 0) || paid < price) return 'Недостаточно денег';
  if (!list.every(n => coins.includes(n))) return 'Нет такого номинала';
  const delta = paid - price - total(list);
  if (delta === 0) return '';
  return `${delta < 0 ? 'Лишние' : 'Не хватает'} ${money(Math.abs(delta))}`;
}

function step(zone, target, title, effects = [], line = '', item = '') {
  return { checkpoint: `${zone}.${target}`, zone, target, title, effects, line, item };
}
function saleSteps(order, i) {
  const name = order.name;
  return [
    step('stall', order.id, `Взять с полки: ${name} · ${money(order.price)}`, ['paper']),
    step('stall', 'tray', `Передать через лоток: ${name}`, ['paper'], '', name),
    step('stall', 'pay', `Принять ${money(order.paid)}`, ['coin']),
    step('stall', 'cash', `Выдать сдачу за товар «${name}»`, i === 2 ? ['roll'] : ['coin'],
      i === 2 ? 'Под прилавком что-то катится. Но лоток пуст.' : orders[i + 1].line, money(order.paid)),
  ].map(s => ({ ...s, order: i, checkpoint: `${s.checkpoint}.${i}` }));
}
const steps = [
  [step('stall', 'hatch', 'Поднять створку', ['hinge'], orders[0].line), ...orders.flatMap(saleSteps),
    step('stall', 'close', 'Опустить створку', ['hinge']), step('stall', 'light', 'Выключить свет у кассы', ['click'])],
  [step('yard', 'door', 'Дойти до подъезда под фонарём', ['hinge']),
    step('home', 'family', 'Поговорить с семьёй'), step('home', 'bed', 'Лечь спать', ['breath'], 'Сорок седьмая. Мы же дома…'),
    step('stairs', 'first', 'Открыть дверь № 47', ['hinge'], 'Опять наш этаж?'),
    step('landing', 'second', 'Снова открыть дверь № 47', ['hinge', 'dream']),
    step('night', 'ghost', 'Заглянуть в окошко', ['hinge', 'breath']),
    step('night', 'wake', 'Проснуться', ['breath'], 'Майка насквозь. Воды бы.')],
  [step('kitchen', 'glass', 'Взять стакан на кухне', ['click']),
    step('kitchen', 'tap', 'Открыть кран', ['water'], '', 'Пустой стакан'),
    step('kitchen', 'fill', 'Наполнить стакан', ['water'], '', 'Пустой стакан'),
    step('kitchen', 'drink', 'Выпить воду', ['sip', 'rustle'], 'За рамой кто-то есть…', 'Стакан с водой'),
    step('kitchen', 'window', 'Посмотреть в окно над мойкой', ['rustle'], 'Две тени. И ни одного следа.'),
    step('kitchen', 'bed', 'Вернуться в постель', ['breath'], 'Жена: Вот список. Только не потеряй.'),
    step('morning', 'note', 'Взять записку у жены', ['paper'], note),
    step('morning', 'end', 'Утро 30 декабря', [], '', 'Записка жены')],
].flatMap((chapter, index) => chapter.map(s => ({ ...s, chapter: index + 1 })));
const at = point => steps.findIndex(s => s.checkpoint === point);
export const current = state => steps[at(state.checkpoint)];
const firstIndex = chapter => steps.findIndex(s => s.chapter === chapter);
const relatives = Object.keys(family);
export const missing = state => relatives.filter(key => !state.people.includes(key));

// В сохранении только один источник истины: позиция в истории и два незавершённых действия.
function project(start, index, talked = [], change = []) {
  const s = steps[index];
  const done = steps.slice(firstIndex(start), index);
  const people = done.some(d => d.target === 'family') ? relatives.slice() : talked;
  const order = orders[s.order];
  return {
    version: 1, start, chapter: s.chapter, checkpoint: s.checkpoint, people,
    inventory: s.item ? [s.item] : [],
    goals: [...done.map(d => d.checkpoint), ...people.map(p => `talk.${p}`)],
    events: done.some(d => d.target === 'window') ? ['shadows'] : [],
    sale: order ? { index: s.order, stage: s.target, paid: s.target === 'cash' ? order.paid : 0, coins: change } : null,
    finished: s.target === 'end',
  };
}
export function begin(chapter) {
  const first = firstIndex(chapter);
  if (first < 0) throw new RangeError('Глава пока недоступна');
  return project(chapter, first);
}
export function valid(s) {
  if (!s || s.version !== 1 || ![1, 2, 3].includes(s.start)) return false;
  const point = current(s);
  if (!point || point.chapter < s.start) return false;
  const people = point.target === 'family' ? s.people : [];
  if (!Array.isArray(people) || people.length >= relatives.length || new Set(people).size !== people.length ||
      !people.every(p => relatives.includes(p))) return false;
  const change = point.target === 'cash' ? s.sale?.coins : [];
  if (!Array.isArray(change) || change.length > 500 || !change.every(c => coins.includes(c))) return false;
  return JSON.stringify(project(s.start, at(s.checkpoint), people, change)) === JSON.stringify(s);
}
function reject(hint) { return { kind: 'reject', hint }; }
function accept(next, effects = [], line = '') { return { kind: 'accept', next, effects, line }; }
function talk(state, target) {
  if (target === 'bed') return reject(`Сначала поговорить: ${missing(state).map(p => family[p][0]).join(', ')}`);
  if (!relatives.includes(target)) return reject('Подойдите ближе к семье');
  if (state.people.includes(target)) return reject('Уже поговорили');
  const people = [...state.people, target];
  const index = at(state.checkpoint);
  const next = people.length === relatives.length ? project(state.start, index + 1) : project(state.start, index, people);
  const [name, line, reply] = family[target];
  return accept(next, ['talk'], `${name}: ${line}\nЯ: ${reply}`);
}
function count(state, action) {
  const { index, paid, coins: list } = state.sale;
  if (action.order !== index) return reject('Это другой заказ');
  const next = changed => accept(project(state.start, at(state.checkpoint), [], changed), ['coin']);
  if (action.target === 'undo') return list.length ? next(list.slice(0, -1)) : reject('Лоток пуст');
  if (action.target === 'add') {
    if (!coins.includes(action.coin) || list.length >= 500) return reject('Нельзя добавить монету');
    return next([...list, action.coin]);
  }
  if (action.target !== 'confirm') return reject('Сначала выдайте сдачу');
  const error = checkChange(orders[index].price, paid, list);
  return error ? reject(error) : advance(state);
}
function advance(state) {
  const point = current(state);
  return accept(project(state.start, at(state.checkpoint) + 1), point.effects, point.line);
}
export function act(state, action) {
  if (!valid(state) || state.finished) return reject('История недоступна');
  const s = current(state);
  if (s.target === 'family') return talk(state, action.target);
  if (s.target === 'cash') return count(state, action);
  if (action.target !== s.target) return reject(orders.some(o => o.id === action.target) ? 'Не тот товар. Оставлю на полке.' : s.title);
  return advance(state);
}
