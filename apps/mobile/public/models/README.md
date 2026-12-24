# Modelos para las fotos de prendas

Corren en el navegador, sin mandar la foto a ningún lado. Los usa `src/lib/photo/vision.worker.ts`.

- `garment-check/`: detecta si hay una prenda y describe cómo se ve, para encontrar repetidas. Es MobileNet V2 1.0 224 entrenado con ImageNet, de Google (Apache 2.0). Sale de `https://storage.googleapis.com/tfjs-models/savedmodel/mobilenet_v2_1.0_224/`, con los pesos pasados de 32 a 8 bits para que baje de 14 MB a 3,6 MB.
- `tfjs/`: los `.wasm` de `@tensorflow/tfjs-backend-wasm` (Apache 2.0). Tienen que ser de la misma versión que el paquete: si se actualiza, copialos de nuevo desde `node_modules/@tensorflow/tfjs-backend-wasm/dist/`.
- `background/`: U²-Net-P, de Xuebin Qin y otros (Apache 2.0), que separa la prenda del fondo. Sale de `https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx`, pasado al formato de TensorFlow.js y con los pesos de 32 a 16 bits (2,3 MB).
