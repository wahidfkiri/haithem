export const API_CONFIG = {
  // Backend d'authentification sur port 8090
  authBaseUrl: 'http://137.74.41.137:8091/api',
  // Backend business sur port 8090
  baseUrl: 'http://137.74.41.137:8091/api',
  endpoints: {
    // Auth endpoints (port 8090)
    auth: {
      login: '/auth/login',
      register: '/auth/register',
      refresh: '/auth/refresh',
      logout: '/auth/logout',
      changePassword: '/auth/change-password',
      forgotPassword: '/auth/forgot-password',
      resetPassword: '/auth/reset-password'
    },
    // User management (port 8090)
    users: '/users',
    roles: '/roles',
    // Business endpoints (port 8090)
    tanks: '/tanks',
    racks: '/racks',
    boxes: '/boxes',
    cells: '/cells',
    cellDetails: '/cell-details',
    cellTypes: '/cell-types'
  },
  timeout: 10000,
  retryAttempts: 3,

  // 👇 NEW - Configuration de polling
  polling: {
  // Tous les intervalles alignés sur 60s (1 minute) comme demandé
  // Attention : cela réduit la fraîcheur des pages détaillées (rack/box)
  // Ajuster si besoin d'un compromis (ex: 15s) pour une meilleure UX.
  tanksBoardMs: 60000,     // 60s (tableau de bord)
  rackDetailMs: 60000,     // 60s (détails rack)
  boxDetailMs: 60000,      // 60s (détails boîte)
  hiddenBackoffMs: 120000  // 120s quand l'onglet est masqué pour réduire la charge
  }
};

export const HTTP_INTERCEPTOR_CONFIG = {
  enableLogging: true,
  enableErrorHandling: true,
  enableLoadingIndicator: true
};