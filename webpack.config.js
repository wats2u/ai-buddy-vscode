const path = require('path');

module.exports = {
    entry: './src/webview/index.tsx',
    output: {
        path: path.resolve(__dirname, 'out/webview'),
        filename: 'webview.js',
    },
    devtool: 'eval-source-map',
    resolve: {
        extensions: ['.js', '.ts', '.tsx', '.json'],
    },
    module: {
        rules: [
            {
                test: /\.(ts|tsx)$/,
                loader: 'ts-loader',
                options: {},
            },
            {
                test: /\.css$/,
                use: [
                    {
                        loader: 'style-loader',
                    },
                    {
                        loader: 'css-loader',
                    },
                ],
            },
        ],
    },
    performance: {
        hints: false,
    },
};
