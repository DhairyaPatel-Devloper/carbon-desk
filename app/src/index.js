import Resolver from '@forge/resolver';
import { APP_VERSION } from './version.mjs';

const resolver = new Resolver();

// Health check used by the page header and by the deploy workflow's smoke test.
resolver.define('getAppInfo', () => ({ ok: true, version: APP_VERSION }));

export const handler = resolver.getDefinitions();
