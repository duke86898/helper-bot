const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const repoRoot = path.resolve(projectRoot, '..');
const config = getDefaultConfig(projectRoot);

config.watchFolders = [...(config.watchFolders ?? []), repoRoot];
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')];
config.resolver.disableHierarchicalLookup = true;

const parentModules = new RegExp(`^${escapeRegExp(path.resolve(repoRoot, 'node_modules'))}\\/.*`);
const existingBlock = config.resolver.blockList;
const blocks = Array.isArray(existingBlock) ? existingBlock : existingBlock ? [existingBlock] : [];
config.resolver.blockList = [...blocks, parentModules];

const shims = {
  'node:fs': path.join(projectRoot, 'shims/fs.ts'),
  'node:path': path.join(projectRoot, 'shims/path.ts'),
};

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const shim = shims[moduleName];
  if (shim) return { type: 'sourceFile', filePath: shim };
  return context.resolveRequest(context, moduleName, platform);
};

function escapeRegExp(value) {
  return value.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&');
}

module.exports = config;
