import { describe, expect, it } from 'vitest';
import * as trisolid from '../../src/index';
import * as testing from '../../src/testing/index';

const coreNames = [
  'Canvas',
  'useThree',
  'useFrame',
  'invalidate',
  'ParentContext',
  'useParent',
  'useObject3D',
  'applyProp',
];
const eventNames = ['useEvents'];
const primitiveNames = [
  'createComponent',
  'Group',
  'Mesh',
  'Points',
  'Line',
  'LineSegments',
  'LineLoop',
  'Sprite',
  'InstancedMesh',
  'Primitive',
  'PerspectiveCamera',
  'OrthographicCamera',
  'AmbientLight',
  'DirectionalLight',
  'PointLight',
  'SpotLight',
  'HemisphereLight',
  'BufferGeometry',
  'BoxGeometry',
  'SphereGeometry',
  'PlaneGeometry',
  'CircleGeometry',
  'RingGeometry',
  'CylinderGeometry',
  'ConeGeometry',
  'CapsuleGeometry',
  'TorusGeometry',
  'TorusKnotGeometry',
  'IcosahedronGeometry',
  'OctahedronGeometry',
  'TetrahedronGeometry',
  'DodecahedronGeometry',
  'LatheGeometry',
  'ExtrudeGeometry',
  'ShapeGeometry',
  'TubeGeometry',
  'EdgesGeometry',
  'WireframeGeometry',
  'BufferAttribute',
  'MeshBasicMaterial',
  'MeshStandardMaterial',
  'MeshPhysicalMaterial',
  'MeshLambertMaterial',
  'MeshPhongMaterial',
  'MeshToonMaterial',
  'MeshNormalMaterial',
  'MeshMatcapMaterial',
  'MeshDepthMaterial',
  'PointsMaterial',
  'LineBasicMaterial',
  'LineDashedMaterial',
  'SpriteMaterial',
  'ShadowMaterial',
  'ShaderMaterial',
  'RawShaderMaterial',
  'Instances',
  'Instance',
];
const loaderNames = ['useLoader', 'asset'];
const testingNames = ['createFakeRenderer', 'renderCanvas', 'cleanup', 'firePointer', 'click'];

describe('barrel', () => {
  // Exact lists: an export that is missing or not in a contract both fail.
  it('exports exactly the runtime names of core-api, events-api, primitives-api and loader-api', () => {
    const names = [...coreNames, ...eventNames, ...primitiveNames, ...loaderNames];
    expect(Object.keys(trisolid).sort()).toEqual(names.sort());
  });

  it('exports useLoader.preload and useLoader.clear', () => {
    expect(typeof trisolid.useLoader.preload).toBe('function');
    expect(typeof trisolid.useLoader.clear).toBe('function');
  });

  it('exports exactly the runtime names of testing-api from the testing entry', () => {
    expect(Object.keys(testing).sort()).toEqual(testingNames.sort());
  });
});
