import { CreateMLCEngine } from '@mlc-ai/web-llm';
import { modelId, modelUrl, wasmUrl } from './tutor-files.js';

let engine,
  busy = false;
const report = (type, value) => self.postMessage({ type, value });
const config = {
  appConfig: {
    cacheBackend: 'cache',
    model_list: [
      {
        model_id: modelId,
        model: modelUrl,
        model_lib: wasmUrl,
        required_features: ['shader-f16'],
        overrides: { context_window_size: 4096 },
      },
    ],
  },
  logLevel: 'SILENT',
  initProgressCallback: ({ progress }) => report('loading', Math.round(progress * 100)),
};
self.onmessage = async ({ data }) => {
  if (busy || data?.type !== 'ask') return;
  busy = true;
  try {
    engine ??= await CreateMLCEngine(modelId, config);
    report('ready');
    // The app sends a fresh, bounded context with each request.
    await engine.resetChat();
    const stream = await engine.chat.completions.create({
      messages: data.messages,
      max_tokens: 360,
      temperature: 0.35,
      top_p: 0.9,
      repetition_penalty: 1.08,
      stream: true,
      extra_body: { enable_thinking: false },
    });
    let finish;
    for await (const chunk of stream) {
      const choice = chunk.choices[0];
      if (choice?.delta.content) report('token', choice.delta.content);
      if (choice?.finish_reason) finish = choice.finish_reason;
    }
    report('done', finish);
  } catch (error) {
    report('error', ['integrity', 'missing'].includes(error.code) ? error.code : engine ? 'answer' : 'load');
  } finally {
    busy = false;
  }
};
