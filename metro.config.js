const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

config.resolver.sourceExts = [...config.resolver.sourceExts, 'mjs', 'cjs'];

module.exports = withNativeWind(config, {
  input: './global.css',
  // Native defaults to 14, which draws every spacing, size and text class
  // an eighth smaller than on web: h-11 came out 38.5pt, not 44.
  inlineRem: 16,
});
