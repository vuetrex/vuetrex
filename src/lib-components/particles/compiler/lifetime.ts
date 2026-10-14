/** Pure clock calculation shared by rendering and picking. */
export function particleLife(time: number, lifetime: number | undefined, offset: number, retiredAt?: number) {
    if (lifetime === undefined) return { age: time, lifeLeft: 1, opacity: 1, visible: true }
    const clock = retiredAt === undefined ? time : Math.min(time, retiredAt)
    const birth = Math.floor((clock + offset) / lifetime) * lifetime - offset
    const age = time - birth
    const lifeLeft = Math.max(0, 1 - age / lifetime)
    const x = Math.min(1, lifeLeft / 0.12)
    return { age, lifeLeft, opacity: x * x * (3 - 2 * x) * Math.min(1, lifeLeft * 6), visible: age < lifetime }
}
