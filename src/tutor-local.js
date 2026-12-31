// Injected by esbuild into the WebLLM worker, never into the page.
// Every scope belongs to this exact model. A cache miss cannot fetch anything.
import { localModelReader } from './tutor-storage.js';
let reader;
export const caches = { open: () => (reader ??= localModelReader()) };
export const fetch = async () => {
  throw Error('The tutor works from local files only.');
};
