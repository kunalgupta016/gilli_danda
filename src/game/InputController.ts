/**
 * Unified Desktop (WASD + Mouse + Space/Click) and Mobile (Joystick + Swipe + Action Button)
 * input controller with zero React re-renders per frame.
 */
export class InputController {
  public moveX = 0; // -1..1 (right/left)
  public moveZ = 0; // -1..1 (forward/backward)
  public lookDeltaX = 0;
  public lookDeltaY = 0;
  public actionPressed = false;
  public actionHeld = false;
  public jumpPressed = false;

  private readonly keys = new Set<string>();
  private isMouseDragging = false;
  private dragDistance = 0;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private joystickX = 0;
  private joystickY = 0;
  private readonly element: HTMLElement;

  constructor(element: HTMLElement) {
    this.element = element;
    this.bindEvents();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keys.add(code);

    if (code === 'Space' || code === 'KeyE' || code === 'KeyF' || code === 'Enter') {
      if (code === 'Space') {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.actionPressed = true;
      }
      this.actionHeld = true;
      if (code === 'Space') {
        this.jumpPressed = true;
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keys.delete(code);
    if (code === 'Space' || code === 'KeyE' || code === 'KeyF' || code === 'Enter') {
      this.actionHeld = false;
    }
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button === 0 || e.button === 2) {
      this.isMouseDragging = true;
      this.dragDistance = 0;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.isMouseDragging) return;
    const dx = e.clientX - this.lastMouseX;
    const dy = e.clientY - this.lastMouseY;
    this.dragDistance += Math.hypot(dx, dy);
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
    this.lookDeltaX += dx * 0.0055;
    this.lookDeltaY += dy * 0.0045;
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0 && this.isMouseDragging && this.dragDistance < 6) {
      this.actionPressed = true;
    }
    this.isMouseDragging = false;
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.element.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
  }

  public setMobileJoystick(x: number, y: number): void {
    this.joystickX = x;
    this.joystickY = y;
  }

  public addMobileLookDelta(dx: number, dy: number): void {
    this.lookDeltaX += dx * 0.006;
    this.lookDeltaY += dy * 0.0045;
  }

  public triggerMobileAction(held: boolean): void {
    if (held) {
      this.actionPressed = true;
    }
    this.actionHeld = held;
  }

  public sampleMovement(): void {
    let kx = 0;
    let kz = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kz += 1;

    this.moveX = Math.max(-1, Math.min(1, kx + this.joystickX));
    this.moveZ = Math.max(-1, Math.min(1, kz + this.joystickY));
  }

  public consumeActionPressed(): boolean {
    const val = this.actionPressed;
    this.actionPressed = false;
    return val;
  }

  public consumeLookDelta(): { dx: number; dy: number } {
    const dx = this.lookDeltaX;
    const dy = this.lookDeltaY;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return { dx, dy };
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.element.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
  }
}
