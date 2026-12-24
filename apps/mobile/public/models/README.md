# Modelos para las fotos de prendas

Corren en el navegador, sin mandar la foto a ningún lado. Los usa `src/lib/photo/vision.worker.ts`.

- `garment-check/`: detecta si hay una prenda y describe cómo se ve, para encontrar repetidas. Es MobileNet V2 1.0 224 entrenado con ImageNet, de Google (Apache 2.0). Sale de `https://storage.googleapis.com/tfjs-models/savedmodel/mobilenet_v2_1.0_224/`, con los pesos pasados de 32 a 8 bits para que baje de 14 MB a 3,6 MB.
- `tfjs/`: los `.wasm` de `@tensorflow/tfjs-backend-wasm` (Apache 2.0). Tienen que ser de la misma versión que el paquete: si se actualiza, copialos de nuevo desde `node_modules/@tensorflow/tfjs-backend-wasm/dist/`.
- `background/`: U²-Net-P, de Xuebin Qin y otros (Apache 2.0), que separa la prenda del fondo. Sale de `https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx`, pasado al formato de TensorFlow.js y con los pesos de 32 a 16 bits (2,3 MB).
- `people/`: encuentra la piel y el pelo, para saber si alguien tiene puesta la prenda. Es SelfieMulticlass (256x256) de MediaPipe, de Google (Apache 2.0). Sale de `https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite`, pasado al formato de TensorFlow.js y a 8 bits (4,2 MB). Se usa solo el modelo, sin la librería de MediaPipe.
- `clothes/`: separa la ropa de quien la tiene puesta, en parte de arriba, parte de abajo y cuerpo entero. Es [cloth-segmentation](https://github.com/levindabhi/cloth-segmentation), de Levin Dabhi (MIT), entrenado con las fotos de la competencia iMaterialist 2019. Sale de `https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_cloth_seg.onnx`. Se achicó de 176 a 29 MB: trabaja con fotos de 320x320, las capas grandes se aproximan con dos más chicas (quedándose con el 99% de la variación de su salida) y los pesos van en 8 bits, con una escala por canal. Se baja solo la primera vez que aparece una prenda puesta.

El navegador guarda `people/` y `clothes/` por un año (`vercel.json`). Si cambiás uno de esos modelos, cambiale también el nombre a su carpeta.
