/**
 * Unified keyboard and mouse input controller for Astraea Pinball.
 */
export function createInputController({
  tableCanvas,
  plungerElement,
  onLeftFlip,
  onRightFlip,
  onNudge,
  onToggleAudio,
  onStartIfOverlay,
  onUnlockAudio,
}) {
  const state = {
    leftPressed: false,
    rightPressed: false,
    plungerCharging: false,
    plungerReleasePending: false,
  };

  let dragStartY = null;
  const heldKeys = new Set();

  function setLeft(down) {
    if (state.leftPressed === down) return;
    state.leftPressed = down;
    onLeftFlip(down);
  }

  function setRight(down) {
    if (state.rightPressed === down) return;
    state.rightPressed = down;
    onRightFlip(down);
  }

  window.addEventListener('keydown', (e) => {
    onUnlockAudio();
    const code = e.code;

    if (code === 'Space' || code === 'ArrowLeft' || code === 'ArrowRight' || code === 'ArrowDown') {
      e.preventDefault();
    }

    if (heldKeys.has(code)) return;
    heldKeys.add(code);

    if (code === 'Enter') {
      onStartIfOverlay();
      return;
    }
    if (code === 'Space') {
      if (onStartIfOverlay()) return;
      state.plungerCharging = true;
      state.plungerReleasePending = false;
      return;
    }
    if (code === 'KeyZ' || code === 'ArrowLeft' || code === 'ShiftLeft') {
      setLeft(true);
      return;
    }
    if (code === 'KeyM' || code === 'Slash' || code === 'ArrowRight' || code === 'ShiftRight') {
      setRight(true);
      return;
    }
    if (code === 'KeyW' || code === 'ArrowUp') {
      onNudge(0);
      return;
    }
    if (code === 'KeyA') {
      onNudge(-1);
      return;
    }
    if (code === 'KeyD' || code === 'KeyX') {
      onNudge(1);
      return;
    }
    if (code === 'KeyS') {
      onToggleAudio();
    }
  });

  window.addEventListener('keyup', (e) => {
    const code = e.code;
    heldKeys.delete(code);

    if (code === 'Space') {
      if (state.plungerCharging) {
        state.plungerCharging = false;
        state.plungerReleasePending = true;
      }
      return;
    }
    if (code === 'KeyZ' || code === 'ArrowLeft' || code === 'ShiftLeft') {
      if (!heldKeys.has('KeyZ') && !heldKeys.has('ArrowLeft') && !heldKeys.has('ShiftLeft')) {
        setLeft(false);
      }
      return;
    }
    if (code === 'KeyM' || code === 'Slash' || code === 'ArrowRight' || code === 'ShiftRight') {
      if (!heldKeys.has('KeyM') && !heldKeys.has('Slash') && !heldKeys.has('ArrowRight') && !heldKeys.has('ShiftRight')) {
        setRight(false);
      }
    }
  });

  // Mouse click/hold on playfield canvas: left half controls left flipper, right half controls right flippers
  tableCanvas.addEventListener('pointerdown', (e) => {
    onUnlockAudio();
    if (onStartIfOverlay()) return;
    const rect = tableCanvas.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.5) {
      setLeft(true);
      tableCanvas.dataset.pointerSide = 'left';
    } else {
      setRight(true);
      tableCanvas.dataset.pointerSide = 'right';
    }
    tableCanvas.setPointerCapture?.(e.pointerId);
  });

  const releaseCanvasPointer = () => {
    if (tableCanvas.dataset.pointerSide === 'left') setLeft(false);
    if (tableCanvas.dataset.pointerSide === 'right') setRight(false);
    delete tableCanvas.dataset.pointerSide;
  };
  tableCanvas.addEventListener('pointerup', releaseCanvasPointer);
  tableCanvas.addEventListener('pointercancel', releaseCanvasPointer);

  // Mouse drag on Plunger Widget
  plungerElement.addEventListener('pointerdown', (e) => {
    onUnlockAudio();
    dragStartY = e.clientY;
    state.plungerCharging = true;
    state.plungerReleasePending = false;
    plungerElement.setPointerCapture?.(e.pointerId);
  });

  plungerElement.addEventListener('pointerup', () => {
    if (dragStartY !== null) {
      dragStartY = null;
      state.plungerCharging = false;
      state.plungerReleasePending = true;
    }
  });

  plungerElement.addEventListener('pointercancel', () => {
    dragStartY = null;
    state.plungerCharging = false;
  });

  return state;
}
