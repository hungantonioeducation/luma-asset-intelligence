# Third-party notices

## Background-removal runtime

Luma loads `@planby-tech/rmbg-webgpu` version 0.2.1 at runtime from esm.sh and the package's U²-Netp ONNX model from jsDelivr (`models/u2netp.onnx`). The package is licensed under MIT AND Apache-2.0. Its third-party model notice identifies the U²-Netp ONNX model as Apache-2.0, originating from [xuebinqin/U-2-Net](https://github.com/xuebinqin/U-2-Net) and distributed in the package from a rembg release artifact. The package includes its own notices and license texts at [npm](https://www.npmjs.com/package/@planby-tech/rmbg-webgpu).

The package depends on `onnxruntime-web` 1.27.0. The browser downloads the U²-Netp model and ONNX Runtime WASM fallback assets from jsDelivr; `wasmPaths` is explicitly set to the versioned runtime distribution directory. The source photo is passed only to local browser inference and is not uploaded to either CDN or a background-removal service.

## Scope

Automatic background removal applies to newly selected **item photo files** in the asset form. Receipt photos are intentionally preserved unmodified, as removing their background would alter the document. Existing photos, remote image URLs, and images inside imported backups are not automatically reprocessed.
