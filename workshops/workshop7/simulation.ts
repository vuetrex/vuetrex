/** Pure, seeded café operations model. Coordinates are glTF world metres (Y up). */
export type Point = readonly [
    number,
    number
];
export type Phase = 'arriving' | 'queue' | 'ordering' | 'waiting' | 'pickup' | 'seating' | 'drinking' | 'leaving';
export interface Guest {
    id: string;
    x: number;
    z: number;
    angle: number;
    phase: Phase;
    route: Point[];
    born: number;
    until: number;
    seat: number;
    patience: number;
    drink: 'espresso' | 'latte';
    served: boolean;
}
export const SEATS: readonly Point[] = [[.806, -1.5], [1.906, -2.4], [-.294, -2.4], [.806, -3.4], [.639, 1.444], [1.88, .751], [-.285, .365], [.973, -.427]];
export const ENTRY: Point = [2.05, 2.1];
export const REGISTER: Point = [-.65, 1.3];
export const PICKUP: Point = [-.65, 3.35];
export const COLORS: Record<Phase, string> = { arriving: '#72b7c6', queue: '#e7b868', ordering: '#f3ce85', waiting: '#df8963', pickup: '#a4c5a0', seating: '#a4c5a0', drinking: '#a4c5a0', leaving: '#8997a3' };
// Furniture footprints plus body clearance; wall limits form the walkable envelope.
const obstacles = [[-2, -1, 1.01, 4], [-4, -2, 3, 4], [.1, 1.51, -3.1, -1.7], [.08, 1.51, -.13, 1.24], [.75, 1.42, 2.75, 3.4]];
const grid = .16, minX = -3.8, minZ = -3.75, nx = 38, nz = 48;
export function walkable(x: number, z: number): boolean {
    return x >= minX && x <= 2.15 && z >= minZ && z <= 3.8 && !obstacles.some(([a, b, c, d]) => x > a! - .12 && x < b! + .12 && z > c! - .12 && z < d! + .12);
}
/** Small deterministic 4-neighbour A*; no straight-line travel through tables/counter. */
export function route(from: Point, to: Point): Point[] {
    const cells: Point[] = [];
    for (let j = 0; j < nz; j++)
        for (let i = 0; i < nx; i++)
            if (walkable(minX + i * grid, minZ + j * grid))
                cells.push([i, j]);
    const nearest = (p: Point) => cells.reduce((best, c) => Math.hypot(minX + c[0] * grid - p[0], minZ + c[1] * grid - p[1]) < Math.hypot(minX + best[0] * grid - p[0], minZ + best[1] * grid - p[1]) ? c : best, cells[0]!);
    const key = (p: Point) => p[1] * nx + p[0], start = nearest(from), end = nearest(to), target = key(end);
    const valid = new Set(cells.map(key)), open = new Set([key(start)]), cost = new Map([[key(start), 0]]), parent = new Map<number, number>();
    while (open.size) {
        let current = -1, score = Infinity;
        for (const k of open) {
            const s = cost.get(k)! + Math.abs(k % nx - end[0]) + Math.abs(Math.floor(k / nx) - end[1]);
            if (s < score) {
                score = s;
                current = k;
            }
        }
        if (current === target) {
            const result: Point[] = [];
            let k = current;
            while (k !== key(start)) {
                result.unshift([minX + (k % nx) * grid, minZ + Math.floor(k / nx) * grid]);
                k = parent.get(k)!;
            }
            return result;
        }
        open.delete(current);
        for (const next of [current - 1, current + 1, current - nx, current + nx]) {
            if (!valid.has(next) || Math.abs(next % nx - current % nx) + Math.abs(Math.floor(next / nx) - Math.floor(current / nx)) !== 1)
                continue;
            const distance = cost.get(current)! + 1;
            if (distance < (cost.get(next) ?? Infinity)) {
                cost.set(next, distance);
                parent.set(next, current);
                open.add(next);
            }
        }
    }
    return [];
}
export class CafeSimulation {
    time = 0;
    guests: Guest[] = [];
    arrivals = 0;
    served = 0;
    lost = 0;
    revenue = 0;
    totalWait = 0;
    completed = 0;
    demand = 1.8;
    baristas = 1;
    machineDown = false;
    seatsEnabled = true;
    nextArrival = 0;
    private seed: number;
    private accumulator = 0;
    private arrivalSeed: number;
    private dwellSeed: number;
    private jobs: {
        id: string;
        left: number;
    }[] = [];
    events: {
        time: number;
        text: string;
    }[] = [];
    constructor(seed = 71) { this.seed = seed; this.arrivalSeed = (seed ^ 0xa5a5a5a5) >>> 0; this.dwellSeed = (seed ^ 0x5a5a5a5a) >>> 0; this.log('Doors open. First customers are on their way.'); this.arrive(); this.nextArrival = 9; }
    private random(stream: 'guest' | 'arrival' | 'dwell' = 'guest') {
        const field = stream === 'arrival' ? 'arrivalSeed' : stream === 'dwell' ? 'dwellSeed' : 'seed';
        this[field] = (Math.imul(this[field], 1664525) + 1013904223) >>> 0;
        return this[field] / 4294967296;
    }
    private log(text: string) { this.events.unshift({ time: this.time, text }); this.events.length = Math.min(7, this.events.length); }
    private go(g: Guest, p: Point) { g.route = route([g.x, g.z], p); }
    arrive() { if (this.guests.length >= 36) {
        this.lost++;
        return;
    } const g: Guest = { id: `guest-${++this.arrivals}`, x: ENTRY[0], z: ENTRY[1], angle: 0, phase: 'arriving', route: [], born: this.time, until: 0, seat: -1, patience: 160 + this.random() * 180, drink: this.random() < .65 ? 'latte' : 'espresso', served: false }; this.guests.push(g); this.go(g, [-.65, -1.25]); }
    rush() { for (let i = 0; i < 5; i++)
        this.arrive(); this.log('A group of five arrives. Watch the queue propagate.'); }
    get queue() { return this.guests.filter(g => g.phase === 'queue' || g.phase === 'arriving'); }
    get waiting() { return this.guests.filter(g => g.phase === 'waiting').length; }
    get occupied() { return this.guests.filter(g => g.seat >= 0).length; }
    get busy() { return this.jobs.length; }
    get meanWait() { return this.served ? this.totalWait / this.served : 0; }
    step(dt: number) {
        if (!Number.isFinite(dt) || dt <= 0)
            return;
        // Fixed integration keeps the same simulated shift at every playback speed.
        this.accumulator += dt;
        while (this.accumulator + 1e-9 >= .1) {
            this.tick(.1);
            this.accumulator = Math.max(0, this.accumulator - .1);
        }
    }
    private tick(dt: number) {
        this.time += dt;
        if (this.time >= this.nextArrival) {
            this.arrive();
            this.nextArrival = this.time - Math.log(Math.max(.001, this.random('arrival'))) * 60 / Math.max(.1, this.demand);
        }
        for (const g of this.guests) {
            let travel = dt * .72;
            while (g.route.length && travel > 0) {
                const p = g.route[0]!, dx = p[0] - g.x, dz = p[1] - g.z, d = Math.hypot(dx, dz);
                g.angle = Math.atan2(dx, dz);
                if (d <= travel) {
                    g.x = p[0];
                    g.z = p[1];
                    g.route.shift();
                    travel -= d;
                }
                else {
                    g.x += dx / d * travel;
                    g.z += dz / d * travel;
                    travel = 0;
                }
            }
            if (g.phase === 'arriving' && !g.route.length)
                g.phase = 'queue';
            if ((g.phase === 'queue' || g.phase === 'waiting' || g.phase === 'arriving') && this.time - g.born > g.patience) {
                g.phase = 'leaving';
                this.lost++;
                this.go(g, ENTRY);
                this.log(`${g.id.replace('guest-', 'Guest ')} leaves after waiting too long.`);
            }
            if (g.phase === 'ordering' && this.time >= g.until) {
                g.phase = 'waiting';
                this.go(g, [1.9, 1.65 + (Number(g.id.split('-')[1]) % 4) * .14]);
            }
            if (g.phase === 'pickup' && !g.route.length) {
                g.served = true;
                this.served++;
                this.revenue += g.drink === 'latte' ? 5.5 : 3.25;
                this.totalWait += this.time - g.born;
                const seat = this.seatsEnabled ? SEATS.findIndex((_, i) => !this.guests.some(o => o.seat === i)) : -1;
                if (seat >= 0) {
                    g.seat = seat;
                    g.phase = 'seating';
                    this.go(g, SEATS[seat]!);
                }
                else {
                    g.phase = 'leaving';
                    this.go(g, ENTRY);
                }
            }
            if (g.phase === 'seating' && !g.route.length) {
                g.phase = 'drinking';
                g.until = this.time + 80 + this.random('dwell') * 160;
                const tableZ = g.seat < 4 ? -2.4 : .56;
                g.angle = Math.atan2(.8 - g.x, tableZ - g.z);
            }
            if (g.phase === 'drinking' && this.time >= g.until) {
                g.seat = -1;
                g.phase = 'leaving';
                this.go(g, ENTRY);
            }
        }
        const queue = this.queue;
        queue.forEach((g, i) => { const target: Point = [-.65, 1.3 - i * .46]; if (g.phase === 'queue' && i < 9 && (g.route.length ? Math.abs(g.route.at(-1)![1] - target[1]) > .2 : Math.hypot(g.x - target[0], g.z - target[1]) > .2))
            this.go(g, target); });
        const first = queue[0];
        if (first && first.phase === 'queue' && !first.route.length && !this.guests.some(g => g.phase === 'ordering')) {
            first.phase = 'ordering';
            first.until = this.time + 7;
        }
        for (const job of this.jobs) {
            job.left -= dt * (this.machineDown ? .24 : 1);
            if (job.left <= 0) {
                const g = this.guests.find(g => g.id === job.id);
                if (g?.phase === 'waiting') {
                    g.phase = 'pickup';
                    this.go(g, PICKUP);
                }
            }
        }
        this.jobs = this.jobs.filter(j => j.left > 0 && this.guests.some(g => g.id === j.id && g.phase === 'waiting'));
        for (const g of this.guests) {
            if (this.jobs.length >= this.baristas)
                break;
            if (g.phase === 'waiting' && !this.jobs.some(j => j.id === g.id))
                this.jobs.push({ id: g.id, left: g.drink === 'latte' ? 34 : 19 });
        }
        this.guests = this.guests.filter(g => { if (g.phase === 'leaving' && !g.route.length) {
            this.completed++;
            return false;
        } return true; });
    }
}
