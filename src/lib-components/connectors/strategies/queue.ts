/** Min-heap for bounded route searches; avoids sorting the entire frontier at every step. */
export class SearchQueue<T> {
    private readonly values: T[] = []
    constructor(private readonly compare: (a: T, b: T) => number) {}
    get length(): number { return this.values.length }

    push(value: T): void {
        let index = this.values.length
        this.values.push(value)
        while (index > 0) {
            const parent = Math.floor((index - 1) / 2)
            if (this.compare(this.values[parent], value) <= 0) break
            this.values[index] = this.values[parent]
            index = parent
        }
        this.values[index] = value
    }

    pop(): T | undefined {
        const first = this.values[0], last = this.values.pop()
        if (this.values.length && last !== undefined) {
            let index = 0
            while (index * 2 + 1 < this.values.length) {
                let child = index * 2 + 1
                if (child + 1 < this.values.length && this.compare(this.values[child + 1], this.values[child]) < 0) child++
                if (this.compare(last, this.values[child]) <= 0) break
                this.values[index] = this.values[child]
                index = child
            }
            this.values[index] = last
        }
        return first
    }
}
