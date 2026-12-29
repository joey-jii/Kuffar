export default { base: './', build: { rollupOptions: { input: ['index.html', ...['homepage', 'level-select', 'level1', 'level2', 'level3'].map(n => `WebUi/${n}.html`)] } } };
