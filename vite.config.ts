import { defineConfig, loadEnv } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// `npm run dev` with an empty VITE_API_URL / VITE_ROUTER_URL: the dev server proxies the same paths as the
// Docker nginx (deploy/nginx) to DEV_PROXY_TARGET, e.g. http://127.0.0.1:8000 (backend) or
// http://localhost:8080 (Router).
const API_PATHS = ['/api', '/ws', '/media', '/routing', '/t/'];

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const target = loadEnv(mode, process.cwd(), '').DEV_PROXY_TARGET;
  const proxy = target
    ? Object.fromEntries(API_PATHS.map((p) => [p, { target, changeOrigin: true, ws: true, secure: false }]))
    : undefined;

  return {
    plugins: [
      react(),
      babel({
        presets: [reactCompilerPreset()],
        exclude: [
          /[\\/]node_modules[\\/]/,
          /[\\/]src[\\/]shared[\\/]api[\\/]generated[\\/]/,
          /\.test\.tsx?$/,
        ],
      }),
      tailwindcss(),
    ],
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, './src') },
    },
    server: {
      // Run on port 3000 so the dev redirect URI http://localhost:3000/about
      // matches the already-registered Azure AD redirect URI from the old project.
      port: 3000,
      proxy,
    },
    build: {
      outDir: 'build',
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-react', test: /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/, priority: 40 },
              { name: 'vendor-redux', test: /[\\/]node_modules[\\/](@reduxjs|react-redux|redux|immer)[\\/]/, priority: 35 },
              { name: 'vendor-msal', test: /[\\/]node_modules[\\/]@azure[\\/]/, priority: 35 },
              { name: 'vendor-antd', test: /[\\/]node_modules[\\/](antd|@ant-design|@rc-component|rc-)[\\/]/, priority: 30 },
              { name: 'vendor-three', test: /[\\/]node_modules[\\/](three|@react-three|postprocessing|three-stdlib)[\\/]/, priority: 30 },
              { name: 'vendor-charts', test: /[\\/]node_modules[\\/](recharts|d3-|victory-vendor)[\\/]/, priority: 25 },
              { name: 'vendor-calendar', test: /[\\/]node_modules[\\/]@fullcalendar[\\/]/, priority: 25 },
            ],
          },
        },
      },
    },
    // Pre-bundle FullCalendar packages together for faster cold-start.
    optimizeDeps: {
      include: [
        '@fullcalendar/react',
        '@fullcalendar/core',
        '@fullcalendar/daygrid',
        '@fullcalendar/timegrid',
        '@fullcalendar/list',
        '@fullcalendar/interaction',
      ],
    },
  };
})
