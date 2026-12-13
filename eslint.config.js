import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/**', 'client/game.js'] },
  js.configs.recommended,
  { languageOptions: { globals: globals.browser } },
  { files: ['*.js', '*.cjs', 'test/**'], languageOptions: { globals: globals.node } },
];
