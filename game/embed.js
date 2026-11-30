import { mountCircuitBreaker } from './controller.js';

const mountEl = document.getElementById('gameEmbedMount');
if (mountEl) {
  mountCircuitBreaker(mountEl, { mode: 'embedded' });
}
