import { valid } from './story.js';

export function decode(text) {
  if (typeof text !== 'string' || text.length > 16000) return null;
  try {
    const state = JSON.parse(text);
    return valid(state) ? state : null;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}
export function recover(primary, previous) {
  const state = decode(primary);
  if (state) return { state, notice: '' };
  const fallback = decode(previous);
  if (fallback) return { state: fallback, notice: 'Восстановлена предыдущая копия сохранения' };
  const damaged = primary !== null || previous !== null;
  return { state: null, notice: damaged ? 'Сохранение повреждено. Начните заново с подтверждением.' : '' };
}
export function webStore(storage) {
  const key = 'minsk.current';
  const backup = 'minsk.previous';
  return {
    read: () => recover(storage.getItem(key), storage.getItem(backup)),
    write(state) {
      if (!valid(state)) throw new Error('Нельзя записать повреждённое состояние');
      const previous = storage.getItem(key);
      if (decode(previous)) storage.setItem(backup, previous);
      storage.setItem(key, JSON.stringify(state));
    },
  };
}
