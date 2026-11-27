export type Source = 'mic' | 'tab'

const SEGMENT_MS = 5000
/** Below this peak level (0 to 1) a segment is treated as silence and is not sent to the server. */
const SILENCE_PEAK = 0.04

function pickMime(): string | undefined {
  const options = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
  return options.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m))
}

export function canListen(): boolean {
  return typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
}

/** Asks the browser for audio. "tab" captures a meeting tab, and the person must tick "Share tab audio". */
export async function openStream(source: Source): Promise<MediaStream> {
  if (source === 'mic') {
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
  }
  if (!navigator.mediaDevices.getDisplayMedia) throw new Error('This browser cannot share tab audio. Use Chrome or Edge on a computer, or choose the microphone.')
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
  stream.getVideoTracks().forEach((t) => t.stop())
  if (stream.getAudioTracks().length === 0) {
    stream.getTracks().forEach((t) => t.stop())
    throw new Error('No audio was shared. Choose a browser tab and tick "Share tab audio".')
  }
  return new MediaStream(stream.getAudioTracks())
}

/**
 * Records the stream in short, complete files (each one starts with its own header, so the server can read it)
 * and calls `onSegment` with each one. `blob` is null when the segment was silent.
 */
export class Listener {
  private recorder: MediaRecorder | null = null
  private ctx: AudioContext | null = null
  private active = false

  constructor(
    private stream: MediaStream,
    private onSegment: (blob: Blob | null) => void,
    private onEnd: () => void,
  ) {}

  start(): void {
    this.active = true
    this.stream.getAudioTracks().forEach((t) => t.addEventListener('ended', () => this.stop()))
    this.next()
  }

  private next(): void {
    if (!this.active) return
    const mime = pickMime()
    const rec = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined)
    const chunks: Blob[] = []
    let peak = 0
    const meter = this.meter(() => rec.state === 'recording', (p) => (peak = Math.max(peak, p)))
    rec.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data)
    rec.onstop = () => {
      meter()
      const blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' })
      this.onSegment(peak < SILENCE_PEAK || blob.size < 1500 ? null : blob)
      if (this.active) this.next()
      else this.onEnd()
    }
    rec.start()
    this.recorder = rec
    setTimeout(() => rec.state === 'recording' && rec.stop(), SEGMENT_MS)
  }

  /** Measures the loudest moment of the current segment. Returns a function that stops measuring. */
  private meter(isOn: () => boolean, report: (peak: number) => void): () => void {
    try {
      this.ctx ??= new AudioContext()
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined)
      const src = this.ctx.createMediaStreamSource(this.stream)
      const analyser = this.ctx.createAnalyser()
      analyser.fftSize = 1024
      src.connect(analyser)
      const data = new Uint8Array(analyser.fftSize)
      const timer = setInterval(() => {
        if (!isOn()) return
        // A browser can keep the meter paused. Then we cannot tell silence apart, so send the segment.
        if (this.ctx?.state !== 'running') return report(1)
        analyser.getByteTimeDomainData(data)
        let max = 0
        for (const v of data) max = Math.max(max, Math.abs(v - 128) / 128)
        report(max)
      }, 120)
      return () => {
        clearInterval(timer)
        src.disconnect()
      }
    } catch {
      // Without a level meter every segment is sent. That is slower but still correct.
      report(1)
      return () => undefined
    }
  }

  stop(): void {
    if (!this.active) return
    this.active = false
    if (this.recorder?.state === 'recording') this.recorder.stop()
    else this.onEnd()
    this.stream.getTracks().forEach((t) => t.stop())
    void this.ctx?.close()
    this.ctx = null
  }
}
