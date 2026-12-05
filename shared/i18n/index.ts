import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { detectDeviceLanguage } from './language';

import esAccount from './locales/es/accounts.json';
import esAi from './locales/es/ai.json';
import esAnalytics from './locales/es/analytics.json';
import esApiTokens from './locales/es/apiTokens.json';
import esAuth from './locales/es/auth.json';
import esChat from './locales/es/chat.json';
import esCommon from './locales/es/common.json';
import esCommunities from './locales/es/communities.json';
import esDashboard from './locales/es/dashboard.json';
import esErrors from './locales/es/errors.json';
import esGarzon from './locales/es/garzon.json';
import esLegal from './locales/es/legal.json';
import esNotes from './locales/es/notes.json';
import esPrivateNotes from './locales/es/privateNotes.json';
import esProfile from './locales/es/profile.json';
import esPublicNotes from './locales/es/publicNotes.json';
import esSales from './locales/es/sales.json';
import esSettings from './locales/es/settings.json';
import esSharedAccounts from './locales/es/sharedAccounts.json';
import esSubscriptions from './locales/es/subscriptions.json';
import esTags from './locales/es/tags.json';
import esTools from './locales/es/tools.json';
import esUpdates from './locales/es/updates.json';
import esWallet from './locales/es/wallet.json';

import enAccount from './locales/en/accounts.json';
import enAi from './locales/en/ai.json';
import enAnalytics from './locales/en/analytics.json';
import enApiTokens from './locales/en/apiTokens.json';
import enAuth from './locales/en/auth.json';
import enChat from './locales/en/chat.json';
import enCommon from './locales/en/common.json';
import enCommunities from './locales/en/communities.json';
import enDashboard from './locales/en/dashboard.json';
import enErrors from './locales/en/errors.json';
import enGarzon from './locales/en/garzon.json';
import enLegal from './locales/en/legal.json';
import enNotes from './locales/en/notes.json';
import enPrivateNotes from './locales/en/privateNotes.json';
import enProfile from './locales/en/profile.json';
import enPublicNotes from './locales/en/publicNotes.json';
import enSales from './locales/en/sales.json';
import enSettings from './locales/en/settings.json';
import enSharedAccounts from './locales/en/sharedAccounts.json';
import enSubscriptions from './locales/en/subscriptions.json';
import enTags from './locales/en/tags.json';
import enTools from './locales/en/tools.json';
import enUpdates from './locales/en/updates.json';
import enWallet from './locales/en/wallet.json';

/**
 * Namespaces estáticos de la app. Las fases siguientes solo necesitan rellenar
 * su JSON: no hace falta tocar este archivo.
 */
export const NAMESPACES = [
  'common',
  'auth',
  'profile',
  'settings',
  'legal',
  'updates',
  'apiTokens',
  'wallet',
  'notes',
  'sales',
  'dashboard',
  'analytics',
  'ai',
  'publicNotes',
  'privateNotes',
  'errors',
  'sharedAccounts',
  'accounts',
  'subscriptions',
  'tags',
  'tools',
  'garzon',
  'chat',
  'communities',
] as const;

export const resources = {
  es: {
    common: esCommon,
    auth: esAuth,
    profile: esProfile,
    settings: esSettings,
    legal: esLegal,
    updates: esUpdates,
    apiTokens: esApiTokens,
    wallet: esWallet,
    notes: esNotes,
    sales: esSales,
    dashboard: esDashboard,
    analytics: esAnalytics,
    ai: esAi,
    publicNotes: esPublicNotes,
    privateNotes: esPrivateNotes,
    errors: esErrors,
    sharedAccounts: esSharedAccounts,
    accounts: esAccount,
    subscriptions: esSubscriptions,
    tags: esTags,
    tools: esTools,
    garzon: esGarzon,
    chat: esChat,
    communities: esCommunities,
  },
  en: {
    common: enCommon,
    auth: enAuth,
    profile: enProfile,
    settings: enSettings,
    legal: enLegal,
    updates: enUpdates,
    apiTokens: enApiTokens,
    wallet: enWallet,
    notes: enNotes,
    sales: enSales,
    dashboard: enDashboard,
    analytics: enAnalytics,
    ai: enAi,
    publicNotes: enPublicNotes,
    privateNotes: enPrivateNotes,
    errors: enErrors,
    sharedAccounts: enSharedAccounts,
    accounts: enAccount,
    subscriptions: enSubscriptions,
    tags: enTags,
    tools: enTools,
    garzon: enGarzon,
    chat: enChat,
    communities: enCommunities,
  },
} as const;

const i18n = createInstance();

i18n.use(initReactI18next).init({
  resources,
  lng: detectDeviceLanguage(),
  fallbackLng: 'es',
  supportedLngs: ['es', 'en'],
  defaultNS: 'common',
  ns: [...NAMESPACES],
  interpolation: {
    escapeValue: false,
  },
  initAsync: false,
  returnNull: false,
});

export default i18n;
