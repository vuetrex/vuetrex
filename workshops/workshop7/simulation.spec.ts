import { describe, expect, it } from 'vitest';
import { CafeSimulation, route, walkable, ENTRY, PICKUP, REGISTER, SEATS } from './simulation.js';
describe('café operations', () => {
    it('replays a seeded shift and conserves every customer', () => {
        const a = new CafeSimulation(71), b = new CafeSimulation(71);
        a.step(600);
        b.step(600);
        expect(a.guests).toEqual(b.guests);
        expect(a.served).toBeGreaterThan(5);
        expect(a.arrivals).toBe(a.completed + a.guests.length);
        expect(a.revenue).toBeGreaterThan(0);
        expect(a.occupied).toBeLessThanOrEqual(8);
    });
    it('replays identically across different playback increments', () => {
        const a = new CafeSimulation(), b = new CafeSimulation();
        a.step(120);
        for (let i = 0; i < 300; i++)
            b.step(.4);
        expect(a.guests).toEqual(b.guests);
        expect(a.served).toBe(b.served);
    });
    it('improves throughput with a second barista under sustained demand', () => {
        const a = new CafeSimulation(), b = new CafeSimulation();
        a.demand = b.demand = 4;
        b.baristas = 2;
        a.step(1200);
        b.step(1200);
        expect(b.arrivals).toBe(a.arrivals);
        expect(b.served).toBeGreaterThan(a.served);
        expect(b.lost).toBeLessThan(a.lost);
        expect(b.meanWait).toBeLessThan(a.meanWait);
    });
    it('machine trouble produces a backlog and impatient departures', () => {
        const a = new CafeSimulation(), b = new CafeSimulation();
        b.machineDown = true;
        a.step(900);
        b.step(900);
        expect(b.served).toBeLessThan(a.served);
        expect(b.lost).toBeGreaterThan(a.lost);
        expect(b.occupied).toBeLessThanOrEqual(8);
    });
    it('takeaway serves customers without reserving seats', () => {
        const s = new CafeSimulation();
        s.seatsEnabled = false;
        s.step(600);
        expect(s.served).toBeGreaterThan(0);
        expect(s.occupied).toBe(0);
        expect(s.guests.some(g => g.phase === 'drinking')).toBe(false);
    });
    it('a group arrives immediately; identities survive subsequent updates', () => {
        const s = new CafeSimulation();
        s.rush();
        const ids = s.guests.map(g => g.id);
        expect(new Set(ids).size).toBe(6);
        s.step(5);
        expect(s.guests.map(g => g.id)).toEqual(ids);
    });
    it('routes between service points and seats without crossing furniture', () => {
        for (const to of [REGISTER, PICKUP, ...SEATS]) {
            const points = route(ENTRY, to);
            expect(points.length).toBeGreaterThan(0);
            for (const [x, z] of points)
                expect(walkable(x, z)).toBe(true);
            expect(Math.hypot(points.at(-1)![0] - to[0], points.at(-1)![1] - to[1])).toBeLessThan(.17);
            for (let i = 1; i < points.length; i++)
                expect(Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1])).toBeLessThan(.17);
        }
    });
    it('never double-books seats or strands served customers', () => {
        const s = new CafeSimulation();
        s.baristas = 2;
        s.demand = 5;
        for (let i = 0; i < 120; i++) {
            s.step(10);
            const seats = s.guests.filter(g => g.seat >= 0).map(g => g.seat);
            expect(new Set(seats).size).toBe(seats.length);
            expect(s.guests.every(g => Number.isFinite(g.x) && Number.isFinite(g.z))).toBe(true);
            expect(s.guests.filter(g => g.served).every(g => ['seating', 'drinking', 'leaving'].includes(g.phase))).toBe(true);
        }
    });
});
