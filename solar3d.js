(function () {
  if (typeof THREE === 'undefined') {
    console.error('Three.js를 불러오지 못했습니다.');
    return;
  }

const container = document.getElementById('solar-canvas-wrap');
const infoPanel = document.getElementById('planet-info-panel');
const infoName = document.getElementById('info-planet-name');
const infoSub = document.getElementById('info-planet-sub');
const infoDesc = document.getElementById('info-planet-desc');
const infoEnergy = document.getElementById('info-planet-energy');
const btnPause = document.getElementById('btn-pause');
const btnOrbits = document.getElementById('btn-orbits');
const btnReset = document.getElementById('btn-reset');
const speedSlider = document.getElementById('speed-slider');

// 씬, 카메라, 렌더러
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x040712, 0.0018);

const camera = new THREE.PerspectiveCamera(
  52,
  container.clientWidth / container.clientHeight,
  0.1,
  2000
);
camera.position.set(0, 58, 128);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(container.clientWidth, container.clientHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

// OrbitControls
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 12;
controls.maxDistance = 320;

// 조명
const ambientLight = new THREE.AmbientLight(0x4b6399, 0.55);
scene.add(ambientLight);

const sunLight = new THREE.PointLight(0xfff1d0, 3.2, 500, 0.7);
scene.add(sunLight);

// 절차적 행성 텍스처 생성 (외부 이미지 CORS 없이 고품질 표면 구현)
function createPlanetTexture(baseHex, bandHex, noiseHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 부드러운 대기/표면 줄무늬
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = bandHex;
    ctx.globalAlpha = 0.08 + Math.random() * 0.14;
    const y = Math.random() * canvas.height;
    const h = 4 + Math.random() * 18;
    ctx.fillRect(0, y, canvas.width, h);
  }

  // 미세 크레이터 / 구름 입자
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = noiseHex;
    ctx.globalAlpha = 0.05 + Math.random() * 0.12;
    ctx.beginPath();
    ctx.arc(
      Math.random() * canvas.width,
      Math.random() * canvas.height,
      1 + Math.random() * 7,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.encoding = THREE.sRGBEncoding;
  return texture;
}

// 태양 글로우 스프라이트
function createGlowTexture(innerColor, outerColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.35, outerColor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

// 다층 별빛 배경 + 성운 먼지
function createStarfield() {
  const starGeo = new THREE.BufferGeometry();
  const count = 4200;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const palette = [
    new THREE.Color(0xe6eefc),
    new THREE.Color(0xbcd4ff),
    new THREE.Color(0xf6e7c1),
    new THREE.Color(0xa89bff)
  ];

  for (let i = 0; i < count; i++) {
    const r = 240 + Math.random() * 520;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);

    const c = palette[Math.floor(Math.random() * palette.length)];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const starMat = new THREE.PointsMaterial({
    size: 1.45,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false
  });

  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);
  return stars;
}

const stars = createStarfield();

// 태양 생성
const sunGeo = new THREE.SphereGeometry(8.5, 48, 48);
const sunMat = new THREE.MeshBasicMaterial({
  map: createPlanetTexture('#ffb84d', '#ffe6a3', '#ff7b29')
});
const sunMesh = new THREE.Mesh(sunGeo, sunMat);
sunMesh.userData = {
  name: '태양 (Sun)',
  sub: 'SOLAR CENTER · 생명 에너지의 근원',
  energy: '활력 · 순환 · 의식의 중심',
  desc: '태양계의 중심에서 모든 행성에 빛과 온기를 전합니다. 아침 햇빛은 생체 시계를 깨우고 세로토닌 분비를 돕습니다.'
};
scene.add(sunMesh);

const sunGlow = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: createGlowTexture('rgba(255, 244, 210, 0.95)', 'rgba(255, 170, 70, 0.35)'),
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false
  })
);
sunGlow.scale.set(44, 44, 1);
scene.add(sunGlow);

// 행성 데이터 (홀리스틱 힐링 키워드 포함)
const planetDefs = [
  {
    id: 'mercury',
    name: '수성 (Mercury)',
    sub: '공전 주기 88일 · 명료함',
    energy: '집중 · 가벼움 · 소통',
    desc: '태양에 가장 가까운 행성으로 빠른 리듬을 지닙니다. 복잡한 생각을 정리하고 명료한 의도를 세우는 데 영감을 줍니다.',
    radius: 1.4,
    distance: 16,
    speed: 0.022,
    colors: ['#9aa0a6', '#cfd4da', '#6e7378']
  },
  {
    id: 'venus',
    name: '금성 (Venus)',
    sub: '공전 주기 225일 · 조화와 온기',
    energy: '자기사랑 · 감각 · 부드러움',
    desc: '은은한 황금빛 대기를 품은 행성입니다. 스스로를 따뜻하게 돌보는 이완과 감각적 치유를 상징합니다.',
    radius: 2.3,
    distance: 23,
    speed: 0.016,
    colors: ['#d9b37c', '#f2d9ad', '#a87d45']
  },
  {
    id: 'earth',
    name: '지구 & 달 (Earth & Moon)',
    sub: '공전 주기 365일 · 생명과 달빛',
    energy: '접지(Grounding) · 호흡 · 자연 회복',
    desc: '푸른 바다와 달빛이 공명하는 우리의 터전입니다. 달의 29.5일 주기와 함께 몸과 마음의 자연스러운 균형을 이룹니다.',
    radius: 2.6,
    distance: 32,
    speed: 0.012,
    colors: ['#2b6cb0', '#63b3ed', '#48bb78'],
    hasMoon: true
  },
  {
    id: 'mars',
    name: '화성 (Mars)',
    sub: '공전 주기 687일 · 활력과 용기',
    energy: '생명력 · 순환 · 추진력',
    desc: '따뜻한 붉은빛을 띤 행성으로, 무기력함을 깨우고 건강한 신체 활동과 혈액 순환을 북돋는 에너지를 상징합니다.',
    radius: 1.9,
    distance: 42,
    speed: 0.0095,
    colors: ['#c55a3d', '#e58e73', '#8c341f']
  },
  {
    id: 'jupiter',
    name: '목성 (Jupiter)',
    sub: '공전 주기 11.9년 · 확장과 포용',
    energy: '여유 · 감사 · 넓은 시야',
    desc: '태양계에서 가장 거대한 행성입니다. 작은 불안을 넘어 넓고 여유로운 마음으로 삶을 바라보게 합니다.',
    radius: 5.2,
    distance: 58,
    speed: 0.006,
    colors: ['#c99e72', '#e8cfb2', '#9e6b43']
  },
  {
    id: 'saturn',
    name: '토성 (Saturn)',
    sub: '공전 주기 29.5년 · 고요한 질서',
    energy: '안정 · 경계 · 깊은 명상',
    desc: '아름다운 얼음 고리를 두른 행성으로, 흔들리지 않는 내면의 중심과 규칙적인 치유 루틴을 상징합니다.',
    radius: 4.4,
    distance: 78,
    speed: 0.0044,
    colors: ['#d6be8a', '#f0dfb8', '#9e8450'],
    hasRing: true
  },
  {
    id: 'uranus',
    name: '천왕성 (Uranus)',
    sub: '공전 주기 84년 · 맑은 전환',
    energy: '해방 · 신선한 호흡 · 직관',
    desc: '청록빛의 고요한 행성입니다. 오래된 긴장과 습관을 내려놓고 신선한 관점으로 마음을 환기시킵니다.',
    radius: 3.1,
    distance: 96,
    speed: 0.0031,
    colors: ['#7fd4e6', '#b8f0fa', '#4ca6b8']
  },
  {
    id: 'neptune',
    name: '해왕성 (Neptune)',
    sub: '공전 주기 165년 · 깊은 숙면',
    energy: '심해 이완 · 꿈 · 정화',
    desc: '깊은 밤하늘과 바다를 닮은 푸른 행성입니다. 깊은 수면과 무의식의 정화를 돕는 고요한 파동을 전합니다.',
    radius: 3.0,
    distance: 112,
    speed: 0.0024,
    colors: ['#2b57c4', '#60a5fa', '#1e3a8a']
  }
];

const clickableMeshes = [sunMesh];
const orbitLines = [];
const planetObjects = [];

planetDefs.forEach((def, index) => {
  // 궤도선
  const orbitGeo = new THREE.RingGeometry(def.distance - 0.12, def.distance + 0.12, 128);
  const orbitMat = new THREE.MeshBasicMaterial({
    color: 0xbcd4ff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.18
  });
  const orbitRing = new THREE.Mesh(orbitGeo, orbitMat);
  orbitRing.rotation.x = Math.PI / 2;
  scene.add(orbitRing);
  orbitLines.push(orbitRing);

  // 피벗 그룹
  const pivot = new THREE.Group();
  pivot.rotation.y = index * 1.15;
  scene.add(pivot);

  // 행성 메쉬
  const geo = new THREE.SphereGeometry(def.radius, 36, 36);
  const mat = new THREE.MeshStandardMaterial({
    map: createPlanetTexture(def.colors[0], def.colors[1], def.colors[2]),
    roughness: 0.72,
    metalness: 0.08
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.x = def.distance;
  mesh.userData = def;
  pivot.add(mesh);
  clickableMeshes.push(mesh);

  // 지구에 달 추가
  let moonPivot = null;
  if (def.hasMoon) {
    moonPivot = new THREE.Group();
    mesh.add(moonPivot);
    const moonGeo = new THREE.SphereGeometry(0.68, 24, 24);
    const moonMat = new THREE.MeshStandardMaterial({
      map: createPlanetTexture('#dce4f2', '#f6e7c1', '#94a3b8'),
      roughness: 0.85
    });
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonMesh.position.x = 4.6;
    moonPivot.add(moonMesh);
  }

  // 토성 고리 추가
  if (def.hasRing) {
    const ringGeo = new THREE.RingGeometry(def.radius * 1.38, def.radius * 2.3, 64);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf0dfb8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.62,
      roughness: 0.6
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2.4;
    mesh.add(ring);
  }

  planetObjects.push({ pivot, mesh, def, moonPivot });
});

// 행성 클릭 인터랙션 (Raycaster)
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let focusedObject = null;

function showPlanetInfo(data) {
  infoName.textContent = data.name;
  infoSub.textContent = data.sub;
  infoEnergy.textContent = `✦ ${data.energy}`;
  infoDesc.textContent = data.desc;
  infoPanel.classList.add('show');
}

renderer.domElement.addEventListener('click', (event) => {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(clickableMeshes, false);

  if (hits.length > 0) {
    const target = hits[0].object;
    focusedObject = target;
    showPlanetInfo(target.userData);
  }
});

// HUD 컨트롤
let isPaused = false;
let speedMultiplier = 1;
let showOrbits = true;

btnPause.addEventListener('click', () => {
  isPaused = !isPaused;
  btnPause.textContent = isPaused ? '▶ 공전 재생' : '⏸ 공전 일시정지';
});

btnOrbits.addEventListener('click', () => {
  showOrbits = !showOrbits;
  orbitLines.forEach((line) => {
    line.visible = showOrbits;
  });
  btnOrbits.textContent = showOrbits ? '◯ 궤도선 숨기기' : '◯ 궤도선 보기';
});

btnReset.addEventListener('click', () => {
  focusedObject = null;
  camera.position.set(0, 58, 128);
  controls.target.set(0, 0, 0);
  infoPanel.classList.remove('show');
});

speedSlider.addEventListener('input', (e) => {
  speedMultiplier = Number(e.target.value);
});

// 애니메이션 루프
const targetVec = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);

  stars.rotation.y += 0.00018;
  sunMesh.rotation.y += 0.002;

  if (!isPaused) {
    planetObjects.forEach((obj) => {
      obj.pivot.rotation.y += obj.def.speed * speedMultiplier;
      obj.mesh.rotation.y += 0.01;
      if (obj.moonPivot) {
        obj.moonPivot.rotation.y += 0.045 * speedMultiplier;
      }
    });
  }

  if (focusedObject) {
    focusedObject.getWorldPosition(targetVec);
    controls.target.lerp(targetVec, 0.06);
  }

  controls.update();
  renderer.render(scene, camera);
}

animate();

// 리사이즈 대응
window.addEventListener('resize', () => {
  if (!container) return;
  camera.aspect = container.clientWidth / container.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(container.clientWidth, container.clientHeight);
});
})();
