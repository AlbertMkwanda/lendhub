module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }], 
      'nativewind/babel', 
    ],
    // Add reanimated plugin if you installed it
    plugins: ['react-native-reanimated/plugin'],
  };
};