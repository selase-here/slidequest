# AI Tutor

![The opt-in screen with download size, privacy details and browser check](tutor-setup.png)

## What the tutor can read

On a study page the app selects short passages from the current quest. Typed questions can find matching passages on other pages of the same deck. With **Explain it my way** open, the selected linked notebook page is included. The tutor reads the reviewed transcription of an image. It cannot inspect diagrams, interpret scans directly or see another person’s materials.

**Revision plan** prioritises topics marked for practice in this quest. **Explain my answer** uses an already answered challenge, your choice, the expected answer and the game’s explanation. The tutor has no role in grading. Its replies can be inaccurate even when quotations are shown. The expandable excerpts show what was supplied to the model. They do not guarantee that every claim is supported.

The tutor uses the last completed exchange for follow-up questions. Short, specific questions work best. Chat history stays in memory during the session. Clear it with **Clear chat** or close the panel. Your study progress and saved notebooks are managed separately.

## Before downloading

- Try a current desktop version of Chrome or Edge with graphics acceleration enabled. A compatible WebGPU adapter with half-precision support, sufficient browser storage and about 2 GB of available graphics memory are needed. The initial check cannot guarantee that enough memory will be available during generation.
- The app checks capabilities when you open AI Tutor. It makes no model request until you choose the download button. The [model files](https://huggingface.co/mlc-ai/Qwen3-1.7B-q4f16_1-MLC/tree/80b3abcec6c3b3f5355dc0cc99cc4fb578f192bc) and the compiled [WebGPU library](https://github.com/mlc-ai/binary-mlc-llm-libs) total 986,150,347 bytes before transfer overhead. Failed or interrupted transfers may use extra data.
- Just like any download, the file hosts can see network details such as the requester’s IP address. SlideQuest sends no questions, slides or account credentials to those hosts. It has no cloud answer service.
- The model stays in browser storage. For offline use, open your saved HTML in the same browser and profile after installation. A hosted page still needs a way to load its HTML. A different site, profile or browser may need its own download. Browser cleanup or low disk space may evict cached data. If files are missing, the app waits for your choice before downloading again.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| Device check fails | Use a supported browser with acceleration enabled or continue without AI. For a hosted copy, use HTTPS. |
| Progress stops | Pause or close the panel. Reconnect, open **AI Tutor** and select **Resume download**. Completed chunks are kept. A server that declines a range request may require restarting the interrupted file. |
| Too little storage | Free up space and try again. Private browsing and storage restrictions may prevent installation. |
| Model cannot start | Close other GPU-heavy apps and try again. Use **Settings** to switch it off or remove the files. |
| No study text | Select a text page or add a reviewed transcription. A picture alone gives the tutor no usable text. |
| Answer is questionable | Open the excerpts and check the original lecture. Do not use AI for diagnosis or treatment. |

## Implementation

The app embeds [WebLLM](https://github.com/mlc-ai/web-llm) and uses a 4-bit version of [Qwen3 1.7B](https://huggingface.co/Qwen/Qwen3-1.7B). The full language model is separate from both the HTML and the repository. A fixed [file manifest](../src/tutor-files.js) supplies download addresses, sizes and digests. Transfers are stored in 4 MiB chunks. The app verifies each complete file during installation and before the engine consumes it. The [worker](../src/tutor-worker.js) uses a [local cache reader](../src/tutor-local.js). Missing files interrupt loading. There is no automatic cloud fallback.

The included tests use no live model downloads. They exercise storage and prompts, run the bundled worker against a missing cache, and use a simulated GPU and scripted replies to cover interactions without a large download. To assess actual output separately on a compatible device, enable the tutor, open **Operating systems → Who gets the CPU next?** and ask how much work remains after a 3-second turn on a 7-second job. Check for 4 seconds, open the supporting passage, then try a follow-up with the network disconnected.
