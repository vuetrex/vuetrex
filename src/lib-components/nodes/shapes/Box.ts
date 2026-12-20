import { MeshNode, type MeshState } from '@/lib-components/nodes/MeshNode.js';
import { VuetrexStage } from '@/lib-components/three/stage.js';
import * as THREE from 'three';
import * as THREEx from '@/lib-components/three/three.imports.js';

export class Box extends MeshNode {

    declare protected state: MeshState & { bevel: number }
    protected override readonly supportsDepth = true;

    constructor(stage: VuetrexStage) {
        super(stage);
        this.state.bevel = 0.02;
    }

    override setStateValue(key: string, value: unknown): void {
        if (key !== 'bevel') return super.setStateValue(key, value);
        const bevel = value == null ? 0.02 : Number(value);
        if ((value != null && typeof value !== 'number' && typeof value !== 'string')
            || (typeof value === 'string' && !value.trim()) || !Number.isFinite(bevel) || bevel < 0)
            throw new RangeError('vx-box.bevel must be finite and nonnegative');
        this.state.bevel = bevel;
    }

    modelGen(): (height: number, size: number) => THREE.Mesh {
        // Depth defaults to size (square footprint). Any positive `depth` state
        // yields a non-square footprint: x = size, z = depth.
        const depthState = this.state.depth
        return (height, size) => {
            const scale = this.getScale()
            const w = size * scale
            const d = (depthState > 0 ? depthState : size) * scale
            const bGeometry = this.state.bevel === 0
                ? new THREE.BoxGeometry(w, height, d)
                : new THREEx.RoundedBoxGeometry(w, height, d, 5, this.state.bevel);
            const mesh = new THREE.Mesh(bGeometry, this.material);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            return mesh;
        };
    }
}
