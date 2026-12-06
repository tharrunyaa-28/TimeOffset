export class AssetManager {
  constructor({ ImageClass = globalThis.Image, AudioClass = globalThis.Audio } = {}) {
    this.ImageClass = ImageClass;
    this.AudioClass = AudioClass;
    this.images = new Map();
    this.audio = new Map();
  }

  loadImage(source) {
    return this.load(this.images, source, () => {
      if (typeof this.ImageClass !== "function") {
        throw new Error("Image loading is not supported in this environment.");
      }

      return new Promise((resolve, reject) => {
        const image = new this.ImageClass();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`Unable to load image: ${source}`));
        image.src = source;
      });
    });
  }

  loadAudio(source) {
    return this.load(this.audio, source, () => {
      if (typeof this.AudioClass !== "function") {
        throw new Error("Audio loading is not supported in this environment.");
      }

      return new Promise((resolve, reject) => {
        const audio = new this.AudioClass();
        audio.preload = "auto";
        audio.oncanplaythrough = () => resolve(audio);
        audio.onerror = () => reject(new Error(`Unable to load audio: ${source}`));
        audio.src = source;
        audio.load();
      });
    });
  }

  load(cache, source, createAsset) {
    if (typeof source !== "string" || source.trim() === "") {
      return Promise.reject(new TypeError("An asset URL is required."));
    }
    if (cache.has(source)) {
      return cache.get(source);
    }

    const promise = Promise.resolve()
      .then(createAsset)
      .catch((error) => {
        cache.delete(source);
        throw error;
      });
    cache.set(source, promise);
    return promise;
  }
}
