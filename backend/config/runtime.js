let runtimeMode = 'mongo';

function setRuntimeMode(mode) {
  runtimeMode = mode;
}

function isDemoMode() {
  return runtimeMode === 'demo';
}

module.exports = { setRuntimeMode, isDemoMode };