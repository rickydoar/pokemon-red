import { MANOR } from '../layout/mansion.js';
import { goal } from '../util.js';
export const goals = { secretkey: () => goal('Find the Secret Key', 'mansion2', MANOR.key) };
export function story(api) { api.pickup('mansion2', 'cin_key', MANOR.key, 'secretkey', 1, { then: () => api.mark('secretkey') }); }
