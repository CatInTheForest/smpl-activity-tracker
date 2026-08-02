/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * The app never talks to a network, so production locks that down entirely.
 * frame-ancestors is deliberately absent: browsers ignore it in a <meta> CSP
 * and log an error. Serve it as an HTTP header if you host this somewhere.
 *
 * This is build-only. In dev the policy would block Vite's HMR websocket
 * (connect-src 'none'), leaving the page without hot reload.
 */
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

function contentSecurityPolicy(): Plugin {
  return {
    name: 'inject-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return {
        html,
        tags: [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
            injectTo: 'head-prepend',
          },
        ],
      };
    },
  };
}

export default defineConfig({
  /*
   * GitHub Pages serves a project site from /<repo>/, so assets need that
   * prefix. The deploy workflow sets BASE_PATH; local builds stay at the root.
   */
  base: process.env.BASE_PATH || '/',
  plugins: [react(), contentSecurityPolicy()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/vitest.setup.ts'],
    // e2e/ belongs to Playwright; Vitest must not try to run those specs.
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
});
