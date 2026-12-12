// Registration entry point: mounts the /register/ page content.
export async function mountRegistration(mount) { const { mountHub } = await import("./register.js"); return mountHub(mount); }
