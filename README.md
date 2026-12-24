# Christmas Cabin RT

A Christmas tree in a snowed-in log cabin, made with three.js and lit in real time by ThreeRT's hybrid ray tracing. Nothing is baked: change a light and the whole room follows.

![The tree beside the fireplace](docs/cover.jpg)

- Drag to look around, scroll to zoom.
- Drag an ornament to hang it somewhere else, or add a new one.
- Switch the string lights between warm white, colour and off, and set their brightness.
- Light the fire or put it out.
- In ThreeRT, press **T** to turn ray tracing on and off.

## Run

In a browser with WebGPU, with ordinary shadow maps:

```sh
npm install
npm run dev
```

With ray tracing, from a ThreeRT checkout next to this folder:

```sh
node tools/build.ts --renderer hybrid --project ../ChristmasCabinRT --upscaler dlss --with-dlss
```
