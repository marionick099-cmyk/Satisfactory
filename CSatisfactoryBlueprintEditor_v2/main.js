const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const fs = require("fs");
const path = require("path");

// parser (dacă îl folosești)
const Satisfactory = require("@etothepii/satisfactory-file-parser");
const Parser = Satisfactory.Parser || Satisfactory.default || Satisfactory;

let mainWindow;

// --------------------
// CREATE WINDOW
// --------------------
function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1600,
        height: 900,
        webPreferences: {
            preload: path.join(__dirname, "preload.js"), // ✔ IMPORTANT
            contextIsolation: true,                      // ✔ IMPORTANT
            nodeIntegration: false                       // ✔ SAFE
        }
    });

    mainWindow.loadFile(path.join(__dirname, "renderer", "index.html"));

    mainWindow.webContents.openDevTools({ mode: "right" });
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
});

// --------------------
// HELPERS
// --------------------
function toArrayBuffer(buffer) {
    return buffer.buffer.slice(
        buffer.byteOffset,
        buffer.byteOffset + buffer.byteLength
    );
}

// --------------------
// OPEN BLUEPRINT
// --------------------
ipcMain.handle("open-blueprint", async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ["openFile"],
        filters: [{ name: "SBP", extensions: ["sbp"] }]
    });

    if (result.canceled || !result.filePaths.length) return null;

    const filePath = result.filePaths[0];
    const buffer = fs.readFileSync(filePath);

    let objects = [];

    try {
        const blueprint = Parser.ParseBlueprintFiles(
            path.basename(filePath),
            toArrayBuffer(buffer)
        );

        objects = (blueprint.objects || []).map(o => ({
            type: o.typePath ? o.typePath.split("/").pop() : "Unknown",
            x: o.transform?.translation?.x || 0,
            y: o.transform?.translation?.y || 0,
            z: o.transform?.translation?.z || 0,
            yaw: o.transform?.rotation?.yaw || 0,
            pitch: o.transform?.rotation?.pitch || 0,
            roll: o.transform?.rotation?.roll || 0
        }));
    } catch (e) {
        console.error("Parse error:", e);
    }

    return {
        filePath,
        objects
    };
});

// --------------------
// SAVE SBP
// --------------------
ipcMain.handle("save-blueprint-sbp", async (event, payload) => {
    const result = await dialog.showSaveDialog(mainWindow, {
        title: "Save Blueprint",
        defaultPath: "blueprint.sbp",
        filters: [{ name: "Satisfactory Blueprint", extensions: ["sbp"] }]
    });

    if (result.canceled || !result.filePath) return false;

    const objects = (payload.objects || []).map(o => ({
        typePath: o.type || "Unknown",
        transform: {
            translation: {
                x: o.x || 0,
                y: o.y || 0,
                z: o.z || 0
            },
            rotation: {
                yaw: o.yaw || 0,
                pitch: o.pitch || 0,
                roll: o.roll || 0
            }
        }
    }));

    const buffer = Parser.WriteBlueprintFiles(
        payload.name || "Blueprint",
        objects
    );

    fs.writeFileSync(result.filePath, Buffer.from(buffer));

    return true;
});