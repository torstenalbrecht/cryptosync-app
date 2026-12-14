import js from '@eslint/js';
import prettierRecommended from 'eslint-plugin-prettier/recommended';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import unusedImports from 'eslint-plugin-unused-imports';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['build/**', 'dist/**', 'node_modules/**', 'coverage/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettierRecommended,
  {
    files: ['**/*.ts'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.jest, ng: 'readonly' },
      parserOptions: { project: './tsconfig.eslint.json' }
    },
    plugins: {
      'simple-import-sort': simpleImportSort,
      'unused-imports': unusedImports
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-unused-expressions': 'off',
      // Rules new in ESLint 10 / typescript-eslint 8 that flag pre-existing upstream code: keep visible as warnings
      '@typescript-eslint/no-empty-object-type': 'warn',
      '@typescript-eslint/no-unsafe-function-type': 'warn',
      '@typescript-eslint/no-wrapper-object-types': 'warn',
      'no-unassigned-vars': 'warn',
      'no-useless-assignment': 'warn',
      'func-style': 'warn',
      'no-empty': 'off',
      'no-undef': 'off',
      'no-unreachable': 'warn',
      'prettier/prettier': 'warn',
      'simple-import-sort/exports': 'warn',
      'simple-import-sort/imports': ['warn', { groups: [['^\\u0000', '^@?\\w', '^[^.]', '^\\.']] }],
      'unused-imports/no-unused-imports': 'warn'
    }
  }
);
