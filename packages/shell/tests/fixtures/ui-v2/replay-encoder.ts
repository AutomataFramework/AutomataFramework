// Hold the encoder at three seconds so all themes see the same frame, even on devices without video support.
export { AudioBufferSource, BufferTarget, Mp4OutputFormat, Quality } from '../../../src/film/encode.ts'

export const canEncodeVideo = () => true
export const getFirstEncodableAudioCodec = () => null

export class Output {
  addVideoTrack() {}
  start() {}
  cancel() {}
  finalize() {}
}

export class CanvasSource {
  add(seconds: number) {
    if (seconds >= 3)
      return new Promise<void>((resolve) => document.addEventListener('click', () => resolve(), { once: true }))
    return Promise.resolve()
  }
}
