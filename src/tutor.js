import { gunzipSync } from 'fflate';
import { h, ic, $, sprite, pop, modal, close, say } from './ui.js';
import { bucket, totalBytes } from './tutor-files.js';
import { installModel, inventory, checkDevice, TutorError } from './tutor-storage.js';
import { tasks, tutorRequest, plainAnswer, practiceCard } from './tutor-study.js';

const preference = 'slidequest:tutor:v1';
const mb = (n) => Math.round(n / 1e6) + ' MB';
const total = mb(totalBytes);
let enabled = false;
try {
  enabled = localStorage.getItem(preference) === 'on';
} catch {}
function setEnabled(value) {
  enabled = value;
  try {
    if (value) localStorage.setItem(preference, 'on');
    else localStorage.removeItem(preference);
  } catch {
    if (value) say('The tutor setting will last for this tab only.');
  }
  updateIndicator();
}
function updateIndicator() {
  const el = $('.tutor-launch');
  if (el) {
    el.classList.toggle('is-on', enabled);
    el.title = enabled ? 'AI tutor settings and chat' : 'Optional AI tutor';
  }
}
export function tutorButton() {
  return (
    '<button class="tutor-launch' +
    (enabled ? ' is-on' : '') +
    '" data-do="tutor" aria-haspopup="dialog" title="' +
    (enabled ? 'AI tutor settings and chat' : 'Optional AI tutor') +
    '">' +
    ic('Sparkles', 17) +
    'AI Tutor</button>'
  );
}

const problems = {
  network: 'The connection was interrupted. Reconnect, then resume. Saved parts will be reused.',
  range:
    'This host cannot resume the interrupted file. Try again to download just that file from the start. Other saved files are safe.',
  integrity: 'A file did not pass its check. The damaged file was discarded. Resume to replace it.',
  missing: 'Some model files are missing. Check the download in Tutor settings.',
  storage: 'This browser blocked local storage. Allow site data or try a regular Chrome or Edge window.',
  quota: 'Browser storage is full. Free up space, then resume the download.',
  locked: 'Another SlideQuest tab is changing the model files. Finish there, then check again.',
  load: 'The model could not start. Close other graphics-heavy apps or tabs, then try again. Your lessons still work.',
  answer: 'The tutor could not finish this answer. Try a shorter question or a smaller section.',
  timeout: 'The tutor stopped responding. Close other tabs and try again.',
};
function message(error, fallback = 'storage') {
  return problems[error?.name === 'QuotaExceededError' ? 'quota' : error?.code] || problems[fallback];
}
async function changeFiles(action) {
  if (!navigator.locks?.request) return action();
  return navigator.locks.request(bucket, { ifAvailable: true }, (lock) => {
    if (!lock) throw new TutorError('locked');
    return action();
  });
}

window.addEventListener('storage', (e) => {
  if (e.key !== preference && e.key !== null) return;
  enabled = e.newValue === 'on';
  updateIndicator();
  if (!enabled && modal.open && modal.classList.contains('tutor-dialog')) close();
});

// No code in this function runs on app startup. Opening settings checks
// capabilities only. The explicit Install button owns the network request.
export function openTutor(getContext, inBattle = false) {
  pop('AI Tutor', '<div id="tutor-body"></div>', 'tutor-dialog');
  const host = $('#tutor-body');
  const alive = () => modal.open && host.isConnected;
  let controller,
    worker,
    idle,
    timeout,
    context,
    previous,
    pending,
    thread = [],
    draft = '';
  let status = { saved: 0, complete: false },
    warning = '',
    checking = false;
  const on = (id, fn) => {
    const b = host.querySelector('#' + id);
    if (b) b.onclick = fn;
  };
  const endWorker = () => {
    clearTimeout(timeout);
    clearTimeout(idle);
    worker?.terminate();
    worker = null;
  };
  function clear() {
    endWorker();
    pending = null;
    previous = null;
    thread = [];
    draft = '';
  }
  function dispose() {
    controller?.abort();
    clear();
    context = null;
    host.replaceChildren();
    window.removeEventListener('pagehide', dispose);
  }
  window.addEventListener('pagehide', dispose);
  modal.addEventListener('close', dispose, { once: true });

  async function inspect(startChat = false, note = '') {
    if (checking || !alive()) return;
    checking = true;
    host.innerHTML = '<div role="status" class="tutor-check">Checking this device…</div>';
    let issue = '';
    try {
      status = await inventory();
      issue = await checkDevice(status.saved);
    } catch (error) {
      issue = message(error);
    }
    checking = false;
    if (!alive()) return;
    warning = issue;
    if (!status.complete && enabled) setEnabled(false);
    if (!issue && status.complete && enabled && startChat && getContext) return chat();
    settings(note);
  }
  function settings(note = '') {
    endWorker();
    const { complete, saved } = status;
    const onDisk = complete || saved > 0;
    const active = complete && enabled;
    const action = complete ? 'Turn on AI Tutor' : saved ? 'Resume download' : 'Download & turn on';
    const amount = complete ? '' : ' · ' + mb(totalBytes - saved);
    host.innerHTML =
      '<div class="tutor-settings">' +
      '<div class="tutor-intro">' +
      sprite(2, 62) +
      '<div><div class="tiny">Qwen3 · 1.7B</div><h3>Study with a local tutor</h3></div>' +
      '<span class="tutor-state ' +
      (active ? 'ready' : '') +
      '">' +
      (active ? 'On' : saved && !complete ? 'Paused' : 'Off') +
      '</span></div>' +
      '<p>Ask about your slides, get a simpler explanation or turn your notes into a quiz. All regular lessons and battles work without AI.</p>' +
      '<div class="tutor-facts">' +
      '<div>' +
      ic(complete ? 'CheckCircle2' : 'Download', 20) +
      '<div><b>' +
      (complete ? 'Saved in this browser' : total + ' optional download') +
      '</b><p>' +
      (complete
        ? 'Use it offline. Turning it off keeps the files for later.'
        : 'Use Wi-Fi if you can. Files come from Hugging Face and GitHub. You can pause and resume.') +
      '</p></div></div>' +
      '<div>' +
      ic('ShieldCheck', 20) +
      '<div><b>Private on this device</b><p>Questions and study material stay in this browser. Closing the tutor clears the chat.</p></div></div>' +
      '<div class="' +
      (warning ? 'tutor-warning' : 'tutor-good') +
      '">' +
      ic(warning ? 'Lightbulb' : 'CheckCircle2', 20) +
      '<div><b>' +
      (warning ? 'Device check' : 'Device check passed') +
      '</b><p>' +
      h(
        warning ||
          'WebGPU is available. The model needs about 2 GB of graphics memory. Speed varies by device.',
      ) +
      '</p></div></div></div>' +
      (note ? '<p class="tutor-notice" role="status">' + h(note) + '</p>' : '') +
      (onDisk
        ? '<div class="tutor-saved">' + ic('Download', 15) + ' ' + mb(saved) + ' of ' + total + ' saved</div>'
        : '') +
      (warning ? '<button id="tutor-recheck" class="btn full">Check again</button>' : '') +
      (!active && !warning
        ? '<button class="btn primary full" id="tutor-install">' +
          ic(complete ? 'Sparkles' : 'Download') +
          action +
          amount +
          '</button>'
        : '') +
      (active && !warning
        ? getContext
          ? '<button class="btn primary full" id="tutor-open">' +
            ic('Sparkles') +
            'Ask about this lesson</button>'
          : inBattle
            ? '<p class="tutor-notice">Answer the current challenge first, then open the tutor for an explanation.</p>'
            : '<div class="tutor-notice">Open a lesson or notebook and choose <strong>Ask AI Tutor</strong> to begin.</div><a href="#study/cs-47/1" class="btn primary full">Try a sample lesson ' +
              ic('ArrowRight') +
              '</a>'
        : '') +
      '<div class="tutor-controls">' +
      (active
        ? '<button class="link" id="tutor-off">Turn off</button>'
        : '<button data-do="close" class="link">Keep studying without AI</button>') +
      (onDisk
        ? '<button class="link tutor-delete" id="tutor-remove">' +
          ic('Trash2', 15) +
          ' Remove download</button>'
        : '') +
      '</div></div>';
    modal.scrollTop = 0;
    on('tutor-recheck', () => inspect());
    on('tutor-open', chat);
    on('tutor-off', () => {
      clear();
      setEnabled(false);
      settings('AI Tutor is off. No model is running.');
    });
    on('tutor-install', () => {
      if (complete) {
        setEnabled(true);
        if (getContext) chat();
        else settings();
      } else download();
    });
    on('tutor-remove', () => {
      host.innerHTML =
        '<div class="tutor-settings"><h3>Remove the AI download?</h3><p>This clears ' +
        mb(saved) +
        ' of model files for SlideQuest in this browser and turns off the tutor. Your lectures, notes and XP will stay.</p><div class="tutor-controls"><button id="tutor-keep" class="btn">Keep files</button><button id="tutor-delete" class="btn danger">Remove files</button></div></div>';
      on('tutor-keep', () => settings());
      on('tutor-delete', async () => {
        $('#tutor-delete').disabled = true;
        try {
          await changeFiles(async () => {
            clear();
            setEnabled(false);
            await caches.delete(bucket);
            if (await caches.has(bucket)) throw new TutorError('storage');
          });
          await inspect(false, 'AI model removed. Your study material is unchanged.');
        } catch (e) {
          await inspect(false, message(e));
        }
      });
    });
  }
  async function download() {
    if (controller || !alive() || warning) return;
    controller = new AbortController();
    const { signal } = controller;
    host.innerHTML =
      '<div class="tutor-settings"><div class="tiny">Qwen3 · 1.7B</div><h3>Saving AI Tutor to this browser</h3>' +
      '<progress id="tutor-progress" max="' +
      totalBytes +
      '" value="' +
      status.saved +
      '"></progress><div class="between small" role="status"><span id="tutor-count"></span><b id="tutor-percent"></b></div>' +
      '<p>Closing pauses the download. You can come back and resume from the last saved part.</p><button id="tutor-pause" class="btn full">' +
      ic('Pause') +
      ' Pause download</button></div>';
    const update = (n, verifying) => {
      if (!alive() || signal.aborted) return;
      $('#tutor-progress').value = n;
      $('#tutor-count').textContent = (verifying ? 'Checking · ' : '') + mb(n) + ' of ' + total;
      $('#tutor-percent').textContent = Math.floor((100 * n) / totalBytes) + '%';
    };
    update(status.saved, false);
    on('tutor-pause', () => {
      controller.abort();
      $('#tutor-pause').disabled = true;
    });
    let result = '';
    try {
      await changeFiles(() => installModel(signal, update));
      signal.throwIfAborted();
      if (!alive()) return;
      setEnabled(true);
    } catch (error) {
      result = signal.aborted ? 'Download paused. Resume when you’re ready.' : message(error, 'network');
    } finally {
      controller = null;
    }
    if (alive()) await inspect(!result, result);
  }

  function chat() {
    if (!alive() || !enabled || warning || !status.complete) return;
    context ??= getContext?.();
    if (!context) return settings('Open a study page to ask about it.');
    const modes = [context.correction ? 'answer' : 'explain', 'quiz', 'card', 'revise'];
    host.innerHTML =
      '<div class="tutor-chat">' +
      '<div class="tutor-context"><div class="grow"><div class="tiny">' +
      ic('BookOpen', 15) +
      ' ' +
      h(context.subtitle) +
      '</div><h3>' +
      h(context.title) +
      '</h3></div>' +
      '<button class="link" id="tutor-manage">Settings</button></div>' +
      '<div class="tutor-thread" tabindex="0" role="region" aria-label="Tutor conversation"></div>' +
      '<div class="tutor-bottom"><div class="tutor-prompts">' +
      modes.map((key) => '<button data-prompt="' + key + '">' + h(tasks[key][0]) + '</button>').join('') +
      '</div>' +
      '<form class="tutor-compose"><textarea id="tutor-question" rows="2" maxlength="450" aria-label="Ask about study material" placeholder="Ask about this lesson or your notes…"></textarea>' +
      '<button id="tutor-send" class="btn primary" type="submit" aria-label="Send question">' +
      ic('ArrowRight', 20) +
      '</button>' +
      '<button type="button" id="tutor-stop" class="btn" hidden>Stop</button></form>' +
      '<div class="tutor-controls"><span role="status" id="tutor-status"></span><button class="link" id="tutor-clear">Clear chat</button></div></div></div>';
    const input = $('#tutor-question');
    input.value = draft;
    const submit = (event) => {
      event.preventDefault();
      if (!input.value.trim()) return input.focus();
      ask('ask', input.value.trim());
    };
    input.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) submit(e);
    };
    input.oninput = () => {
      draft = input.value;
    };
    host.querySelector('form').onsubmit = submit;
    for (const b of host.querySelectorAll('[data-prompt]'))
      b.onclick = () => ask(b.dataset.prompt, tasks[b.dataset.prompt][0]);
    on('tutor-manage', () => {
      stop();
      inspect();
    });
    on('tutor-stop', stop);
    on('tutor-clear', () => {
      clear();
      chat();
    });
    drawThread();
    controls();
    modal.scrollTop = 0;
  }
  function controls(statusText) {
    if (!alive() || !$('#tutor-status')) return;
    const busy = !!pending;
    $('#tutor-send').hidden = busy;
    $('#tutor-stop').hidden = !busy;
    for (const b of host.querySelectorAll('[data-prompt]')) b.disabled = busy;
    $('#tutor-status').textContent = statusText || 'On device · AI can make mistakes. Check the source.';
  }
  const last = () => host.querySelector('.tutor-thread');
  function goBottom() {
    const list = last();
    if (list) list.scrollTop = list.scrollHeight;
  }
  function drawThread() {
    if (!last()) return;
    if (!thread.length) {
      last().innerHTML =
        '<div class="tutor-welcome">' +
        sprite(2, 72) +
        '<h3>' +
        (context.correction ? 'Review this answer' : 'What would you like to learn?') +
        '</h3><p>' +
        (context.correction
          ? 'Get a step-by-step explanation without changing your score.'
          : 'Ask a question or try a practice prompt. You can check the exact passages used in each reply.') +
        '</p><small>For study only. Check medical details against your course materials.</small></div>';
      return;
    }
    last().innerHTML = thread
      .map((t) => {
        const card = t.card;
        const body = card
          ? '<b>' +
            h(card.front) +
            '</b><details class="tutor-card"><summary>Reveal answer</summary><p>' +
            h(card.back) +
            '</p></details>'
          : h(t.answer);
        return (
          '<article class="tutor-turn"><p class="tutor-user">' +
          h(t.question) +
          '</p>' +
          '<div class="tutor-response"><div class="tiny">' +
          ic('Sparkles', 14) +
          ' Qwen3</div><div class="tutor-output">' +
          body +
          '</div>' +
          (t.note ? '<p class="tutor-notice">' + h(t.note) + '</p>' : '') +
          '<details class="tutor-evidence"><summary>' +
          t.sources.length +
          ' study excerpt' +
          (t.sources.length === 1 ? '' : 's') +
          '</summary>' +
          t.sources
            .map((s, i) => '<div><b>[' + (i + 1) + '] ' + h(s.label) + '</b><p>' + h(s.body) + '</p></div>')
            .join('') +
          '</details></div></article>'
        );
      })
      .join('');
    goBottom();
  }
  function finish(note = '', failed = false) {
    if (!pending) return;
    const t = pending;
    pending = null;
    clearTimeout(timeout);
    t.answer = plainAnswer(t.raw);
    t.note = note;
    if (!t.answer && !note) t.note = 'No answer was generated. Try a more specific question.';
    if (!failed && t.answer) {
      if (t.practice) t.card = practiceCard(t.answer);
      previous = { question: t.question, answer: t.answer };
      idle = setTimeout(endWorker, 120000);
    } else endWorker();
    drawThread();
    controls(t.note || 'Answer ready · Check it against the excerpts.');
    if (t.card)
      last().querySelector('.tutor-turn:last-child .tutor-card summary')?.focus({ preventScroll: true });
  }
  function stop() {
    if (pending) finish('Stopped.', true);
    endWorker();
  }
  function ask(mode, question) {
    if (!alive() || !enabled || pending || !last()) return;
    const request = tutorRequest(context, mode, question, previous);
    if (!request) return controls('No text found. Add a transcription or try another lesson.');
    if (mode === 'ask') {
      draft = '';
      $('#tutor-question').value = '';
    }
    clearTimeout(idle);
    const practice = ['quiz', 'card'].includes(mode);
    pending = { question, sources: request.sources, answer: '', raw: '', practice };
    thread = [...thread.slice(-11), pending];
    drawThread();
    controls(worker ? 'Preparing your answer…' : 'Loading Qwen3 on this device…');
    const resetTimer = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => finish(problems.timeout, true), 180000);
    };
    resetTimer();
    try {
      if (!worker) {
        const raw = atob(assets.tutorWorker);
        const bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([gunzipSync(bytes)], { type: 'text/javascript' }));
        try {
          worker = new Worker(url);
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      const active = worker,
        turn = pending;
      const relevant = () => alive() && active === worker && turn === pending;
      worker.onerror = worker.onmessageerror = () => {
        if (relevant()) finish(problems.load, true);
      };
      worker.onmessage = ({ data: { type, value } }) => {
        if (!relevant()) return;
        resetTimer();
        if (type === 'loading') controls('Loading local files · ' + value + '%');
        if (type === 'ready') controls(practice ? 'Making a practice card…' : 'Writing an answer…');
        if (type === 'token') {
          turn.raw += value;
          if (!practice) {
            const list = last(),
              nearEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 95;
            list.querySelector('.tutor-turn:last-child .tutor-output').textContent = plainAnswer(turn.raw);
            if (nearEnd) goBottom();
          }
        }
        if (type === 'done')
          finish(value === 'length' ? 'Length limit reached. Ask a shorter follow-up to continue.' : '');
        if (type === 'error') finish(problems[value] || problems.answer, true);
      };
      worker.postMessage({ type: 'ask', messages: request.messages });
    } catch {
      finish(problems.load, true);
    }
  }

  inspect(true);
}
