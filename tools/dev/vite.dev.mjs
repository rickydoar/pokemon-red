// With HMR off, modules that glob a folder would miss files added after startup.
const freshGlobs = {
  name: 'fresh-globs',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url === '/' || req.url.startsWith('/?') || req.url.startsWith('/tools/dev/index.html')) server.moduleGraph.invalidateAll();
      next();
    });
  },
};
export default { root: process.cwd(), base: './', plugins: [freshGlobs], server: { hmr: false, port: 5173, strictPort: true, host: '127.0.0.1' }, optimizeDeps: { entries: ['index.html', 'tools/dev/lab.js'], include: ['three', 'three/addons/utils/BufferGeometryUtils.js', 'three/addons/SkeletonUtils.js', 'three/addons/loaders/GLTFLoader.js', 'three/addons/postprocessing/Pass.js', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/lights/SunLight.js'] } };
