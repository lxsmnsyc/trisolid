import * as THREE from 'three';
import { createComponent } from './create-component';

export { OrthographicCamera, PerspectiveCamera } from './cameras';
export { Primitive } from './primitive';

// Objects
export const Group = /* @__PURE__ */ createComponent(THREE.Group);
export const Mesh = /* @__PURE__ */ createComponent(THREE.Mesh);
export const Points = /* @__PURE__ */ createComponent(THREE.Points);
export const Line = /* @__PURE__ */ createComponent(THREE.Line);
export const LineSegments = /* @__PURE__ */ createComponent(THREE.LineSegments);
export const LineLoop = /* @__PURE__ */ createComponent(THREE.LineLoop);
export const Sprite = /* @__PURE__ */ createComponent(THREE.Sprite);
export const InstancedMesh = /* @__PURE__ */ createComponent(THREE.InstancedMesh);

// Lights
export const AmbientLight = /* @__PURE__ */ createComponent(THREE.AmbientLight);
export const DirectionalLight = /* @__PURE__ */ createComponent(THREE.DirectionalLight);
export const PointLight = /* @__PURE__ */ createComponent(THREE.PointLight);
export const SpotLight = /* @__PURE__ */ createComponent(THREE.SpotLight);
export const HemisphereLight = /* @__PURE__ */ createComponent(THREE.HemisphereLight);

// Geometries
export const BufferGeometry = /* @__PURE__ */ createComponent(THREE.BufferGeometry);
export const BoxGeometry = /* @__PURE__ */ createComponent(THREE.BoxGeometry);
export const SphereGeometry = /* @__PURE__ */ createComponent(THREE.SphereGeometry);
export const PlaneGeometry = /* @__PURE__ */ createComponent(THREE.PlaneGeometry);
export const CircleGeometry = /* @__PURE__ */ createComponent(THREE.CircleGeometry);
export const RingGeometry = /* @__PURE__ */ createComponent(THREE.RingGeometry);
export const CylinderGeometry = /* @__PURE__ */ createComponent(THREE.CylinderGeometry);
export const ConeGeometry = /* @__PURE__ */ createComponent(THREE.ConeGeometry);
export const CapsuleGeometry = /* @__PURE__ */ createComponent(THREE.CapsuleGeometry);
export const TorusGeometry = /* @__PURE__ */ createComponent(THREE.TorusGeometry);
export const TorusKnotGeometry = /* @__PURE__ */ createComponent(THREE.TorusKnotGeometry);
export const IcosahedronGeometry = /* @__PURE__ */ createComponent(THREE.IcosahedronGeometry);
export const OctahedronGeometry = /* @__PURE__ */ createComponent(THREE.OctahedronGeometry);
export const TetrahedronGeometry = /* @__PURE__ */ createComponent(THREE.TetrahedronGeometry);
export const DodecahedronGeometry = /* @__PURE__ */ createComponent(THREE.DodecahedronGeometry);
export const LatheGeometry = /* @__PURE__ */ createComponent(THREE.LatheGeometry);
export const ExtrudeGeometry = /* @__PURE__ */ createComponent(THREE.ExtrudeGeometry);
export const ShapeGeometry = /* @__PURE__ */ createComponent(THREE.ShapeGeometry);
export const TubeGeometry = /* @__PURE__ */ createComponent(THREE.TubeGeometry);
export const EdgesGeometry = /* @__PURE__ */ createComponent(THREE.EdgesGeometry);
export const WireframeGeometry = /* @__PURE__ */ createComponent(THREE.WireframeGeometry);
export const BufferAttribute = /* @__PURE__ */ createComponent(THREE.BufferAttribute);

// Materials
export const MeshBasicMaterial = /* @__PURE__ */ createComponent(THREE.MeshBasicMaterial);
export const MeshStandardMaterial = /* @__PURE__ */ createComponent(THREE.MeshStandardMaterial);
export const MeshPhysicalMaterial = /* @__PURE__ */ createComponent(THREE.MeshPhysicalMaterial);
export const MeshLambertMaterial = /* @__PURE__ */ createComponent(THREE.MeshLambertMaterial);
export const MeshPhongMaterial = /* @__PURE__ */ createComponent(THREE.MeshPhongMaterial);
export const MeshToonMaterial = /* @__PURE__ */ createComponent(THREE.MeshToonMaterial);
export const MeshNormalMaterial = /* @__PURE__ */ createComponent(THREE.MeshNormalMaterial);
export const MeshMatcapMaterial = /* @__PURE__ */ createComponent(THREE.MeshMatcapMaterial);
export const MeshDepthMaterial = /* @__PURE__ */ createComponent(THREE.MeshDepthMaterial);
export const PointsMaterial = /* @__PURE__ */ createComponent(THREE.PointsMaterial);
export const LineBasicMaterial = /* @__PURE__ */ createComponent(THREE.LineBasicMaterial);
export const LineDashedMaterial = /* @__PURE__ */ createComponent(THREE.LineDashedMaterial);
export const SpriteMaterial = /* @__PURE__ */ createComponent(THREE.SpriteMaterial);
export const ShadowMaterial = /* @__PURE__ */ createComponent(THREE.ShadowMaterial);
export const ShaderMaterial = /* @__PURE__ */ createComponent(THREE.ShaderMaterial);
export const RawShaderMaterial = /* @__PURE__ */ createComponent(THREE.RawShaderMaterial);
