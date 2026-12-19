import type { Component } from 'vue'
import Ribbon from './studies/Ribbon.vue'
import Placements from './studies/Placements.vue'
import Ports from './studies/Ports.vue'
import Instances from './studies/Instances.vue'
import Flow from './studies/Flow.vue'
import Inspection from './studies/Inspection.vue'

interface Study {
  id: string
  scene: Component
  name: string
  specimen: string
  description: string
  control: string
  initial: number
  options?: string[]
  max?: number
  format?: (value: number) => string
  // World-space target height, distance and camera elevation.
  view: (value: number) => [number, number, number]
}

export const studies: Study[] = [
  {
    id: 'ribbon', scene: Ribbon, name: 'Reactive geometry', specimen: 'Twisted ribbon',
    description: 'Change one angle to twist all 112 fins. Vue supplies the pitch to a single geometry graph. Vuetrex updates the instance transforms while keeping the same three shapes.',
    control: 'Fin pitch', initial: 145, max: 180, format: n => n + '°',
    view: () => [1.06, 10.3, 36],
  },
  {
    id: 'placements', scene: Placements, name: 'Spatial recipes', specimen: 'Twelve towers',
    description: 'Find the blue tower in all three arrangements. A recipe assigns a position and orientation to each building. Its ID and floor plan stay the same.',
    control: 'Arrangement', initial: 0, options: ['Ring', 'Row', 'Sphere'],
    view: n => n === 2 ? [3.2, 11.5, 26] : n === 1 ? [.85, 11.8, 23] : [.48, 10, 35],
  },
  {
    id: 'ports', scene: Ports, name: 'Semantic connections', specimen: 'Signal fan',
    description: 'Raise the blue hub. Each cable connects two ports by name. Vuetrex recalculates the curves and sends the moving pulses along those same routes.',
    control: 'Hub elevation', initial: 160, max: 330, format: n => (n / 100).toFixed(2),
    view: () => [1.15, 13.7, 31],
  },
  {
    id: 'instances', scene: Instances, name: 'Keyed instances', specimen: 'Load field',
    description: 'Pick a column, then sort by load. All 625 cells share one mesh. A click returns the original record, so the orange selection follows its ID through the sort.',
    control: 'Order', initial: 0, options: ['By ID', 'By load'],
    view: () => [.47, 13.9, 42],
  },
  {
    id: 'flow', scene: Flow, name: 'Shared paths', specimen: 'Trefoil current',
    description: 'Slow the current to a stop. One list of points guides two independent graphs. Geometry places the silver collars along the knot while particles travel through them.',
    control: 'Flow speed', initial: 100, max: 250, format: n => (n / 100).toFixed(2) + '×',
    view: () => [1.4, 10.6, 46],
  },
  {
    id: 'inspection', scene: Inspection, name: 'Graph inspection', specimen: 'Menger sponge',
    description: 'Add a level and watch the counts diverge. Each step repeats the previous model 20 times. With inspectGeometry(), an AI tool can check how many boxes a recipe produces before rendering a frame.',
    control: 'Recursion depth', initial: 2, options: ['0', '1', '2', '3'],
    view: () => [1.7, 12.2, 28],
  },
]
export const sources = import.meta.glob<string>('./studies/*.vue', { query: '?raw', import: 'default', eager: true })
