const THREE = require("three");
const { OrbitControls } = require("three/examples/js/controls/OrbitControls");

let scene, camera, renderer, controls;

let currentObjects = [];
let meshes = [];

let raycaster = new THREE.Raycaster();
let mouse = new THREE.Vector2();

let selectedMesh = null;
let isDragging = false;

let gizmo = null;
let dragPlane = new THREE.Plane();
let intersectPoint = new THREE.Vector3();

// --------------------
// INIT
// --------------------
window.addEventListener("DOMContentLoaded", () => {
    const loadBtn = document.getElementById("loadBlueprint");
    const saveBtn = document.getElementById("saveBlueprint");
    const list = document.getElementById("objectList");

    init3D();

    loadBtn.onclick = async () => {
        const result = await window.ipcRenderer.invoke("open-blueprint");
        if (!result) return;

        currentObjects = result.objects || [];

        render3D(currentObjects);
        renderList(list);
    };

    saveBtn.onclick = async () => {
        await window.ipcRenderer.invoke("save-blueprint-sbp", {
            name: "Blueprint",
            objects: currentObjects
        });
    };
});

// --------------------
// 3D INIT (PRO)
// --------------------
function init3D() {
    const container = document.getElementById("viewport");

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1e1e1e);

    camera = new THREE.PerspectiveCamera(
        70,
        container.clientWidth / container.clientHeight,
        0.1,
        20000
    );

    camera.position.set(200, 200, 200);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    scene.add(new THREE.AmbientLight(0xffffff, 1));

    // EVENTS
    renderer.domElement.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", () => (isDragging = false));

    animate();
}

// --------------------
// LOOP
// --------------------
function animate() {
    requestAnimationFrame(animate);

    controls.update();

    if (gizmo && selectedMesh) {
        gizmo.position.copy(selectedMesh.position);
    }

    renderer.render(scene, camera);
}

// --------------------
// RENDER 3D
// --------------------
function render3D(objects) {
    meshes.forEach(m => scene.remove(m));
    meshes = [];

    objects.forEach(obj => {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(10, 10, 10),
            new THREE.MeshStandardMaterial({ color: 0x00ffcc })
        );

        mesh.position.set(obj.x || 0, obj.z || 0, obj.y || 0);

        scene.add(mesh);
        meshes.push(mesh);
    });
}

// --------------------
// MOUSE PICK
// --------------------
function getMouse(event) {
    const rect = renderer.domElement.getBoundingClientRect();

    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

// --------------------
// SELECT
// --------------------
function onMouseDown(event) {
    getMouse(event);

    raycaster.setFromCamera(mouse, camera);

    const hits = raycaster.intersectObjects(meshes);

    if (hits.length > 0) {
        selectedMesh = hits[0].object;
        isDragging = true;

        // drag plane (horizontal)
        dragPlane.setFromNormalAndCoplanarPoint(
            new THREE.Vector3(0, 1, 0),
            selectedMesh.position
        );

        setSelected(selectedMesh);
    } else {
        setSelected(null);
    }
}

// --------------------
// DRAG (PRO MODE - PLANE BASED)
// --------------------
function onMouseMove(event) {
    if (!isDragging || !selectedMesh) return;

    getMouse(event);

    raycaster.setFromCamera(mouse, camera);

    if (raycaster.ray.intersectPlane(dragPlane, intersectPoint)) {
        selectedMesh.position.copy(intersectPoint);

        // GRID SNAP
        selectedMesh.position.x = Math.round(selectedMesh.position.x / 10) * 10;
        selectedMesh.position.z = Math.round(selectedMesh.position.z / 10) * 10;

        const index = meshes.indexOf(selectedMesh);

        if (index !== -1) {
            currentObjects[index].x = selectedMesh.position.x;
            currentObjects[index].y = selectedMesh.position.z;
        }
    }
}

// --------------------
// SELECT + HIGHLIGHT + GIZMO
// --------------------
function setSelected(mesh) {
    meshes.forEach(m => m.material.color.set(0x00ffcc));

    selectedMesh = mesh;

    if (mesh) {
        mesh.material.color.set(0xffcc00);

        if (gizmo) scene.remove(gizmo);

        gizmo = createGizmo();
        scene.add(gizmo);
    } else {
        if (gizmo) scene.remove(gizmo);
        gizmo = null;
    }
}

// --------------------
// GIZMO
// --------------------
function createGizmo() {
    const g = new THREE.Group();

    const x = new THREE.Mesh(
        new THREE.BoxGeometry(60, 2, 2),
        new THREE.MeshBasicMaterial({ color: 0xff0000 })
    );

    const y = new THREE.Mesh(
        new THREE.BoxGeometry(2, 60, 2),
        new THREE.MeshBasicMaterial({ color: 0x00ff00 })
    );

    const z = new THREE.Mesh(
        new THREE.BoxGeometry(2, 2, 60),
        new THREE.MeshBasicMaterial({ color: 0x0000ff })
    );

    g.add(x, y, z);

    return g;
}

// --------------------
// LIST UI
// --------------------
function renderList(listEl) {
    if (!listEl) return;

    listEl.innerHTML = "";

    currentObjects.forEach((obj, index) => {
        const div = document.createElement("div");

        div.style.padding = "6px";
        div.style.margin = "4px";
        div.style.cursor = "pointer";
        div.style.background = "#222";
        div.style.color = "white";

        div.innerText = `${obj.type || "Object"} (${index})`;

        listEl.appendChild(div);
    });
}