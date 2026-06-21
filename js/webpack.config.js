const TerserPlugin = require('terser-webpack-plugin');

const config = require('flarum-webpack-config')();

config.optimization = config.optimization || {};
config.optimization.moduleIds = 'named';
config.optimization.chunkIds = 'named';

// Produção: remove console.* e debugger do bundle final — em dev mantemos
// para inspeção. Sem isso, qualquer console.log esquecido vaza pro browser
// de todo visitante (§42.1 do CLAUDE.md).
const isProduction = (process.env.NODE_ENV || process.argv.includes('--mode=production') || process.argv.includes('production'))
    && !process.argv.includes('--mode=development');

if (isProduction) {
    config.optimization.minimize = true;
    config.optimization.minimizer = [
        new TerserPlugin({
            terserOptions: {
                compress: {
                    drop_console: true,
                    drop_debugger: true,
                    pure_funcs: ['console.log', 'console.debug', 'console.info', 'console.warn'],
                },
                format: {
                    comments: false,
                },
            },
            extractComments: false,
        }),
    ];
}

module.exports = config;
