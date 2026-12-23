# Modelo que detecta si la foto es de una prenda

Corre en el navegador, sin mandar la foto a ningún lado. Lo usa `src/lib/photo/garment-check.web.ts`.

- `garment-check/`: MobileNet V2 1.0 224 entrenado con ImageNet, de Google (Apache 2.0). Sale de `https://storage.googleapis.com/tfjs-models/savedmodel/mobilenet_v2_1.0_224/`, con los pesos pasados de 32 a 8 bits para que baje de 14 MB a 3,6 MB.
- `tfjs/`: los `.wasm` de `@tensorflow/tfjs-backend-wasm` (Apache 2.0). Tienen que ser de la misma versión que el paquete: si se actualiza, copialos de nuevo desde `node_modules/@tensorflow/tfjs-backend-wasm/dist/`.
