import * as THREE from "three";
import type { Demo } from "./host";
import {
  C,
  clamp,
  createDemo,
  grid,
  ground,
  mat,
  line,
  lineMat,
  ring,
  sphere,
  studio
} from "./stage";

/* ------------------------------------------------------------------ */
/* 01 Raycasting                                                       */
/* ------------------------------------------------------------------ */
function raycasting(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.6, 7.8], look: [0, 0.95, 0], fov: 30 });
  ground(scene);
  grid(scene, { size: 14, divisions: 14, opacity: 0.4 });

  const rockGeo = new THREE.IcosahedronGeometry(1.15, 1);
  const rock = new THREE.Mesh(rockGeo, new THREE.MeshLambertMaterial({ color: C.white, flatShading: true }));
  rock.position.set(1.35, 1.05, -0.4);
  rock.rotation.set(0.1, 0.6, 0.05);
  scene.add(rock);
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(rockGeo), lineMat(C.ink, 0.18));
  edge.position.copy(rock.position);
  edge.rotation.copy(rock.rotation);
  scene.add(edge);

  const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.14), mat(C.ink));
  emitter.position.set(-2.6, 0.5, 1.7);
  scene.add(emitter);
  const cap = sphere(0.11, C.accent);
  cap.position.set(-2.6, 1.04, 1.7);
  scene.add(cap);
  const base = ring(0.3, C.ink, 0.25);
  base.position.set(-2.6, 0.01, 1.7);
  scene.add(base);

  const rayLine = line([[-2.6, 1.04, 1.7], [0, 1.04, 0]], C.accent, 0.9);
  scene.add(rayLine);

  const hitDot = sphere(0.12, C.accent);
  scene.add(hitDot);
  const hitRing = ring(0.26, C.accent, 0.6);
  scene.add(hitRing);
  const normalLine = line([[0, 0, 0], [0, 0, 0]], C.ink, 0.9);
  scene.add(normalLine);

  const raycaster = new THREE.Raycaster();
  const origin = new THREE.Vector3(-2.6, 1.04, 1.7);
  const target = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const update = (t: number) => {
    target.set(
      1.35 + Math.sin(t * 0.45) * 0.55,
      1.05 + Math.sin(t * 0.62) * 0.45,
      -0.4 + Math.cos(t * 0.5) * 0.5
    );
    dir.copy(target).sub(origin).normalize();
    dir.applyAxisAngle(up, Math.sin(t * 0.7) * 0.16);

    raycaster.set(origin, dir);
    raycaster.far = 16;
    const hits = raycaster.intersectObject(rock, false);
    const end = origin.clone().addScaledVector(dir, 12);

    if (hits.length) {
      const hit = hits[0];
      end.copy(hit.point);
      hitDot.position.copy(hit.point);
      hitDot.visible = true;
      const worldNormal = hit.face!.normal.clone().applyQuaternion(rock.quaternion).normalize();
      hitRing.position.copy(hit.point).addScaledVector(worldNormal, 0.012);
      hitRing.lookAt(hit.point.clone().add(worldNormal));
      hitRing.visible = true;
      const a = hit.point.clone().addScaledVector(worldNormal, 0.04);
      const b = hit.point.clone().addScaledVector(worldNormal, 1.0);
      const pos = normalLine.geometry.getAttribute("position") as THREE.BufferAttribute;
      pos.setXYZ(0, a.x, a.y, a.z);
      pos.setXYZ(1, b.x, b.y, b.z);
      pos.needsUpdate = true;
      normalLine.geometry.computeBoundingSphere();
      normalLine.visible = true;
    } else {
      hitDot.visible = false;
      hitRing.visible = false;
      normalLine.visible = false;
    }

    const pos = rayLine.geometry.getAttribute("position") as THREE.BufferAttribute;
    pos.setXYZ(0, origin.x, origin.y, origin.z);
    pos.setXYZ(1, end.x, end.y, end.z);
    pos.needsUpdate = true;
    rayLine.geometry.computeBoundingSphere();
    hitRing.scale.setScalar(1 + Math.sin(t * 5) * 0.14);
    cap.scale.setScalar(1 + Math.sin(t * 5) * 0.12);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 02 Normals                                                          */
/* ------------------------------------------------------------------ */
function normals(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.5, 7.8], look: [0, 1.5, 0], fov: 30 });
  ground(scene);
  grid(scene, { size: 14, divisions: 14, opacity: 0.35 });

  const geo = new THREE.IcosahedronGeometry(1.45, 1);
  const rock = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: C.white, flatShading: true }));
  rock.position.y = 1.55;
  scene.add(rock);

  const arrowPoints: THREE.Vector3[] = [];
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  const centre = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 9) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    centre.copy(a).add(b).add(c).divideScalar(3);
    n.copy(c).sub(b).cross(a.clone().sub(b)).normalize();
    if (n.dot(centre) < 0) n.negate();
    arrowPoints.push(centre.clone(), centre.clone().addScaledVector(n, 0.52));
  }
  const arrows = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(arrowPoints),
    lineMat(C.ink, 0.5)
  );
  rock.add(arrows);

  const bulb = sphere(0.17, C.accent);
  scene.add(bulb);
  const point = new THREE.PointLight(C.accent, 80, 16, 1.7);
  scene.add(point);

  const update = (t: number) => {
    rock.rotation.y = t * 0.28;
    rock.rotation.x = 0.06 * Math.sin(t * 0.4);
    const angle = t * 0.62;
    bulb.position.set(Math.cos(angle) * 2.35, 1.85 + Math.sin(t * 0.45) * 1.0, Math.sin(angle) * 2.35);
    point.position.copy(bulb.position);
    bulb.scale.setScalar(1 + 0.1 * Math.sin(t * 3));
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 03 Level of detail                                                  */
/* ------------------------------------------------------------------ */
function levelOfDetail(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.4, 7.2], look: [0, 0.85, 0], fov: 30 });
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.32 });

  const tiers = [2, 1, 0].map((detail, index) => {
    const geo = new THREE.IcosahedronGeometry(0.86, detail);
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: C.white, flatShading: true }));
    const wire = new THREE.LineSegments(new THREE.WireframeGeometry(geo), lineMat(C.ink, 0.34));
    mesh.add(wire);
    mesh.position.set(-1.95 + index * 1.95, 0.92, 0);
    mesh.rotation.y = 0.4;
    scene.add(mesh);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 32), mat(C.surface, { basic: true }));
    plinth.position.set(mesh.position.x, 0.02, 0);
    scene.add(plinth);
    return { mesh, wire, detail };
  });

  const rail = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.015, 0.035), mat(C.light, { basic: true }));
  rail.position.set(0, 0.012, 1.15);
  scene.add(rail);

  const update = (t: number) => {
    const active = Math.floor(t / 2.4) % 3;
    tiers.forEach((tier, index) => {
      const isActive = index === active;
      const wireMaterial = tier.wire.material as THREE.LineBasicMaterial;
      wireMaterial.color.setHex(isActive ? C.accent : C.ink);
      wireMaterial.opacity = isActive ? 0.95 : 0.32;
      const bodyMaterial = tier.mesh.material as THREE.MeshLambertMaterial;
      bodyMaterial.color.setHex(isActive ? C.white : C.surface);
      tier.mesh.position.y = 0.92 + (isActive ? 0.06 + Math.sin(t * 3) * 0.02 : 0);
      tier.mesh.rotation.y = 0.4 + t * (isActive ? 0.35 : 0.12);
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 04 Frustum culling                                                  */
/* ------------------------------------------------------------------ */
function frustumCulling(): Demo {
  const { scene, camera } = studio({ pos: [0, 5.4, 8.6], look: [0, 0, 0], fov: 30 });
  ground(scene);
  grid(scene, { size: 18, divisions: 18, opacity: 0.35 });

  const boxes: { mesh: THREE.Mesh; edge: THREE.LineSegments }[] = [];
  const coords: { x: number; z: number }[] = [];
  for (let ix = 0; ix < 5; ix += 1) {
    for (let iz = 0; iz < 4; iz += 1) {
      const x = -2.9 + ix * 1.45;
      const z = -2.5 + iz * 1.5;
      const height = 0.55 + ((ix * 3 + iz * 5) % 4) * 0.24;
      const geo = new THREE.BoxGeometry(0.66, height, 0.66);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshLambertMaterial({ color: C.white, transparent: true, opacity: 1 })
      );
      mesh.position.set(x, height / 2, z);
      scene.add(mesh);
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(geo), lineMat(C.ink, 0.3));
      edge.position.copy(mesh.position);
      scene.add(edge);
      boxes.push({ mesh, edge });
      coords.push({ x, z });
    }
  }

  const apex = new THREE.Vector3(0, 0, 3.5);
  const spread = 3.35;
  const far = -2.9;
  const wedgeGeo = new THREE.BufferGeometry();
  wedgeGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [apex.x, 0.03, apex.z, -spread, 0.03, far, spread, 0.03, far],
      3
    )
  );
  wedgeGeo.setIndex([0, 1, 2]);
  const wedge = new THREE.Mesh(
    wedgeGeo,
    new THREE.MeshBasicMaterial({
      color: C.accent,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  scene.add(wedge);
  const wedgeEdge = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints([
      apex,
      new THREE.Vector3(-spread, 0.03, far),
      new THREE.Vector3(-spread, 0.03, far),
      new THREE.Vector3(spread, 0.03, far),
      new THREE.Vector3(spread, 0.03, far),
      apex
    ]),
    lineMat(C.accent, 0.9)
  );
  scene.add(wedgeEdge);

  const apexDot = sphere(0.1, C.accent);
  apexDot.position.set(0, 0.08, 3.5);
  scene.add(apexDot);

  const insideTest = (x: number, z: number, angle: number) => {
    const dx = x;
    const dz = z - apex.z;
    const localX = dx * Math.cos(-angle) - dz * Math.sin(-angle);
    const localZ = dx * Math.sin(-angle) + dz * Math.cos(-angle);
    if (localZ > 0 || localZ < far - apex.z) return false;
    const t = localZ / (far - apex.z);
    return Math.abs(localX) < spread * t + 0.25;
  };

  const update = (t: number) => {
    const angle = Math.sin(t * 0.4) * 1.0;
    wedge.rotation.y = angle;
    wedgeEdge.rotation.y = angle;
    apexDot.position.set(Math.sin(angle) * 3.5 * 0, 0.08, 3.5);
    apexDot.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
    boxes.forEach((item, index) => {
      const inside = insideTest(coords[index].x, coords[index].z, angle);
      const material = item.mesh.material as THREE.MeshLambertMaterial;
      material.color.setHex(inside ? C.white : C.surface);
      material.opacity = inside ? 1 : 0.7;
      item.mesh.visible = true;
      const edgeMaterial = item.edge.material as THREE.LineBasicMaterial;
      edgeMaterial.color.setHex(inside ? C.ink : C.light);
      edgeMaterial.opacity = inside ? 0.42 : 0.75;
    });
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 05 Fragment shader                                                  */
/* ------------------------------------------------------------------ */
function fragmentShader(): Demo {
  const { scene, camera } = studio({ pos: [0, 0, 9], look: [0, 0, 0], fov: 34 });

  const uniforms = {
    uTime: { value: 0 },
    uAccent: { value: new THREE.Color(C.accent) },
    uInk: { value: new THREE.Color(C.ink) },
    uPaper: { value: new THREE.Color(C.bg) },
    uSurface: { value: new THREE.Color(C.surface) }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uAccent;
      uniform vec3 uInk;
      uniform vec3 uPaper;
      uniform vec3 uSurface;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        p.x *= 1.6;
        float r = length(p);
        float a = atan(p.y, p.x);

        float wave = sin(r * 7.5 - uTime * 1.5 + sin(a * 2.0 + uTime * 0.3) * 0.9);
        float bands = smoothstep(0.82, 1.0, wave);
        vec3 color = mix(uPaper, uSurface, smoothstep(1.35, 0.15, r) * 0.9);
        color = mix(color, uInk, bands * 0.10);

        float ring1 = smoothstep(0.012, 0.0, abs(r - 0.62 - sin(uTime * 0.7) * 0.05));
        float ring2 = smoothstep(0.008, 0.0, abs(r - 0.95 - cos(uTime * 0.5) * 0.04));
        color = mix(color, uAccent, max(ring1, ring2 * 0.55));

        // pixel magnifier
        vec2 lens = p - vec2(0.62, -0.24);
        float lensR = length(lens);
        if (lensR < 0.47) {
          vec2 cell = floor(lens * 30.0) / 30.0;
          vec2 sampleP = p + (cell - lens) * 0.85;
          float sw = sin(sampleP.x * 9.0 + uTime * 1.2) * cos(sampleP.y * 11.0 - uTime);
          float grid = step(0.12, fract(lens * 30.0).x) * step(0.12, fract(lens * 30.0).y);
          vec3 pix = mix(uSurface, uAccent, smoothstep(0.15, 0.9, sw * 0.5 + 0.5));
          pix = mix(pix, uInk, smoothstep(0.6, 0.98, sw) * 0.55);
          color = mix(color, pix * (0.7 + grid * 0.3), smoothstep(0.47, 0.44, lensR));
          color = mix(color, uInk, smoothstep(0.008, 0.0, abs(lensR - 0.47)) * 0.45);
        }

        gl_FragColor = vec4(color, 1.0);
      }
    `
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  quad.frustumCulled = false;
  scene.add(quad);

  return {
    scene,
    camera,
    update: (t: number) => {
      uniforms.uTime.value = t;
    },
    dispose() {
      quad.geometry.dispose();
      material.dispose();
    }
  };
}

/* ------------------------------------------------------------------ */
/* 06 Vertex shader                                                    */
/* ------------------------------------------------------------------ */
function vertexShader(): Demo {
  const { scene, camera } = studio({ pos: [0, 3.8, 7.9], look: [0, 0.5, 0], fov: 30 });
  ground(scene, { y: -0.9 });
  grid(scene, { size: 16, divisions: 16, y: -0.88, opacity: 0.3 });

  const geometry = new THREE.PlaneGeometry(5.9, 3.9, 52, 30);
  geometry.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 },
    uPaper: { value: new THREE.Color(C.bg) },
    uInk: { value: new THREE.Color(C.ink) },
    uAccent: { value: new THREE.Color(C.accent) }
  };

  const vertexSource = /* glsl */ `
    uniform float uTime;
    varying float vHeight;
    void main() {
      vec3 p = position;
      float wave = sin(p.x * 1.6 + uTime * 1.2) * 0.44
                 + sin(p.z * 2.4 - uTime * 1.5) * 0.26
                 + sin((p.x + p.z) * 3.2 + uTime * 0.8) * 0.1;
      float falloff = smoothstep(3.4, 0.9, length(p.xz));
      p.y += wave * falloff;
      vHeight = wave * falloff;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }
  `;

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: vertexSource,
    fragmentShader: /* glsl */ `
      uniform vec3 uPaper;
      uniform vec3 uInk;
      uniform vec3 uAccent;
      varying float vHeight;
      void main() {
        float h = smoothstep(-0.6, 0.55, vHeight);
        vec3 color = mix(uInk, uPaper, h * 0.9);
        float crest = smoothstep(0.3, 0.42, vHeight);
        color = mix(color, uAccent, crest * 0.9);
        gl_FragColor = vec4(color, 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = 0.25;
  scene.add(mesh);

  const wireUniforms = { uTime: { value: 0 } };
  const wireMaterial = new THREE.ShaderMaterial({
    uniforms: wireUniforms,
    vertexShader: vertexSource,
    fragmentShader: /* glsl */ `
      void main() { gl_FragColor = vec4(0.04, 0.04, 0.04, 0.16); }
    `,
    wireframe: true,
    transparent: true,
    depthWrite: false
  });
  const wire = new THREE.Mesh(geometry, wireMaterial);
  wire.position.copy(mesh.position);
  scene.add(wire);

  const source = geometry.getAttribute("position") as THREE.BufferAttribute;
  const sampled: number[] = [];
  for (let i = 0; i < source.count; i += 4) sampled.push(i);
  const dotPositions = new Float32Array(sampled.length * 3);
  const dots = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(dotPositions, 3)),
    new THREE.PointsMaterial({ color: C.accent, size: 0.07 })
  );
  dots.position.copy(mesh.position);
  scene.add(dots);

  const waveAt = (x: number, z: number, t: number) => {
    const wave =
      Math.sin(x * 1.6 + t * 1.2) * 0.44 +
      Math.sin(z * 2.4 - t * 1.5) * 0.26 +
      Math.sin((x + z) * 3.2 + t * 0.8) * 0.1;
    const falloff = 1 - Math.min(1, Math.max(0, (Math.hypot(x, z) - 0.9) / 2.5));
    return wave * falloff;
  };

  const update = (t: number) => {
    uniforms.uTime.value = t;
    wireUniforms.uTime.value = t;
    const attr = dots.geometry.getAttribute("position") as THREE.BufferAttribute;
    sampled.forEach((index, slot) => {
      const x = source.getX(index);
      const z = source.getZ(index);
      const height = waveAt(x, z, t);
      if (height > 0.22) attr.setXYZ(slot, x, height, z);
      else attr.setXYZ(slot, 0, -99, 0);
    });
    attr.needsUpdate = true;
    dots.geometry.computeBoundingSphere();
  };

  return {
    scene,
    camera,
    update,
    dispose() {
      geometry.dispose();
      material.dispose();
      wireMaterial.dispose();
      dots.geometry.dispose();
      (dots.material as THREE.Material).dispose();
    }
  };
}

/* ------------------------------------------------------------------ */
/* 07 Billboarding                                                     */
/* ------------------------------------------------------------------ */
function billboarding(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.6, 7.0], look: [0, 1.05, 0], fov: 30 });
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.32 });

  const makeCharacter = (x: number) => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 0.55), mat(C.white));
    body.position.y = 0.5;
    group.add(body);
    const head = sphere(0.26, C.ink, { seg: 18 });
    head.position.y = 1.24;
    group.add(head);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.7), mat(C.surface, { basic: true }));
    foot.position.y = 0.03;
    group.add(foot);
    group.position.x = x;
    scene.add(group);
    return group;
  };

  const left = makeCharacter(-1.75);
  const right = makeCharacter(1.75);

  const makeBar = (floating = false) => {
    const bar = new THREE.Group();
    const back = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.3), mat(C.ink, { basic: true }));
    bar.add(back);
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.15), mat(C.accent, { basic: true }));
    fill.position.set(-0.14, 0, 0.005);
    bar.add(fill);
    bar.position.y = 1.95;
    if (floating) scene.add(bar);
    return bar;
  };

  const fixedBar = makeBar();
  left.add(fixedBar);
  fixedBar.position.y = 1.95;
  const cameraBar = makeBar(true);
  cameraBar.position.set(right.position.x, 1.95, 0);

  const update = (t: number) => {
    const orbit = Math.sin(t * 0.32) * 0.85;
    camera.position.set(Math.sin(orbit) * 7.0, 2.7 + Math.sin(t * 0.5) * 0.2, Math.cos(orbit) * 7.0);
    camera.lookAt(0, 1.05, 0);

    left.rotation.y = t * 0.95;
    cameraBar.lookAt(camera.position);
    right.position.z = Math.sin(t * 0.6) * 0.25;
    cameraBar.position.set(right.position.x, 1.95, right.position.z);
    fixedBar.position.set(0, 1.95, 0);
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 08 Quaternions                                                      */
/* ------------------------------------------------------------------ */
function quaternions(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.7, 7.6], look: [0, 1.5, 0], fov: 30 });
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.3 });

  const start = new THREE.Quaternion();
  const end = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(Math.PI * 0.45, (143 * Math.PI) / 180, Math.PI * 0.22)
  );

  const makeShip = (x: number, color: number) => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.15, 4), mat(color));
    body.rotation.z = -Math.PI / 2;
    group.add(body);
    const tip = sphere(0.1, C.accent);
    tip.position.x = 1.02;
    group.add(tip);
    group.position.set(x, 1.55, 0);
    scene.add(group);
    return group;
  };

  const leftShip = makeShip(-1.8, C.white);
  const rightShip = makeShip(1.8, C.white);
  const leftTip = sphere(0.1, C.ink);
  const rightTip = sphere(0.1, C.accent);
  scene.add(leftTip, rightTip);

  const rightTrail = new THREE.Line(new THREE.BufferGeometry(), lineMat(C.accent, 0.85));
  const leftTrail = new THREE.Line(new THREE.BufferGeometry(), lineMat(C.ink, 0.35));
  scene.add(leftTrail, rightTrail);

  const tipOffset = new THREE.Vector3(1.05, 0, 0);

  const sample = (mode: "euler" | "slerp", count = 64) => {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= count; i += 1) {
      const s = i / count;
      const q = new THREE.Quaternion();
      if (mode === "euler") {
        const e = new THREE.Euler().setFromQuaternion(end);
        q.setFromEuler(new THREE.Euler(e.x * s, e.y * s * 2.6, e.z * s));
      } else {
        q.copy(start).slerp(end, s);
      }
      points.push(tipOffset.clone().applyQuaternion(q));
    }
    return points;
  };
  const rightPoints = sample("slerp").map((p) => p.clone().add(rightShip.position));
  const leftPoints = sample("euler").map((p) => p.clone().add(leftShip.position));
  (rightTrail.geometry as THREE.BufferGeometry).setFromPoints(rightPoints);
  (leftTrail.geometry as THREE.BufferGeometry).setFromPoints(leftPoints);

  const update = (t: number) => {
    const cycle = 4.2;
    const p = (t % cycle) / cycle;
    const turn = clamp((p - 0.2) / 0.5);
    const eased = turn * turn * (3 - 2 * turn);

    const e = new THREE.Euler().setFromQuaternion(end);
    const qEuler = new THREE.Quaternion().setFromEuler(new THREE.Euler(e.x * eased, e.y * eased * 2.6, e.z * eased));
    leftShip.quaternion.copy(qEuler);
    const qSlerp = start.clone().slerp(end, eased);
    rightShip.quaternion.copy(qSlerp);

    leftTip.position.copy(tipOffset).applyQuaternion(qEuler).add(leftShip.position);
    rightTip.position.copy(tipOffset).applyQuaternion(qSlerp).add(rightShip.position);
    leftShip.position.y = 1.55 + Math.sin(t * 0.8) * 0.05;
    rightShip.position.y = 1.55 + Math.sin(t * 0.8 + Math.PI) * 0.05;
    leftTip.position.y = leftShip.position.y;
    rightTip.position.y = rightShip.position.y;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 09 Z-fighting                                                       */
/* ------------------------------------------------------------------ */
function zFighting(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.7, 7.6], look: [0, 0.2, 0], fov: 30 });
  scene.background = new THREE.Color(C.surface);
  const perspective = camera as THREE.PerspectiveCamera;
  perspective.near = 0.1;
  perspective.far = 240;
  perspective.updateProjectionMatrix();

  const slabGeo = new THREE.BoxGeometry(2.8, 0.28, 2.6);
  const decalGeo = new THREE.PlaneGeometry(1.95, 1.95);

  for (const x of [-1.65, 1.65]) {
    const slab = new THREE.Mesh(slabGeo, mat(C.white));
    slab.position.set(x, 0.14, 0);
    scene.add(slab);
  }

  const leftDecal = new THREE.Mesh(decalGeo, new THREE.MeshBasicMaterial({ color: C.accent }));
  leftDecal.rotation.x = -Math.PI / 2;
  leftDecal.position.set(-1.65, 0.2802, 0);
  scene.add(leftDecal);

  const rightDecal = new THREE.Mesh(
    decalGeo,
    new THREE.MeshBasicMaterial({
      color: C.accent,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4
    })
  );
  rightDecal.rotation.x = -Math.PI / 2;
  rightDecal.position.set(1.65, 0.28, 0);
  scene.add(rightDecal);

  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 3.2), mat(C.tertiary, { basic: true, opacity: 0.35 }));
  divider.position.y = 0.3;
  scene.add(divider);

  const update = (t: number) => {
    const jitter = Math.sin(t * 27) * Math.sin(t * 6.3) * 0.004;
    camera.position.x = jitter;
    camera.position.y = 2.7 + jitter * 0.5;
    camera.lookAt(0, 0.2, 0);
    leftDecal.position.y = 0.2802 + jitter * 0.12;
  };

  return createDemo(scene, camera, update);
}

/* ------------------------------------------------------------------ */
/* 10 Octahedral impostor                                              */
/* ------------------------------------------------------------------ */
const OCT_GLSL = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec2 uDirSample;
  uniform float uGrid;
  varying vec2 vUv;

  vec2 octEncode(vec3 n) {
    n /= (abs(n.x) + abs(n.y) + abs(n.z) + 1e-5);
    vec2 uv = n.xy;
    if (n.z < 0.0) uv = (1.0 - abs(n.yx)) * sign(n.xy + 1e-5);
    return uv * 0.5 + 0.5;
  }

  vec4 cell(vec2 index) {
    return texture2D(uAtlas, (index + 0.5) / uGrid);
  }

  void main() {
    float lift = 0.62 + max(0.0, uDirSample.y) * 0.35;
    float side = uDirSample.x * 0.3;
    vec3 dir = normalize(vec3(side, lift, 0.85));
    vec2 oct = octEncode(dir);
    vec2 g = clamp(oct, 0.0001, 0.9999) * uGrid;
    vec2 base = floor(g);
    vec2 f = fract(g);

    vec2 c0;
    vec2 c1;
    vec2 c2;
    float w0;
    float w1;
    float w2;

    if (f.x + f.y <= 1.0) {
      c0 = base;
      c1 = base + vec2(1.0, 0.0);
      c2 = base + vec2(0.0, 1.0);
      w1 = f.x;
      w2 = f.y;
      w0 = 1.0 - w1 - w2;
    } else {
      c0 = base + vec2(1.0, 1.0);
      c1 = base + vec2(0.0, 1.0);
      c2 = base + vec2(1.0, 0.0);
      w1 = 1.0 - f.x;
      w2 = 1.0 - f.y;
      w0 = 1.0 - w1 - w2;
    }

    c0 = clamp(c0, vec2(0.0), vec2(uGrid - 1.0));
    c1 = clamp(c1, vec2(0.0), vec2(uGrid - 1.0));
    c2 = clamp(c2, vec2(0.0), vec2(uGrid - 1.0));

    vec4 a = cell(c0);
    vec4 b = cell(c1);
    vec4 d = cell(c2);
    float alpha = a.a * w0 + b.a * w1 + d.a * w2;
    if (alpha < 0.4) discard;
    vec3 color = (a.rgb * a.a * w0 + b.rgb * b.a * w1 + d.rgb * d.a * w2) / max(alpha, 0.001);
    gl_FragColor = vec4(color, 1.0);
  }
`;

function makeAtlasTexture(size = 1024, grid = 8) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  const cellSize = size / grid;

  for (let j = 0; j < grid; j += 1) {
    for (let i = 0; i < grid; i += 1) {
      const u = (i + 0.5) / grid;
      const v = (j + 0.5) / grid;
      const dx = (u * 2 - 1) * 1.2;
      const dy = (v * 2 - 1) * 1.2;
      const cx = i * cellSize + cellSize / 2;
      const cy = size - (j * cellSize + cellSize / 2);
      const s = cellSize;

      const light = clamp(0.42 + dx * 0.32 + dy * 0.18, 0, 1);
      const base = Math.round(26 + (1 - light) * 120);

      // trunk
      ctx.fillStyle = `rgb(${base},${base},${base + 2})`;
      ctx.fillRect(cx - s * 0.045, cy + s * 0.12, s * 0.09, s * 0.3);

      // canopy: three stacked triangles, shaded left to right
      for (let layer = 0; layer < 3; layer += 1) {
        const y = cy - s * 0.4 + layer * s * 0.19;
        const half = s * (0.24 - layer * 0.03);
        const gradient = ctx.createLinearGradient(cx - half, y, cx + half, y + s * 0.16);
        const shade = Math.round(base + 26 - layer * 6);
        gradient.addColorStop(0, `rgb(${Math.round(shade * 0.7)},${Math.round(shade * 0.7)},${Math.round(shade * 0.72)})`);
        gradient.addColorStop(1, `rgb(${shade + 30},${shade + 30},${shade + 32})`);
        ctx.beginPath();
        ctx.moveTo(cx, y - s * 0.16);
        ctx.lineTo(cx + half, y + s * 0.15);
        ctx.lineTo(cx - half, y + s * 0.15);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();
      }

      const highlight = clamp(light * 1.1 - 0.45, 0, 1);
      if (highlight > 0.02) {
        ctx.globalAlpha = highlight * 0.9;
        ctx.beginPath();
        ctx.ellipse(cx - dx * s * 0.12, cy - s * 0.1 + dy * s * 0.06, s * 0.13, s * 0.17, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgb(200,50,20)";
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return { texture, canvas };
}

function octahedralImpostor(): Demo {
  const { scene, camera } = studio({ pos: [0, 2.6, 7.4], look: [0, 1.3, 0], fov: 30 });
  ground(scene);
  grid(scene, { size: 16, divisions: 16, opacity: 0.3 });

  const { texture, canvas } = makeAtlasTexture(1024, 8);

  const uniforms = {
    uAtlas: { value: texture },
    uDirSample: { value: new THREE.Vector2(0, 0) },
    uGrid: { value: 8 }
  };
  const quadMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: OCT_GLSL,
    side: THREE.DoubleSide
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), quadMaterial);
  quad.position.set(0, 1.5, 0);
  scene.add(quad);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.15, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: C.light, wireframe: true, transparent: true, opacity: 0.45 })
  );
  scene.add(dome);
  const horizon = ring(2.15, C.light, 0.65);
  scene.add(horizon);

  for (let i = 0; i < 6; i += 1) {
    const azimuth = (i / 6) * Math.PI * 2;
    const elevation = 0.62;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.3, 4), mat(C.ink));
    cone.position.set(
      Math.cos(azimuth) * Math.cos(elevation) * 2.2,
      Math.sin(elevation) * 2.2,
      Math.sin(azimuth) * Math.cos(elevation) * 2.2
    );
    cone.lookAt(0, 1.1, 0);
    cone.rotateX(Math.PI / 2);
    scene.add(cone);
  }

  const activeMarker = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 4), mat(C.accent));
  scene.add(activeMarker);

  const plate = new THREE.Group();
  plate.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.45),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true })
    )
  );
  plate.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.45, 1.45)),
      lineMat(C.ink, 0.25)
    )
  );
  const gridLines: THREE.Vector3[] = [];
  for (let i = 1; i < 8; i += 1) {
    const p = -0.725 + (i / 8) * 1.45;
    gridLines.push(new THREE.Vector3(p, -0.725, 0.002), new THREE.Vector3(p, 0.725, 0.002));
    gridLines.push(new THREE.Vector3(-0.725, p, 0.002), new THREE.Vector3(0.725, p, 0.002));
  }
  plate.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gridLines), lineMat(C.ink, 0.18)));
  plate.position.set(2.45, 1.55, -1.1);
  plate.rotation.y = -0.55;
  scene.add(plate);

  const splitLine = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.02),
    mat(C.accent, { basic: true, opacity: 0.6 })
  );
  splitLine.position.set(0, 0.5, 0.01);
  scene.add(splitLine);

  const dir = new THREE.Vector3();

  const update = (t: number) => {
    const azimuth = t * 0.5;
    const elevation = 0.5 + Math.sin(t * 0.35) * 0.2;
    const r = 2.2;
    const mx = Math.cos(azimuth) * Math.cos(elevation) * r;
    const my = Math.sin(elevation) * r;
    const mz = Math.sin(azimuth) * Math.cos(elevation) * r;
    activeMarker.position.set(mx, my, mz);
    activeMarker.lookAt(0, 1.1, 0);
    activeMarker.rotateX(Math.PI / 2);
    activeMarker.scale.setScalar(1 + Math.sin(t * 3) * 0.1);

    dir.set(mx, my - 1.1, mz).normalize();
    uniforms.uDirSample.value.set(dir.x, Math.max(0, dir.y));

    quad.position.y = 1.5 + Math.sin(t * 0.9) * 0.03;
    splitLine.position.y = 0.5 + Math.sin(t * 0.9) * 0.03;
    plate.rotation.y = -0.55 + Math.sin(t * 0.25) * 0.05;
  };

  return {
    scene,
    camera,
    update,
    dispose() {
      texture.dispose();
      canvas.width = 1;
      scene.traverse((obj: THREE.Object3D) => {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = (mesh as unknown as { material?: THREE.Material }).material;
        if (material) {
          if ((material as THREE.MeshBasicMaterial).map) (material as THREE.MeshBasicMaterial).map?.dispose();
          material.dispose();
        }
      });
      quadMaterial.dispose();
    }
  };
}

export const scenes3d: Record<string, () => Demo> = {
  raycasting,
  normals,
  "level-of-detail": levelOfDetail,
  "frustum-culling": frustumCulling,
  "fragment-shader": fragmentShader,
  "vertex-shader": vertexShader,
  billboarding,
  quaternions,
  "z-fighting": zFighting,
  "octahedral-impostor": octahedralImpostor
};
