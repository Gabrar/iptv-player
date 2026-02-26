const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Isso obriga o Expo a aceitar a extensão .m3u8 como um arquivo de imagem/vídeo (asset)
config.resolver.assetExts.push('m3u8');

module.exports = config;