module.exports = {
  extends: 'stylelint-config-sass-guidelines',
  plugins: ['stylelint-order'],
  rules: {
    'order/order': ['custom-properties', 'declarations'],
    'selector-class-pattern': null,
    'selector-no-qualifying-type': [true, { ignore: ['attribute', 'class'] }],
    'max-nesting-depth': 3, // Increased from default 1 to allow existing code
    'declaration-property-value-disallowed-list': null, // Allow border: none
    '@stylistic/scss/indentation': null,
    '@stylistic/scss/block-opening-brace-space-before': null,
    '@stylistic/scss/declaration-block-trailing-semicolon': null,
    '@stylistic/scss/declaration-block-semicolon-newline-after': null,
    '@stylistic/scss/number-leading-zero': null,
    '@stylistic/scss/declaration-colon-space-after': null,
    '@stylistic/scss/color-hex-case': null,
    '@stylistic/scss/declaration-block-single-line-max-declarations': null,
    'declaration-empty-line-before': null,
    'rule-empty-line-before': null,
    'shorthand-property-no-redundant-values': null,
    'selector-pseudo-element-colon-notation': null,
  },
};
