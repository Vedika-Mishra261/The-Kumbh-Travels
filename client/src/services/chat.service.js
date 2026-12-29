import api from './api.js';

export const chatApi = {
  status: () => api.get('/chat/status').then((r) => r.data.data),
  send: (message, history) => api.post('/chat/message', { message, history }).then((r) => r.data.data),
};
