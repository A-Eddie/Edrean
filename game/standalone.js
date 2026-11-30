import { mountCircuitBreaker } from './controller.js';

const mountEl = document.getElementById('gameMount');
if (mountEl) {
  mountCircuitBreaker(mountEl, { mode: 'fullscreen' });
}
