// Placed copies. Each asset is in the graphics card once, and is drawn at many places in one go (instancing).
// Close by you see the full version, far away the simple one. A copy is a node with userData.asset; the thing it belongs to is the nearest parent with userData.id.
import * as T from './three.module.js';
import {mergeGeometries} from './BufferGeometryUtils.js';

const LOOKS = {
  paint: new T.MeshStandardMaterial({vertexColors: true, roughness: .72}),
  shine: new T.MeshStandardMaterial({vertexColors: true, roughness: .16, metalness: .1}),
  hull: new T.MeshStandardMaterial({roughness: .16}), // takes the colour of each copy
};
const SHADOW = new T.MeshBasicMaterial({colorWrite: false, depthWrite: false});
const WHITE = new T.Color('#f3f5f5');

// All parts of an asset become at most three shapes: paint, shine and hull.
function flatten(root) {
  const sets = {paint: [], shine: [], hull: []}, back = root.matrixWorld.clone().invert();
  root.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material, g = new T.BufferGeometry(), n = o.geometry.attributes.position.count, look = m.name.startsWith('Hull paint') ? 'hull' : m.roughness < .36 ? 'shine' : 'paint';
    g.setIndex(o.geometry.index);
    g.setAttribute('position', o.geometry.attributes.position);
    g.setAttribute('normal', o.geometry.attributes.normal);
    if (o !== root) g.applyMatrix4(back.clone().multiply(o.matrixWorld));
    if (look !== 'hull') {
      const c = new Uint8Array(n * 3), [r, gr, b] = m.color.toArray().map(v => Math.round(Math.sqrt(v) * 255)); // stored as square roots: more steps in the dark colours
      for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = gr; c[i * 3 + 2] = b; }
      g.setAttribute('color', new T.BufferAttribute(c, 3, true));
    }
    sets[look].push(g);
  });
  return Object.entries(sets).filter(([, g]) => g.length).map(([look, g]) => [look, g.length > 1 ? mergeGeometries(g) : g[0]]);
}
for (const k of ['paint', 'shine']) LOOKS[k].onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n  vColor.rgb *= color.rgb;'); };

export function placeCopies(root) {
  const group = new T.Group(), assets = new Map(), items = new Map(), sphere = new T.Sphere(), frustum = new T.Frustum(), pv = new T.Matrix4();
  root.traverse(o => {
    const name = o.userData.asset;
    if (!name) return;
    let up = o;
    while (up && !up.userData.id) up = up.parent;
    let item = null;
    if (up) {
      const {id} = up.userData;
      if (!items.has(id)) items.set(id, {id, node: up, copies: [], info: {...up.userData}});
      item = items.get(id);
    }
    if (!assets.has(name)) assets.set(name, {name, copies: [], far: null, near: null, cast: null, source: null});
    const a = assets.get(name), copy = {node: o, item, asset: a, hidden: false, color: new T.Color(up?.userData.paint ?? '#f3f5f5'), size: o.userData.size, seen: o.userData.seen ?? Infinity};
    a.copies.push(copy);
    item?.copies.push(copy);
    if (!a.source) o.traverse(c => { if (c.isMesh) a.source = o; });
  });
  root.traverse(o => { if (o.userData.asset) o.visible = false; });

  function build(a, shapes, level) {
    return shapes.map(([look, geometry]) => {
      const m = new T.InstancedMesh(geometry, LOOKS[look], a.copies.length);
      if (look === 'hull') m.setColorAt(0, WHITE);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.frustumCulled = false; // each copy is tested by itself in update()
      m.receiveShadow = true;
      m.count = 0;
      m.name = `${a.name} ${level}`;
      group.add(m);
      return m;
    });
  }
  function place(copy) {
    copy.node.updateWorldMatrix(true, false);
    (copy.center ??= new T.Vector3()).setFromMatrixPosition(copy.node.matrixWorld);
    copy.center.y += Math.min(copy.size * .15, 4);
  }
  for (const a of assets.values()) {
    a.copies.forEach(place);
    a.far = [];
    if (!a.source) continue;
    const shapes = flatten(a.source), all = shapes.map(([, g]) => { const c = new T.BufferGeometry(); c.setIndex(g.index); c.setAttribute('position', g.attributes.position); return c; });
    a.far = build(a, shapes, 'far');
    // One shape for shadows and for finding the thing under the pointer. It is in the scene only while shadows are worked out.
    a.cast = new T.InstancedMesh(all.length > 1 ? mergeGeometries(all) : all[0], SHADOW, a.copies.length);
    Object.assign(a.cast, {castShadow: true, frustumCulled: false, visible: false});
    a.cast.userData.copies = a.copies;
    group.add(a.cast);
    fillCast(a);
  }
  function fillCast(a) {
    if (!a.cast) return;
    a.copies.forEach((c, i) => a.cast.setMatrixAt(i, c.hidden ? new T.Matrix4().makeScale(0, 0, 0) : c.node.matrixWorld));
    a.cast.instanceMatrix.needsUpdate = true;
    a.cast.boundingSphere = null;
  }

  const self = {
    group, items, assets, wantsDetail: false, near: 0,
    // Choose for each copy: not in the picture, simple, or full.
    update(camera, shadows, reach) {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      self.wantsDetail = false;
      self.near = 0;
      for (const a of assets.values()) {
        let far = 0, near = 0;
        for (const c of a.copies) {
          if (c.hidden) continue;
          sphere.set(c.center, c.size * 1.3 + 2);
          if (!frustum.intersectsSphere(sphere)) continue;
          const distance = camera.position.distanceTo(c.center);
          if (distance > c.seen) continue; // things inside a building
          const close = distance < Math.min(260, 25 + c.size * 6) * reach;
          if (close && !a.near) self.wantsDetail = true;
          const full = close && a.near, i = full ? near++ : far++;
          for (const m of full ? a.near : a.far) { m.setMatrixAt(i, c.node.matrixWorld); if (m.instanceColor) m.setColorAt(i, c.color); }
        }
        self.near += near;
        for (const [set, n] of [[a.far, far], [a.near ?? [], near]]) for (const m of set) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
        if (a.cast) a.cast.visible = shadows;
      }
    },
    afterDraw() { for (const a of assets.values()) if (a.cast) a.cast.visible = false; },
    addDetail(scene) {
      scene.updateMatrixWorld(true);
      scene.children.slice().forEach(o => { const a = assets.get(o.userData.asset); if (a && !a.near) a.near = build(a, flatten(o), 'near'); });
      for (const a of assets.values()) a.near ??= [];
    },
    hit(ray) {
      const h = ray.intersectObjects([...assets.values()].filter(a => a.cast && a.copies[0].item).map(a => a.cast), false)[0];
      return h && {distance: h.distance, item: h.object.userData.copies[h.instanceId].item};
    },
    nodeOf: id => items.get(id)?.node,
    placeOf(id) {
      const item = items.get(id);
      if (!item) return null;
      const box = new T.Box3();
      for (const c of item.copies) if (c.asset.cast) { const g = c.asset.cast.geometry; if (!g.boundingBox) g.computeBoundingBox(); box.union(g.boundingBox.clone().applyMatrix4(c.node.matrixWorld)); }
      return {center: box.getCenter(new T.Vector3()), size: box.getSize(new T.Vector3()), bottom: box.min.y, top: box.max.y, hidden: item.copies.every(c => c.hidden)};
    },
    shapesOf(id) {
      return items.get(id)?.copies.filter(c => !c.hidden).flatMap(c => (c.asset.near?.length ? c.asset.near : c.asset.far).map(m => ({geometry: m.geometry, matrix: c.node.matrixWorld, material: m.material, color: m.instanceColor ? c.color : null, asset: c.asset.name}))) ?? [];
    },
    change(id, {x, z, turn, hidden}) {
      const item = items.get(id), n = item.node;
      if (x !== undefined) n.position.x = x;
      if (z !== undefined) n.position.z = z;
      if (turn !== undefined) n.rotation.set(0, turn, 0);
      n.updateMatrixWorld(true);
      for (const c of item.copies) { if (hidden !== undefined) c.hidden = hidden; place(c); }
      new Set(item.copies.map(c => c.asset)).forEach(fillCast);
    },
    setVisible(test, on) {
      for (const a of assets.values()) { let some = false; for (const c of a.copies) if (test(c.node.name)) { c.hidden = !on; some = true; } if (some) fillCast(a); }
    },
    dispose() { for (const o of group.children) { o.geometry.dispose(); o.dispose(); } },
  };
  return self;
}
