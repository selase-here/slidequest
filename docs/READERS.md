# Offline text readers

SlideQuest bundles two readers. Neither needs a network request during study. The build includes the models, worker scripts, fonts and runtime binaries in the HTML.

## Printed slides and pages

The upload screen uses PDF.js for PDF text and page rendering. PowerPoint imports read text and supported raster images directly from the presentation package. For printed images and scanned pages, SlideQuest runs Tesseract.js with its English LSTM language data in a worker.

## Handwritten notes

Notebook uses a separate English reader. The first model detects possible lines. The second recognises text from each region. The worker orders the results, combines neighbouring regions, and flags lines with a lower average recognition score. A high score can still hide transcription errors.

| Local model | Upstream project and revision | SHA-256 of the ONNX file |
| --- | --- | --- |
| [Line detector](../models/detector.onnx) | [PaddlePaddle PP-OCRv5 mobile detector](https://huggingface.co/PaddlePaddle/PP-OCRv5_mobile_det_onnx/tree/e6f4fa85f00e168c862bc462aebca69eef9b3d3d) | `a431985659dc921974177a95adcfbb90fd9e51989a5e04d70d0b75f597b6e61d` |
| [English text recognizer](../models/recognizer.onnx) | [PaddlePaddle English PP-OCRv5 mobile recognizer](https://huggingface.co/PaddlePaddle/en_PP-OCRv5_mobile_rec_onnx/tree/3fafbc3b5dcf93dd72add9f48368be8a3a2cd33b) | `b5f833dfc5d0eb71da397b4efa06ebeee9b431b690a47d6af40d77d8eabc557f` |

Both PaddlePaddle model repositories identify their license as Apache-2.0. The ONNX files and their YAML configurations are stored in [models](../models/). The [build step](../tools/ink.mjs) verifies both weight files before packaging them and reads the symbol table from the recognizer configuration. [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) runs locally with a single WebAssembly thread. Its [license](../licenses/onnx-LICENSE) and [third-party notices](../licenses/onnx-ThirdPartyNotices.txt) accompany the project.

## Practical limits

- Take one page at a time, with good lighting and the page facing the camera. Single-column English text works best. The handwriting reader processes the first 120 detected lines. Check handwriting, equations, units and proper names against the photo.
- Large pictures are reduced to at most 2,400 pixels on their longest edge. The app stores the reviewed copy and its text in browser storage. Keep your originals.
- Camera opens the device’s photo picker. Browser and device support determine whether it offers a live camera or saved files. Typing works even if the photo reader is unavailable.
- The editor asks you to review the transcription before saving. **Save text copy** exports only the reviewed text. The downloaded text omits the pictures, progress and quizzes.

See [all third-party notices](../THIRD_PARTY_NOTICES.txt) and the [synthetic sample page](../art/handwriting.webp).
