const target = process.env.PILOTFLOW_API_TARGET || 'https://wooden-chrysopal29118.my-vm.work';
module.exports = {
  '/api/**': { target, changeOrigin: true },
  '/health/**': { target, changeOrigin: true },
  // A glob excludes .well-known; discovery must reach the identity provider too.
  '^/auth/': { target: process.env.PILOTFLOW_AUTH_TARGET || target, changeOrigin: true },
};
