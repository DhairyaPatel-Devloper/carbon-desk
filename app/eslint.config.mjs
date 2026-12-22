import js from '@eslint/js';
import react from 'eslint-plugin-react';
import globals from 'globals';

export default [
  { ignores: ['node_modules/**', 'dist/**', 'src/data/**', 'web-build/**', 'web-build-preview/**', '.web-test/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js', '**/*.mjs', '**/*.jsx'],
    plugins: { react },
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^(React|_)' }],
      // Components used only inside JSX count as used; a component that is not imported is an error.
      'react/jsx-uses-vars': 'error',
      'react/jsx-no-undef': 'error',
      'react/jsx-key': 'error',
      eqeqeq: ['error', 'always'],
      'no-console': 'off',
    },
  },
  // The screens run in the browser, inside Jira's frame.
  { files: ['src/web/**', 'scripts/preview/bridge.js', 'scripts/site/demo-bridge.mjs', 'scripts/site/crypto-shim.mjs'], languageOptions: { globals: { ...globals.browser } } },
];
