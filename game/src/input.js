// Keyboard, mouse and touch input, normalised into flight controls.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const pointer = { x: 640, y: 360, down: false, seen: false, type: "mouse" };
  let click = null;

  const GAME_KEYS = new Set([
    "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space",
    "KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight",
  ]);

  window.addEventListener("keydown", (event) => {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => keys.clear());

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener("pointermove", (event) => {
    const p = toCanvas(event);
    pointer.x = p.x; pointer.y = p.y;
    pointer.seen = true; pointer.type = event.pointerType;
  });
  canvas.addEventListener("pointerdown", (event) => {
    const p = toCanvas(event);
    pointer.x = p.x; pointer.y = p.y;
    pointer.down = true; pointer.seen = true; pointer.type = event.pointerType;
    click = { x: p.x, y: p.y };
    canvas.setPointerCapture?.(event.pointerId);
  });
  const release = () => { pointer.down = false; };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);

  return {
    pointer,
    down: (code) => keys.has(code),
    // One-shot key press, consumed by the caller.
    consume(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    consumeClick() {
      const c = click;
      click = null;
      return c;
    },
    clearTransient() {
      pressed.clear();
      click = null;
    },
    // -1..1 roll (left/right) and pitch (climb/descend) from keys, with
    // mouse steering blended in while the pointer is held down.
    axes() {
      let roll = 0;
      let pitch = 0;
      if (keys.has("ArrowLeft") || keys.has("KeyA")) roll -= 1;
      if (keys.has("ArrowRight") || keys.has("KeyD")) roll += 1;
      if (keys.has("ArrowUp")) pitch += 1;
      if (keys.has("ArrowDown")) pitch -= 1;
      if (pointer.down && pointer.seen) {
        const dx = (pointer.x - 640) / 340;
        const dy = (360 - pointer.y) / 260;
        if (Math.abs(dx) > 0.12) roll += Math.max(-1, Math.min(1, dx));
        if (Math.abs(dy) > 0.12) pitch += Math.max(-1, Math.min(1, dy));
      }
      return {
        roll: Math.max(-1, Math.min(1, roll)),
        pitch: Math.max(-1, Math.min(1, pitch)),
      };
    },
    throttleDelta() {
      let d = 0;
      if (keys.has("KeyW")) d += 1;
      if (keys.has("KeyS")) d -= 1;
      return d;
    },
    boosting: () => keys.has("ShiftLeft") || keys.has("ShiftRight"),
    firing: () => keys.has("Space"),
  };
}
