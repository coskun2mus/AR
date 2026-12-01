// ARABA 4D+ WebAR Etkileşim ve Kontrol Scripti

const CAR_COLORS = [
  { name: "Kırmızı", hex: "#dc2626" },
  { name: "Sarı", hex: "#eab308" },
  { name: "Mavi", hex: "#2563eb" },
  { name: "Turuncu", hex: "#f97316" },
  { name: "Yeşil", hex: "#10b981" },
  { name: "Beyaz", hex: "#f1f5f9" }
];

let colorIndex = 0;
let isDriving = true;
let isSpinning = true;
let isPreviewMode = false;
let hasTargetFile = false;
let audioCtx = null;

// DOM Referansları
const sceneEl = document.getElementById("ar-scene");
const arTarget = document.getElementById("ar-target");
const carAnchor = document.getElementById("car-anchor");
const carRig = document.getElementById("car-rig");
const carBodyGroup = document.getElementById("car-body-group");
const previewSky = document.getElementById("preview-sky");
const previewFloor = document.getElementById("preview-floor");

const statusPill = document.getElementById("status-pill");
const statusText = document.getElementById("status-text");
const scanGuide = document.getElementById("scan-guide");
const setupModal = document.getElementById("setup-modal");
const infoDrawer = document.getElementById("info-drawer");

const btnColor = document.getElementById("btn-color");
const btnHorn = document.getElementById("btn-horn");
const btnDrive = document.getElementById("btn-drive");
const btnSpin = document.getElementById("btn-spin");
const btnInfo = document.getElementById("btn-info");
const btnCloseInfo = document.getElementById("btn-close-info");
const btnMode = document.getElementById("btn-mode");
const btnStartPreview = document.getElementById("btn-start-preview");

// Durum göstergesini güncelle
function setStatus(text, stateClass = "") {
  statusText.textContent = text;
  statusPill.className = "status-pill" + (stateClass ? ` ${stateClass}` : "");
}

// Web Audio API ile çift tonlu gerçekçi araba kornası (harici MP3 gerekmez)
function playHorn() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1400, now);

    // Çift tonlu korna (349 Hz + 440 Hz)
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    osc1.type = "sawtooth";
    osc2.type = "triangle";
    osc1.frequency.setValueAtTime(349.23, now);
    osc2.frequency.setValueAtTime(440.0, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.03);
    gain.gain.setValueAtTime(0.18, now + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    // İkinci kısa "bip"
    gain.gain.setValueAtTime(0.001, now + 0.34);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.37);
    gain.gain.setValueAtTime(0.18, now + 0.62);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.75);
    osc2.stop(now + 0.75);
  } catch (err) {
    console.warn("Ses çalınamadı:", err);
  }
}

// GLB Araba Boya Materyalleri ve Otomatik Hizalama
const glbCarEl = document.getElementById("glb-car");
let glbPaintMaterials = [];

if (glbCarEl) {
  glbCarEl.addEventListener("model-loaded", () => {
    const mesh = glbCarEl.getObject3D("mesh");
    if (!mesh) return;

    // 1) Boyutu otomatik normalize et (en uzun kenar ~2.0 birim) ve tekerlekleri y=0'a oturt
    const box = new THREE.Box3().setFromObject(mesh);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const targetScale = 2.0 / maxDim;
    mesh.scale.setScalar(targetScale);

    const scaledBox = new THREE.Box3().setFromObject(mesh);
    const center = scaledBox.getCenter(new THREE.Vector3());
    mesh.position.x -= center.x;
    mesh.position.z -= center.z;
    mesh.position.y -= scaledBox.min.y;

    // 2) Kırmızı gövde boya materyallerini bul (Renk Değiştir butonu için)
    glbPaintMaterials = [];
    mesh.traverse((node) => {
      if (node.isMesh && node.material && node.material.color) {
        const c = node.material.color;
        if (c.r > 0.35 && c.r > c.g * 1.4 && c.r > c.b * 1.4) {
          glbPaintMaterials.push(node.material);
        }
      }
    });
  });
}

// Renk Değiştir
function cycleCarColor() {
  colorIndex = (colorIndex + 1) % CAR_COLORS.length;
  const chosen = CAR_COLORS[colorIndex];
  if (glbPaintMaterials.length > 0) {
    glbPaintMaterials.forEach((mat) => {
      mat.color.set(chosen.hex);
      mat.needsUpdate = true;
    });
  } else {
    const paintParts = document.querySelectorAll(".car-paint");
    paintParts.forEach((part) => {
      part.setAttribute("color", chosen.hex);
    });
  }
  btnColor.textContent = `🎨 ${chosen.name}`;
}

// 3D Önizleme Moduna Geç (Kamerasız / targets.mind olmadan test için)
function enterPreviewMode() {
  isPreviewMode = true;
  setupModal.classList.add("hidden");
  scanGuide.classList.add("hidden");

  // Eğer MindAR çalışıyorsa durdur
  try {
    const mindarSystem = sceneEl.systems["mindar-image-system"];
    if (mindarSystem && mindarSystem.controller) {
      mindarSystem.stop();
    }
  } catch (_) {}

  // Arabayı doğrudan sahneye al ve kameranın önüne yerleştir
  sceneEl.appendChild(carAnchor);
  carAnchor.setAttribute("position", "0 -0.52 -2.3");
  carAnchor.setAttribute("rotation", "10 30 0");
  carAnchor.setAttribute("scale", "0.75 0.75 0.75");
  carAnchor.setAttribute("visible", "true");

  previewSky.setAttribute("visible", "true");
  previewFloor.setAttribute("visible", "true");

  setStatus("3D Önizleme Modu", "preview");
  btnMode.textContent = "📷 AR Modu";
}

// Gerçek AR Kamera Moduna Geç
async function enterARMode() {
  if (!hasTargetFile) {
    setupModal.classList.remove("hidden");
    return;
  }

  isPreviewMode = false;
  setupModal.classList.add("hidden");
  previewSky.setAttribute("visible", "false");
  previewFloor.setAttribute("visible", "false");

  // Arabayı tekrar AR hedefine bağla
  arTarget.appendChild(carAnchor);
  carAnchor.setAttribute("position", "0 0 0.08");
  carAnchor.setAttribute("rotation", "90 0 0");
  carAnchor.setAttribute("scale", "0.42 0.42 0.42");

  scanGuide.classList.remove("hidden");
  setStatus("Kart Aranıyor...", "");
  btnMode.textContent = "🖥️ Önizleme";

  try {
    const mindarSystem = sceneEl.systems["mindar-image-system"];
    await mindarSystem.start();
  } catch (err) {
    console.error("Kamera / MindAR başlatılamadı:", err);
    setStatus("Kamera İzni Gerekli", "");
    alert(
      "Kamera başlatılamadı. Lütfen tarayıcıda kamera izni verin ve HTTPS (veya localhost) üzerinden açtığınızdan emin olun."
    );
  }
}

// Animasyon Döngüsü (Tekerlek dönmesi, motor titreşimi ve 360° dönüş)
let rigAngle = 0;
let wheelAngle = 0;
let lastTime = performance.now();

function animate(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;

  if (isSpinning && carRig) {
    rigAngle = (rigAngle + dt * 32) % 360;
    carRig.setAttribute("rotation", `0 ${rigAngle} 0`);
  }

  if (isDriving) {
    wheelAngle = (wheelAngle + dt * 420) % 360;
    const wheels = document.querySelectorAll(".car-wheel");
    wheels.forEach((w) => {
      w.setAttribute("rotation", `${wheelAngle} 0 0`);
    });

    if (carBodyGroup) {
      const bounce = Math.sin(now * 0.03) * 0.012;
      carBodyGroup.setAttribute("position", `0 ${bounce.toFixed(4)} 0`);
    }
  }

  requestAnimationFrame(animate);
}

// Önizleme modunda parmakla / fareyle arabayı döndürme
let isDragging = false;
let lastPointerX = 0;

window.addEventListener("pointerdown", (e) => {
  if (!isPreviewMode || e.target.closest("button, a, .modal-card, .info-drawer")) return;
  isDragging = true;
  lastPointerX = e.clientX;
});

window.addEventListener("pointermove", (e) => {
  if (!isDragging || !isPreviewMode) return;
  const deltaX = e.clientX - lastPointerX;
  lastPointerX = e.clientX;
  rigAngle = (rigAngle + deltaX * 0.7) % 360;
  carRig.setAttribute("rotation", `0 ${rigAngle} 0`);
});

window.addEventListener("pointerup", () => {
  isDragging = false;
});

// Buton Olayları
btnColor.addEventListener("click", cycleCarColor);

btnHorn.addEventListener("click", () => {
  playHorn();
  btnHorn.classList.add("active");
  setTimeout(() => btnHorn.classList.remove("active"), 650);
});

btnDrive.addEventListener("click", () => {
  isDriving = !isDriving;
  btnDrive.classList.toggle("active", isDriving);
});

btnSpin.addEventListener("click", () => {
  isSpinning = !isSpinning;
  btnSpin.classList.toggle("active", isSpinning);
});

btnInfo.addEventListener("click", () => {
  infoDrawer.classList.toggle("hidden");
  btnInfo.classList.toggle("active", !infoDrawer.classList.contains("hidden"));
});

btnCloseInfo.addEventListener("click", () => {
  infoDrawer.classList.add("hidden");
  btnInfo.classList.remove("active");
});

// Durum ve MindAR Başlatma (arReady / arError ile güvenli takip)
const btnStartPreviewEl = document.getElementById("btn-start-preview");
if (btnStartPreviewEl) {
  btnStartPreviewEl.addEventListener("click", () => {
    window.location.href = "./preview.html";
  });
}

// MindAR hazır olduğunda
sceneEl.addEventListener("arReady", () => {
  setupModal.classList.add("hidden");
  scanGuide.classList.remove("hidden");
  setStatus("Kamera Hazır — Kartı Gösterin", "");
});

sceneEl.addEventListener("arError", (event) => {
  console.error("MindAR Hatası:", event);
  setStatus("Kamera İzni Gerekli", "");
  const titleEl = setupModal.querySelector("h2");
  const descEl = setupModal.querySelector("p");
  if (titleEl) titleEl.textContent = "Kamera Açılamadı";
  if (descEl) {
    descEl.innerHTML =
      "Tarayıcı bu pencerede (ör. önizleme kutusunda) kameraya izin vermiyor olabilir. " +
      "Lütfen linki <strong>yeni sekmede</strong> veya doğrudan <strong>telefonunuzda</strong> açın.";
  }
  setupModal.classList.remove("hidden");
});

// MindAR Hedef Olayları
arTarget.addEventListener("targetFound", () => {
  scanGuide.classList.add("hidden");
  setStatus("ARABA Kartı Algılandı!", "found");
});

arTarget.addEventListener("targetLost", () => {
  scanGuide.classList.remove("hidden");
  setStatus("Kart Aranıyor...", "");
});

// Uygulama Başlangıcı
async function initApp() {
  requestAnimationFrame(animate);
  setStatus("AR Başlatılıyor...", "");

  try {
    const res = await fetch("./targets.mind", { method: "HEAD", cache: "no-store" });
    if (!res.ok) {
      setStatus("targets.mind Bulunamadı", "");
      setupModal.classList.remove("hidden");
    }
  } catch (_) {
    setStatus("targets.mind Bulunamadı", "");
    setupModal.classList.remove("hidden");
  }
}

if (sceneEl.hasLoaded) {
  initApp();
} else {
  sceneEl.addEventListener("loaded", initApp);
}
