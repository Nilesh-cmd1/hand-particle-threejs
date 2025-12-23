// ===============================
// GLOBAL VARIABLES
// ===============================
let scene, camera, renderer;
let particleSystem;

const particleCount = 10000;
const positions = new Float32Array(particleCount * 3);
const colors = new Float32Array(particleCount * 3);

let handLandmarks = null;
let templateIndex = 0;
let lastGesture = "None";
let expansionFactor = 1.0;

const baseColor = new THREE.Color(0xffffff);

// ===============================
// THREE.JS SETUP
// ===============================
function initThree() {
    scene = new THREE.Scene();

    camera = new THREE.PerspectiveCamera(
        75,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
    );
    camera.position.z = 5;

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);

    const geometry = new THREE.BufferGeometry();

    for (let i = 0; i < particleCount * 3; i++) {
        positions[i] = (Math.random() - 0.5) * 10;
        colors[i] = 1.0;
    }

    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
        size: 0.05,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false
    });

    particleSystem = new THREE.Points(geometry, material);
    scene.add(particleSystem);

    window.addEventListener("resize", onWindowResize);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// ===============================
// MEDIAPIPE HAND TRACKING
// ===============================
const videoElement = document.getElementById("webcam-feed");

const hands = new Hands({
    locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
});

hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.7,
    minTrackingConfidence: 0.5,
});

hands.onResults((results) => {
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        handLandmarks = results.multiHandLandmarks[0];
    } else {
        handLandmarks = null;
    }
});

const cameraMP = new Camera(videoElement, {
    onFrame: async () => {
        await hands.send({ image: videoElement });
    },
    width: 640,
    height: 480,
});

cameraMP.start();

// ===============================
// PARTICLE TEMPLATES
// ===============================
const templates = [
    ["Sphere", generateSphere],
    ["Heart", generateHeart],
    ["Fireworks", generateFireworks],
];

function generateSphere(arr, count, radius = 2) {
    for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const r = radius * Math.cbrt(Math.random());
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);

        arr[i3] = r * Math.sin(phi) * Math.cos(theta);
        arr[i3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        arr[i3 + 2] = r * Math.cos(phi);
    }
}

function generateHeart(arr, count) {
    for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const t = Math.random() * Math.PI * 2;

        const x = 16 * Math.pow(Math.sin(t), 3);
        const y =
            13 * Math.cos(t) -
            5 * Math.cos(2 * t) -
            2 * Math.cos(3 * t) -
            Math.cos(4 * t);

        arr[i3] = x * 0.05;
        arr[i3 + 1] = y * 0.05;
        arr[i3 + 2] = (Math.random() - 0.5) * 0.3;
    }
}

function generateFireworks(arr, count) {
    for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = Math.random() * 3;

        arr[i3] = speed * Math.sin(phi) * Math.cos(theta);
        arr[i3 + 1] = speed * Math.sin(phi) * Math.sin(theta);
        arr[i3 + 2] = speed * Math.cos(phi);
    }
}

// ===============================
// GESTURE DETECTION
// ===============================
function detectGesture(lm) {
    if (!lm) return "None";

    const tips = [lm[8], lm[12], lm[16], lm[20]];
    const wrist = lm[0];

    const fist = tips.every((t) => t.y > lm[9].y);
    if (fist) return "Fist";

    const vSign =
        lm[8].y < lm[6].y &&
        lm[12].y < lm[10].y &&
        lm[16].y > lm[14].y &&
        lm[20].y > lm[18].y;
    if (vSign) return "V";

    const open = tips.every((t) => t.y < wrist.y);
    if (open) return "Open";

    return "None";
}

// ===============================
// ANIMATION LOOP
// ===============================
function animate() {
    requestAnimationFrame(animate);

    const gesture = detectGesture(handLandmarks);

    // Template switch
    if (gesture === "V" && lastGesture !== "V") {
        templateIndex = (templateIndex + 1) % templates.length;
        templates[templateIndex][1](positions, particleCount);
        particleSystem.geometry.attributes.position.needsUpdate = true;
    }

    // Color change
    if (gesture === "Fist" && lastGesture !== "Fist") {
        baseColor.setHSL(Math.random(), 1, 0.5);
        for (let i = 0; i < particleCount; i++) {
            colors[i * 3] = baseColor.r;
            colors[i * 3 + 1] = baseColor.g;
            colors[i * 3 + 2] = baseColor.b;
        }
        particleSystem.geometry.attributes.color.needsUpdate = true;
    }

    // Expansion
    if (gesture === "Open") {
        expansionFactor += 0.02;
        expansionFactor = Math.min(expansionFactor, 4);
    } else {
        expansionFactor -= 0.03;
        expansionFactor = Math.max(expansionFactor, 1);
    }

    particleSystem.scale.setScalar(expansionFactor);
    particleSystem.rotation.y += 0.002;

    lastGesture = gesture;
    renderer.render(scene, camera);
}

// ===============================
// START EVERYTHING
// ===============================
initThree();
templates[0][1](positions, particleCount);
animate();
