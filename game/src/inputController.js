/**
 * Unified keyboard, mouse, and touch input controller for 3D Astraea Pinball.
 */
export function createInputController({
  stageElement,
  plungerElement,
  onLeftFlip,
  onRightFlip,
  onNudge,
  onToggleAudio,
  onCycleCamera,
  onStartIfOverlay,
  onUnlockAudio,
}) {
  const state = {
    leftPressed: false,
    rightPressed: false,
    plungerCharging: false,
    plungerReleasePending: false,
  };

  let dragActive = false;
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
      return;
    }
    if (code === 'KeyC') {
      onCycleCamera();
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
      if (!heldKeys.has('KeyZ') && !heldKeys.has('ArrowLeft') && !heldKeys.has('ShiftLeft')) setLeft(false);
      return;
    }
    if (code === 'KeyM' || code === 'Slash' || code === 'ArrowRight' || code === 'ShiftRight') {
      if (!heldKeys.has('KeyM') && !heldKeys.has('Slash') && !heldKeys.has('ArrowRight') && !heldKeys.has('ShiftRight')) {
        setRight(false);
      }
    }
  });

  stageElement.addEventListener('pointerdown', (e) => {
    onUnlockAudio();
    if (onStartIfOverlay()) return;
    const rect = stageElement.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.5) {
      setLeft(true);
      stageElement.dataset.pointerSide = 'left';
    } else {
      setRight(true);
      stageElement.dataset.pointerSide = 'right';
    }
    stageElement.setPointerCapture?.(e.pointerId);
  });

  const releasePointer = () => {
    if (stageElement.dataset.pointerSide === 'left') setLeft(false);
    if (stageElement.dataset.pointerSide === 'right') setRight(false);
    delete stageElement.dataset.pointerSide;
  };
  stageElement.addEventListener('pointerup', releasePointer);
  stageElement.addEventListener('pointercancel', releasePointer);

  if (plungerElement) {
    plungerElement.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      onUnlockAudio();
      if (onStartIfOverlay()) return;
      dragActive = true;
      state.plungerCharging = true;
      state.plungerReleasePending = false;
      plungerElement.setPointerCapture?.(e.pointerId);
    });

    plungerElement.addEventListener('pointerup', () => {
      if (dragActive) {
        dragActive = false;
        state.plungerCharging = false;
        state.plungerReleasePending = true;
      }
    });

    plungerElement.addEventListener('pointercancel', () => {
      dragActive = false;
      state.plungerCharging = false;
    });
  }

  return state;
}
