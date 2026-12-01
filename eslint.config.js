const { FlatCompat } = require('@eslint/eslintrc');
const path = require('path');
const mobxPlugin = require('eslint-plugin-mobx');

const legacyConfig = require('./.eslintrc.js');

const configWithoutMobxExtend = {
  ...legacyConfig,
  extends: legacyConfig.extends.filter((e) => e !== 'plugin:mobx/recommended'),
  plugins: legacyConfig.plugins.filter((p) => p !== 'mobx'),
};

const compat = new FlatCompat({
  baseDirectory: path.resolve(__dirname),
  resolvePluginsRelativeTo: path.resolve(__dirname),
});

module.exports = [
  { ignores: ['plugins/', 'coverage/', 'dist/'] },
  ...compat.config(configWithoutMobxExtend),
  mobxPlugin.configs.recommended,
];
