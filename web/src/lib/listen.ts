export type Source = 'mic' | 'tab'

/** Level (0 to 1) above which the audio counts as speech. */
const SPEECH_PEAK = 0.04
const POLL_MS = 100
/** A clip ends after this much quiet following speech. */
const END_SILENCE_MS = 700
/** The speaker has finished a whole question after this much quiet. It is measured from the last sound. */
const QUIET_MS = 700
const MAX_CLIP_MS = 20000
const MIN_SPEECH_MS = 500
/** A clip with no speech is dropped and restarted after this long, so memory stays small. */
const IDLE_RESTART_MS = 8000
/** Without a level meter, clips are cut by time. */
const FIXED_CLIP_MS = 6000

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

interface Clip {
  rec: MediaRecorder
  chunks: Blob[]
  startedAt: number
  speechMs: number
}

/**
 * Records the stream and cuts it where the speaker pauses, so one spoken question becomes one clip
 * (and one request to the server). `onClip` gets each clip. `onQuiet` fires once when the speaker has been
 * quiet for a while after a clip, which is when the question is over.
 */
export class Listener {
  private ctx: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private timer: ReturnType<typeof setInterval> | null = null
  private clip: Clip | null = null
  private active = false
  private lastLoudAt = 0
  private owesQuiet = false
  private mime = pickMime()

  constructor(
    private stream: MediaStream,
    private onClip: (blob: Blob) => void,
    private onQuiet: () => void,
    private onEnd: () => void,
  ) {}

  async start(): Promise<void> {
    this.active = true
    this.stream.getAudioTracks().forEach((t) => t.addEventListener('ended', () => this.stop()))
    try {
      this.ctx = new AudioContext()
      if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => undefined)
      if (this.ctx.state === 'running') {
        this.analyser = this.ctx.createAnalyser()
        this.analyser.fftSize = 1024
        this.ctx.createMediaStreamSource(this.stream).connect(this.analyser)
      }
    } catch {
      this.analyser = null
    }
    this.lastLoudAt = Date.now()
    this.clip = this.begin()
    this.timer = setInterval(() => this.tick(), POLL_MS)
  }

  private begin(): Clip {
    const rec = new MediaRecorder(this.stream, this.mime ? { mimeType: this.mime } : undefined)
    const clip: Clip = { rec, chunks: [], startedAt: Date.now(), speechMs: 0 }
    rec.ondataavailable = (e) => e.data.size > 0 && clip.chunks.push(e.data)
    rec.start()
    return clip
  }

  private level(): number {
    if (!this.analyser) return 1
    const data = new Uint8Array(this.analyser.fftSize)
    this.analyser.getByteTimeDomainData(data)
    let max = 0
    for (const v of data) max = Math.max(max, Math.abs(v - 128) / 128)
    return max
  }

  private tick(): void {
    const clip = this.clip
    if (!this.active || !clip) return
    const now = Date.now()
    const age = now - clip.startedAt

    if (!this.analyser) {
      // No level meter: send fixed pieces and let the empty or filler text decide when a question ends.
      if (age >= FIXED_CLIP_MS) this.cut(true)
      return
    }

    if (this.level() > SPEECH_PEAK) {
      clip.speechMs += POLL_MS
      this.lastLoudAt = now
    }
    const quietFor = now - this.lastLoudAt
    if (clip.speechMs >= MIN_SPEECH_MS && (quietFor >= END_SILENCE_MS || age >= MAX_CLIP_MS)) {
      this.cut(true)
    } else if (clip.speechMs < MIN_SPEECH_MS && age >= IDLE_RESTART_MS) {
      this.cut(false)
    }
    if (this.owesQuiet && !this.hasSpeech() && quietFor >= QUIET_MS) {
      this.owesQuiet = false
      this.onQuiet()
    }
  }

  private hasSpeech(): boolean {
    return (this.clip?.speechMs ?? 0) >= MIN_SPEECH_MS
  }

  /** Ends the current clip, starts the next one straight away, and hands the finished clip on if it has speech. */
  private cut(emit: boolean): void {
    const old = this.clip
    if (!old) return
    this.clip = this.active ? this.begin() : null
    old.rec.onstop = () => {
      const blob = new Blob(old.chunks, { type: old.rec.mimeType || this.mime || 'audio/webm' })
      if (emit && blob.size >= 1500) {
        this.owesQuiet = true
        this.onClip(blob)
      }
      if (!this.active && !this.clip) this.onEnd()
    }
    if (old.rec.state === 'recording') old.rec.stop()
  }

  stop(): void {
    if (!this.active) return
    this.active = false
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    const last = this.clip
    this.clip = null
    if (last && last.rec.state === 'recording') {
      last.rec.onstop = () => this.onEnd()
      last.rec.stop()
    } else {
      this.onEnd()
    }
    this.stream.getTracks().forEach((t) => t.stop())
    void this.ctx?.close()
    this.ctx = null
  }
}
