import type { VxDisplaySurface } from '@/lib-components/index.js'

export type InstrumentKind = 'arboretum' | 'dual' | 'spectrum' | 'wave' | 'orbits' | 'metric' | 'strip'
export interface Instrument {
  id: string
  title: string
  kind: InstrumentKind
  x: number
  z: number
  width: number
  depth: number
  value?: string
}

export const instruments: Instrument[] = [
  { id: 'arboretum', title: '01 / ARBORETUM', kind: 'arboretum', x: -5.65, z: -2.35, width: 3.85, depth: 3.15 },
  { id: 'resonance', title: '02 / RESONANCE', kind: 'dual', x: -1.45, z: -3.1, width: 3.85, depth: 1.65 },
  { id: 'spectrum', title: '03 / FIELD VARIATIONS', kind: 'spectrum', x: -2.12, z: -0.82, width: 2.5, depth: 2.6 },
  { id: 'phase', title: 'PHASE', kind: 'metric', x: -0.08, z: -0.82, width: 1.35, depth: 2.6, value: '07' },
  { id: 'telemetry', title: '04 / TELEMETRY', kind: 'wave', x: 3.08, z: -3.35, width: 3.6, depth: 1.15 },
  { id: 'orbital', title: '05 / ORBITAL MECHANICS', kind: 'orbits', x: 3.08, z: -1.68, width: 3.6, depth: 1.85 },
  { id: 'coherence', title: 'COHERENCE', kind: 'metric', x: -6.72, z: 0.15, width: 1.75, depth: 1.65, value: '38' },
  { id: 'entropy', title: 'ENTROPY', kind: 'metric', x: -4.72, z: 0.15, width: 1.75, depth: 1.65, value: '07' },
  // { id: 'signal-a', title: 'SIGNAL / A', kind: 'strip', x: -6.72, z: 1.2, width: 1.75, depth: 0.4 },
  // { id: 'signal-b', title: 'SIGNAL / B', kind: 'strip', x: -4.72, z: 1.2, width: 1.75, depth: 0.4 },
  { id: 'channel-a', title: 'CHANNEL 01', kind: 'strip', x: 2.18, z: -0.3, width: 1.7, depth: 0.4 },
  { id: 'channel-b', title: 'CHANNEL 02', kind: 'strip', x: 4.15, z: -0.3, width: 1.7, depth: 0.4 },
]

function text(c: CanvasRenderingContext2D, value: string, x: number, y: number, size: number, color = '#bfc2be') {
  c.fillStyle = color
  c.font = `${size < 17 ? '500' : '400'} ${size}px ${size < 17 ? 'monospace' : 'sans-serif'}`
  c.fillText(value, x, y)
}

function ring(c: CanvasRenderingContext2D, x: number, y: number, r: number, value?: string) {
  c.strokeStyle = '#6c716e'; c.lineWidth = 0.8
  for (const f of [1, 0.94, 0.75, 0.66]) {
    c.beginPath(); c.arc(x, y, r * f, 0, Math.PI * 2); c.stroke()
  }
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2
    const inner = r * (i % 5 ? 0.98 : 0.9)
    c.beginPath(); c.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner)
    c.lineTo(x + Math.cos(a) * r * 1.04, y + Math.sin(a) * r * 1.04); c.stroke()
  }
  c.strokeStyle = '#eceee8'; c.lineWidth = 2.5
  c.beginPath(); c.arc(x, y, r * 0.83, -2.5, 1.2); c.stroke()
  if (value) {
    c.textAlign = 'center'; text(c, value, x, y + r * 0.13, r * 0.44, '#f2f3ed')
    text(c, 'NORMALIZED', x, y + r * 0.38, r * 0.11); c.textAlign = 'left'
  }
}

export function instrumentSurface(p: Instrument): VxDisplaySurface {
  return { background: '#020302', paint({ context: c, width: w, height: h }) {
    // Canonical drawing coordinates keep fine type consistent across different texture resolutions.
    c.scale(w / (p.width * 150), h / (p.depth * 150))
    w = p.width * 150; h = p.depth * 150
    if (p.kind === 'strip') {
      ring(c, 23, h / 2, 12)
      text(c, p.title, 47, h / 2 - 4, 9)
      c.fillStyle = '#747b75'; c.fillRect(47, h / 2 + 5, w * 0.48, 1)
      return
    }
    text(c, p.title, 12, 21, 12, '#e7e9e1')
    c.strokeStyle = '#464d47'; c.lineWidth = 0.6
    c.beginPath(); c.moveTo(12, 32); c.lineTo(w - 12, 32); c.stroke()
    if (p.kind === 'arboretum') {
      // The left side is deliberately empty: the real procedural tree rises above it.
      for (let i = 0; i < 5; i++) {
        const x = w * 0.72 + Math.sin(i * 2.3) * 38, y = 88 + i * 39
        c.beginPath()
        for (let j = 0; j <= 6; j++) {
          const a = j / 6 * Math.PI * 2
          const px = x + Math.cos(a) * 17, py = y + Math.sin(a) * 17
          if (j === 0) c.moveTo(px, py); else c.lineTo(px, py)
        }
        c.stroke(); text(c, `0${i + 1}`, x - 6, y + 3, 8)
      }
      for (let i = 0; i < 17; i++) {
        c.fillStyle = i % 3 ? '#555d56' : '#a3aaa0'
        c.fillRect(w * 0.6, h - 120 + i * 5, 28 + ((i * 47) % 145), 1)
      }
      text(c, 'BRANCH NETWORK / SEED 031', 12, h - 12, 9)
    } else if (p.kind === 'dual') {
      ring(c, w * 0.25, h * 0.55, h * 0.32, '92')
      ring(c, w * 0.69, h * 0.55, h * 0.32, '42')
      text(c, 'INPUT / OUTPUT', 12, h - 10, 9)
    } else if (p.kind === 'metric') {
      const r = Math.min(w * 0.38, h * 0.31)
      ring(c, w / 2, h * 0.51, r, p.value)
      for (let i = 0; i < 12; i++) {
        const x = w * 0.12 + i * w * 0.068
        c.fillStyle = '#636c64'; c.fillRect(x, h - 24, 1, -10 - (i * 31 % 39))
      }
    } else if (p.kind === 'spectrum') {
      c.strokeStyle = '#343c36'
      for (let i = 0; i < 8; i++) {
        const y = 55 + i * (h - 80) / 8
        c.beginPath(); c.moveTo(12, y); c.lineTo(w - 12, y); c.stroke()
      }
      for (let i = 0; i < 74; i++) {
        const x = 12 + i * (w - 24) / 74
        const v = (0.25 + 0.6 * Math.abs(Math.sin(i * 1.73) * Math.cos(i * 0.17))) * (h - 84)
        c.strokeStyle = i % 4 ? '#858e82' : '#e1e5db'
        c.beginPath(); c.moveTo(x, h - 18); c.lineTo(x, h - 18 - v); c.stroke()
      }
      ring(c, w / 2, h * 0.69, w * 0.25, '64')
    } else if (p.kind === 'wave') {
      text(c, '08', 17, h * 0.68, 34)
      c.strokeStyle = '#d9ded4'
      c.beginPath()
      for (let i = 0; i < 220; i++) {
        const x = 90 + i * (w - 103) / 220
        const y = h - 21 - Math.abs(Math.sin(i * 1.41) * (0.15 + i / 270)) * (h - 65)
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y)
      }
      c.stroke()
      text(c, 'STEADY STATE', 14, h - 9, 8)
    } else {
      ring(c, w * 0.28, h * 0.57, h * 0.31)
      ring(c, w * 0.75, h * 0.57, h * 0.31)
      text(c, 'LOCAL FIELD', 12, h - 10, 9); text(c, 'GLOBAL FIELD', w * 0.56, h - 10, 9)
    }
  } }
}

export const boardLettering: VxDisplaySurface = { background: '#e8e9e4', paint({ context: c, width: w, height: h }) {
  c.scale(w / 1800, h / 1100)
  text(c, 'V / X', 55, 48, 17, '#363b37')
  text(c, 'FIELD INSTRUMENTS', 140, 48, 12, '#555d54')
  text(c, 'ARBORETUM / 05', 365, 48, 12, '#555d54')
  text(c, 'SYSTEM 031     —     STEADY STATE', 1370, 48, 10, '#555d54')
  text(c, 'MORPHOLOGY', 75, 973, 12, '#535c51')
  text(c, 'CHANNEL ARRAY / 01—08', 660, 973, 10, '#535c51')
  text(c, 'ANALOG SYSTEMS / VUETREX', 1420, 1051, 10, '#535c51')
  text(c, 'ORGANIC COMPUTATION / SERIES 05', 75, 1051, 9, '#535c51')
  c.strokeStyle = '#979f94'; c.lineWidth = 0.7
  c.strokeRect(30, 82, 1740, 990)
  for (let i = 0; i < 50; i++) {
    c.fillStyle = '#90998c'; c.fillRect(390 + i * 9, 1042, 1, i % 5 ? 3 : 7)
  }
} }
