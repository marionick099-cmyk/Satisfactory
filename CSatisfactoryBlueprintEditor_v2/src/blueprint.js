async function saveBlueprint() {
    console.log("SAVE CLICKED");

    const res = await ipcRenderer.invoke("save-blueprint-sbp", {
        name: "test",
        objects
    });

    console.log("SAVE RESULT:", res);
}