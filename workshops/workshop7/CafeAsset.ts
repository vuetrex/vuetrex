import { GroupNode, type MeshNodeStage } from '@/lib-components/index.js';
import { Box3, Mesh, Material, Texture, Vector3, type BufferGeometry, type Group } from 'three';
const disposed = new WeakSet<Group>();
/** Imported glTF geometries, materials and textures are exclusively workshop-owned. */
export function disposeCafe(asset: Group): void {
    if (disposed.has(asset))
        return;
    disposed.add(asset);
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    const textures = new Set<Texture>();
    asset.traverse(object => {
        if (!(object instanceof Mesh))
            return;
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
            materials.add(material);
            for (const value of Object.values(material))
                if (value instanceof Texture)
                    textures.add(value);
        }
    });
    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(material => material.dispose());
    textures.forEach(texture => texture.dispose());
    asset.removeFromParent();
}
/** Workshop-local import bridge: one spatial host, original Blender coordinates. */
export function cafeElement(asset: Group): new (stage: MeshNodeStage) => GroupNode {
    const size = new Box3().setFromObject(asset).getSize(new Vector3());
    return class CafeAsset extends GroupNode {
        constructor(stage: MeshNodeStage) {
            super(stage);
            this.group.add(asset);
            asset.traverse(object => {
                if (object instanceof Mesh) {
                    object.castShadow = true;
                    object.receiveShadow = true;
                }
            });
        }
        protected override intrinsicSize() { return size.clone(); }
        override onRemoved() {
            super.onRemoved();
            disposeCafe(asset);
        }
    };
}
