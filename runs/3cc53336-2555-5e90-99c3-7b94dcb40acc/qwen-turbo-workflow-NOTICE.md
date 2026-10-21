# Qwen Image 2.1 Turbo workflow provenance

The operator-approved API graph adapts the stock ComfyUI Qwen2.1 workflow to a GGUF generator, CPU INT8 ConvRot text encoder, the already installed VAE and the Turbo checkpoint’s exact ManualSigmas schedule. It replaces the older KSampler with RandomNoise, CFGGuider, KSamplerSelect, ManualSigmas and SamplerCustomAdvanced, retaining one image per request.

Upstream template: https://github.com/Comfy-Org/workflow_templates/blob/0cf483d1dcb548b8b8d3f38ddf0ff41c89896cdb/templates/image_qwen_image_2_1_turbo_t2i.json

Model: https://huggingface.co/unsloth/Qwen-Image-2.1-Turbo-GGUF/tree/5d1f9f759ea877ae556cda88dbec958b62ad3809

This MIT notice covers the adapted workflow material. Model weights and outputs retain separate upstream terms; it does not replace the Qwen research license.

MIT License

Copyright (c) 2023-present Comfy Org

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
