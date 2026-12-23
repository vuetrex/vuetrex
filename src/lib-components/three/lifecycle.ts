import gsap from 'gsap'

const FRAME_MS = 1000 / 25

export default class LifeCycle {

    private animations: ((timer: number, tick: number) => void)[] = []
    private nextFrame = FRAME_MS

    // Exposed so Scene can read timer.current for camera animation timing
    readonly lifecycle = {
        paused: true,
        tick: 0,
        timer: { current: 0 }
    }

    private readonly tickerFn = (_time: number, deltaTime: number) => {
        if (this.lifecycle.paused) return
        this.lifecycle.timer.current += deltaTime
        const now = this.lifecycle.timer.current
        if (now < this.nextFrame) return

        // Keep the scene on its own 25 Hz clock. Skip missed frames without losing elapsed time.
        this.nextFrame = now - (now % FRAME_MS) + FRAME_MS
        const tick = ++this.lifecycle.tick
        this.animations.forEach(fn => fn(now, tick))
        this.render()
    }

    render() {}

    start() {
        if (!this.lifecycle.paused) return
        // Subscribe only after scene initialization. GSAP may tick synchronously on wake.
        gsap.ticker.add(this.tickerFn)
        this.lifecycle.paused = false
    }

    pause() {
        if (this.lifecycle.paused) return
        this.lifecycle.paused = true
        gsap.ticker.remove(this.tickerFn)
    }

    unpause() {
        this.start()
    }

    registerAnimation(fn: (timer: number, tick: number) => void): () => void {
        this.animations.push(fn)
        return () => {
            const index = this.animations.indexOf(fn)
            // A completed animation may unsubscribe during the frame. Keep the current iteration stable.
            if (index >= 0) this.animations = this.animations.filter((_, i) => i !== index)
        }
    }

    stopRenderLoop() {
        this.pause()
    }
}
