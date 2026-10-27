import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture } from 'three';
import { disposeCafe } from './CafeAsset.js';
describe('imported café ownership', () => {
    it('disposes shared geometries, materials and textures exactly once', () => {
        const root = new Group(), scene = new Group();
        const geometry = new BoxGeometry(), texture = new Texture();
        const material = new MeshStandardMaterial({ map: texture, roughnessMap: texture });
        root.add(new Mesh(geometry, material), new Mesh(geometry, [material, material]));
        scene.add(root);
        const counts = new Map<unknown, number>();
        for (const resource of [geometry, texture, material]) {
            resource.addEventListener('dispose', () => counts.set(resource, (counts.get(resource) ?? 0) + 1));
        }
        disposeCafe(root);
        disposeCafe(root);
        for (const resource of [geometry, texture, material])
            expect(counts.get(resource)).toBe(1);
        expect(root.parent).toBeNull();
    });
});
