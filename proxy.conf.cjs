const target = process.env.PILOTFLOW_API_TARGET || 'https://wooden-chrysopal29118.my-vm.work';
module.exports = {
  '/api/**': { target, changeOrigin: true },
  '/health/**': { target, changeOrigin: true },
  '/auth/**': { target: process.env.PILOTFLOW_AUTH_TARGET || target, changeOrigin: true },
};
