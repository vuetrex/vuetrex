import { computed, ReactiveEffect, shallowRef, triggerRef } from 'vue'

// Bound the number of Vue subscriptions while keeping sparse reads local.
export const blockSize = 32

/** Cache failures as values so Vue cannot serve the last successful result on retry. */
export function channelValue<T>(read: () => T): { readonly value: T } {
    const result = computed(() => {
        try {
            return { ok: true as const, value: read() }
        } catch (error) {
            return { ok: false as const, error }
        }
    })
    return {
        get value() {
            const current = result.value
            if (!current.ok) throw current.error
            return current.value
        },
    }
}

/** Coalesce dependency invalidations into the host's existing post-flush effect. */
export class ChannelQueue {
    private initial = true
    private readonly signal = shallowRef(0)
    private readonly effects: ReactiveEffect<void>[] = []
    private readonly pending = new Set<ReactiveEffect<void>>()

    add(update: () => void): void {
        const effect = new ReactiveEffect(update)
        effect.scheduler = () => {
            const wake = !this.pending.size
            this.pending.add(effect)
            if (wake) triggerRef(this.signal)
        }
        this.effects.push(effect)
    }

    flush(): boolean {
        void this.signal.value
        let ran = false
        try {
            for (const effect of this.initial ? this.effects : this.pending) {
                // Computed parameters may invalidate and then resolve to the same value.
                if (!this.initial && !effect.dirty) continue
                effect.run()
                ran = true
            }
            this.initial = false
            return ran
        } catch (error) {
            // A failed field may interrupt the first pass before later blocks
            // subscribe. Retry the whole queue when the input is corrected.
            this.initial = true
            throw error
        } finally {
            this.pending.clear()
        }
    }

    clear(): void {
        for (const effect of this.effects) effect.stop()
        this.initial = true
        this.effects.length = 0
        this.pending.clear()
    }
}
