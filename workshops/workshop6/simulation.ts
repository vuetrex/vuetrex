/** Gray–Scott chemistry on a periodic surface. No renderer or Vue dependencies. */
export const CHEMISTRIES = {
  coral: { feed: 0.03, kill: 0.057, title: 'Coral', description: 'Islands grow, divide, and colonize the surface.' },
  labyrinth: { feed: 0.037, kill: 0.060, title: 'Labyrinth', description: 'Wandering boundaries weave a living fingerprint.' },
  mitosis: { feed: 0.0367, kill: 0.0649, title: 'Mitosis', description: 'Solitary cells multiply into constellations.' },
} as const
export type Chemistry = keyof typeof CHEMISTRIES

export class Morphogenesis {
  readonly count: number
  a: Float32Array
  b: Float32Array
  /** Permanent mineral deposition and transient excitation share the chemical lattice. */
  readonly memory: Float32Array
  readonly excitation: Float32Array
  private phase: Uint8Array
  private nextPhase: Uint8Array
  private waveTicks = 0
  private readonly pacemakers = new Map<number, number>()
  get sourceCount() { return this.pacemakers.size }
  get rememberedFraction() {
    let remembered = 0
    for (const value of this.memory) if (value > 0.05) remembered++
    return remembered / this.count
  }
  private nextA: Float32Array
  private nextB: Float32Array
  private readonly neighbors: Int32Array
  steps = 0
  feed: number = CHEMISTRIES.coral.feed
  kill: number = CHEMISTRIES.coral.kill

  constructor(readonly width = 112, readonly height = 28, seed = 17) {
    this.count = width * height
    this.a = new Float32Array(this.count)
    this.b = new Float32Array(this.count)
    this.memory = new Float32Array(this.count)
    this.excitation = new Float32Array(this.count)
    this.phase = new Uint8Array(this.count)
    this.nextPhase = new Uint8Array(this.count)
    this.nextA = new Float32Array(this.count)
    this.nextB = new Float32Array(this.count)
    this.neighbors = new Int32Array(this.count * 8)
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      let k = (y * width + x) * 8
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        this.neighbors[k++] = ((y + dy! + height) % height) * width + (x + dx! + width) % width
      }
    }
    this.reset(seed)
  }

  reset(seed = 17) {
    this.a.fill(1)
    this.b.fill(0)
    this.steps = 0
    this.waveTicks = 0
    this.pacemakers.clear()
    this.memory.fill(0)
    this.excitation.fill(0)
    this.phase.fill(0)
    this.nextPhase.fill(0)
    let state = seed >>> 0
    const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296 }
    for (let i = 0; i < 24; i++) this.seed(Math.floor(random() * this.width), Math.floor(random() * this.height), 1.6 + random() * 1.4)
  }

  seed(x: number, y: number, radius = 3) {
    for (let dy = -Math.ceil(radius); dy <= radius; dy++) for (let dx = -Math.ceil(radius); dx <= radius; dx++) {
      if (dx * dx + dy * dy > radius * radius) continue
      const i = ((Math.round(y) + dy + this.height) % this.height) * this.width + (Math.round(x) + dx + this.width) % this.width
      this.a[i] = 0.5
      this.b[i] = 0.28
    }
  }

  /** A touch creates a durable oscillator; ordinary chemical seeds do not. */
  inoculate(x: number, y: number, radius = 4) {
    this.seed(x, y, radius)
    x = ((Math.round(x) % this.width) + this.width) % this.width
    y = ((Math.round(y) % this.height) + this.height) % this.height
    const center = y * this.width + x
    // Retouching restarts the same source rather than allocating another one.
    this.pacemakers.set(center, this.waveTicks + 80)
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      const d = Math.hypot(dx, dy)
      if (d > radius) continue
      const i = ((y + dy + this.height) % this.height) * this.width + (x + dx + this.width) % this.width
      this.memory[i] = Math.max(this.memory[i]!, 0.7 * (1 - d / (radius + 1)))
      if (d <= 1.5) { this.phase[i] = 1; this.excitation[i] = 1 }
    }
  }

  private advanceWave() {
    this.waveTicks++
    // Local excitable-medium rule: a front activates resting neighbors. A fired
    // cell then refuses new fronts for 24 ticks, so fronts annihilate on contact.
    for (let i = 0; i < this.count; i++) {
      const state = this.phase[i]!
      let next = state > 0 ? (state < 24 ? state + 1 : 0) : 0
      if (state === 0) {
        let incoming = 0
        for (let j = 0; j < 8; j++) {
          const neighbor = this.phase[this.neighbors[i * 8 + j]!]!
          if (neighbor === 1 || neighbor === 2) incoming += j < 4 ? 1 : 0.35
        }
        if (incoming >= 0.9 + this.memory[i]! * 0.15) next = 1
      }
      this.nextPhase[i] = next
    }
    for (const [index, beat] of this.pacemakers) if (this.waveTicks >= beat) {
      this.nextPhase[index] = 1
      this.pacemakers.set(index, this.waveTicks + 80)
    }
    for (let i = 0; i < this.count; i++) if (this.nextPhase[i] === 1) {
      this.excitation[i] = 1
      // Chemistry controls how much mineral a passing front deposits.
      this.memory[i] = Math.min(1, this.memory[i]! + Math.max(0, this.b[i]! - 0.12) * 0.7)
    }
    const old = this.phase; this.phase = this.nextPhase; this.nextPhase = old
  }

  step(iterations = 1) {
    for (let n = 0; n < iterations; n++) {
      const { a, b, nextA, nextB, neighbors, feed, kill } = this
      for (let i = 0; i < this.count; i++) {
        let la = 0, lb = 0
        for (let j = 0; j < 8; j++) {
          const k = neighbors[i * 8 + j]!, weight = j < 4 ? 0.2 : 0.05
          // Symmetric permeability: deposited boundaries impede transport,
          // without creating mass in a uniform concentration field.
          const permeability = 1 - 0.45 * Math.abs(this.memory[k]! - this.memory[i]!)
          la += (a[k]! - a[i]!) * weight * permeability
          lb += (b[k]! - b[i]!) * weight * permeability
        }
        const localFeed = feed + this.memory[i]! * 0.007
        const localKill = kill + this.memory[i]! * 0.002
        this.excitation[i] *= 0.988
        const reaction = a[i]! * b[i]! * b[i]!
        nextA[i] = Math.max(0, Math.min(1, a[i]! + la - reaction + localFeed * (1 - a[i]!)))
        nextB[i] = Math.max(0, Math.min(1, b[i]! + 0.5 * lb + reaction - (localKill + localFeed) * b[i]!))
      }
      this.a = nextA; this.nextA = a
      this.b = nextB; this.nextB = b
      this.steps++
      if (this.steps % 8 === 0) this.advanceWave()
    }
  }

  get coverage() {
    let active = 0
    for (const value of this.b) if (value > 0.15) active++
    return active / this.count
  }
}
