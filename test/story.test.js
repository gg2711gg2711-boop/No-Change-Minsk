import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { BoxGeometry, Mesh, PerspectiveCamera } from 'three';
import { act, begin, current, orders, checkChange, valid, groceries, money } from '../core/story.js';
import { decode, recover, webStore } from '../core/save.js';
import { fileStore } from '../storage.js';
import { move, aim } from '../core/input.js';

function run(state, ...actions) {
  for (const action of actions) {
    const result = act(state, typeof action === 'string' ? {target: action} : action);
    assert.equal(result.kind, 'accept', `${state.checkpoint}: ${result.hint}`);
    state = result.next;
    assert.ok(valid(state));
    assert.deepEqual(decode(JSON.stringify(state)), state);
  }
  return state;
}
const reject = (state, target) => assert.equal(act(state, { target }).kind, 'reject');
const add = (coin, order = 0) => ({ target: 'add', order, coin });
const confirm = order => ({ target: 'confirm', order });
const cash = () => run(begin(1), 'hatch', 'bread', 'tray', 'pay');

test('Сдача в целых копейках: недоплата, точная сумма, другие комбинации', () => {
  assert.deepEqual(orders.map(o => o.paid - o.price), [80, 265, 50]);
  assert.equal(money(105), '1,05 BYN');
  assert.equal(checkChange(100, 100, []), '');
  assert.equal(checkChange(120, 200, [20, 20, 20, 20]), '');
  assert.equal(checkChange(235, 500, [100, 100, 50, 10, 5]), '');
  assert.ok(checkChange(120, 119, []));
  assert.ok(checkChange(450, 500, [50, 1]));
  assert.ok(checkChange(120, 200, [80]));
});
test('Три продажи: ошибки не списывают заказ, подтверждение нельзя повторить', () => {
  let state = run(begin(1), 'hatch');
  for (const wrong of ['milk', 'light', 'close', 'pay', 'tray']) reject(state, wrong);
  const sets = [[50, 20, 10], [200, 50, 10, 5], [50]];
  for (const [i, order] of orders.entries()) {
    state = run(state, order.id, 'tray', 'pay', ...sets[i].map(c => add(c, i)), add(1, i));
    assert.equal(act(state, confirm(i)).kind, 'reject');
    state = run(state, { target: 'undo', order: i });
    assert.equal(act(state, confirm(i - 1)).kind, 'reject');
    state = run(state, confirm(i));
    assert.equal(act(state, confirm(i)).kind, 'reject');
  }
  assert.equal(run(state, 'close', 'light').chapter, 2);
});
for (const first of ['son', 'wife', 'daughter']) {
  for (const second of ['son', 'wife', 'daughter'].filter(p => p !== first)) {
    test(`Семья: ${first}, ${second}, третий разговор и сон`, () => {
      const state = run(begin(2), 'door', first, second);
      reject(state, first);
      reject(state, 'bed');
      const third = ['wife', 'son', 'daughter'].find(p => !state.people.includes(p));
      const night = run(state, third, 'bed', 'first', 'second');
      reject(night, 'wake');
      assert.equal(run(night, 'ghost', 'wake').chapter, 3);
    });
  }
}
test('Тени обязательны, финал остаётся в третьей главе', () => {
  const empty = run(begin(3), 'glass');
  reject(empty, 'drink');
  const full = run(empty, 'tap', 'fill');
  assert.deepEqual(full.inventory, ['Стакан с водой']);
  const thirsty = run(full, 'drink');
  reject(thirsty, 'bed');
  const end = run(thirsty, 'window', 'bed', 'note');
  assert.deepEqual(end.events, ['shadows']);
  assert.equal(end.chapter, 3);
  assert.ok(end.finished);
  assert.equal(current(end).target, 'end');
  assert.equal(groceries.length, 5);
  reject(end, 'note');
});
test('Повреждения, неизвестные версии и закрытые главы', () => {
  const state = cash();
  for (const patch of [{version: 2}, {checkpoint:'home.bed'}, {inventory:[]}, {goals:[]}, {finished:true},
    {sale:{ ...state.sale, coins:[-5] }}, {sale:null}, {people:['son']}, {events:['shadows']}]) {
    assert.equal(valid({...state, ...patch}), false);
  }
  for (let chapter = 4; chapter <= 10; chapter++) {
    assert.throws(() => begin(chapter));
    assert.equal(valid({...state, chapter}), false);
  }
  assert.equal(decode('{'), null);
  assert.ok(recover('bad', 'bad').notice);
  assert.deepEqual(recover(null, null), {state:null, notice:''});
});
test('Веб: резерв при порче, отказ записи', () => {
  const db = new Map();
  const store = webStore({getItem: key => db.get(key) ?? null, setItem: (k,v) => db.set(k,v)});
  store.write(cash());
  store.write(run(cash(), add(20)));
  db.set('minsk.current', 'сломано');
  assert.deepEqual(store.read().state, cash());
  assert.ok(store.read().notice);
  assert.throws(() => webStore({getItem:()=>null, setItem:()=>{ throw new Error('Запрещено'); }}).write(cash()), /Запрещено/);
});
test('Профиль Electron: повторное открытие и откат к предыдущему файлу', async t => {
  const path = await mkdtemp(join(tmpdir(), 'minsk-'));
  t.after(() => rm(path, {recursive:true,force:true}));
  const store = fileStore(path);
  const prior = run(cash(), add(50));
  await store.write(prior);
  await store.write(run(prior, add(20)));
  assert.deepEqual((await fileStore(path).read()).state.sale.coins, [50, 20]);
  await assert.rejects(store.write({chapter:10}));
  await writeFile(join(path, 'minsk/current.json'), '{}');
  assert.deepEqual((await store.read()).state, prior);
});
test('Стена останавливает шаг и луч, спина и дальность исключают действие', () => {
  assert.ok(move(0, 0, 10, 0, [[1, 2, -1, 1]], [-5, 5, -5, 5])[0] <= 1);
  const camera = new PerspectiveCamera();
  const box = new Mesh(new BoxGeometry());
  box.userData.action = 'door';
  const wall = box.clone();
  wall.userData = {};
  wall.position.z = -1;
  wall.updateMatrixWorld();
  for (const z of [1, -3, -2]) {
    box.position.z = z;
    box.updateMatrixWorld();
    assert.equal(aim(camera, [box]), z === -2 ? 'door' : null);
    assert.equal(aim(camera, [box, wall]), null);
  }
});
