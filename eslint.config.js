import globals from 'globals';
import tseslint from 'typescript-eslint';
// security-base から同期される共通設定 (直すときは security-base 側を直す)
import securityBase from './configs/eslint.config.base.mjs';

export default [
  ...securityBase,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      globals: { ...globals.browser },
    },
  },
];
