import { describe, it, expect } from 'vitest';
import { InputManager } from '../../src/managers/InputManager.js';

const createMockKeyboard = () => {
  const listeners = { keydown: [], keyup: [] };
  const keyboard = {
    on: (event, callback) => {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(callback);
    },
    off: (event, callback) => {
      if (!listeners[event]) return;
      listeners[event] = listeners[event].filter((cb) => cb !== callback);
    }
  };
  const triggerEvent = (key, type) => {
    const event = { key };
    (listeners[type] || []).forEach((cb) => cb(event));
  };
  return { keyboard, triggerEvent };
};

describe('InputManager', () => {
  it('should initialize with default state', () => {
    const inputManager = new InputManager();
    expect(inputManager.steer).toBe(0);
    expect(inputManager.throttle).toBe(0);
    expect(inputManager.handbrake).toBe(false);
    expect(inputManager.boost).toBe(false);
  });

  it('should update steer left on ArrowLeft keydown', () => {
    const inputManager = new InputManager();
    const { keyboard, triggerEvent } = createMockKeyboard();
    inputManager.registerKeyboardEvents(keyboard);
    triggerEvent('ArrowLeft', 'keydown');
    inputManager.update();
    expect(inputManager.getInputs().steer).toBe(-1);
  });

  it('should update steer right on ArrowRight keydown', () => {
    const inputManager = new InputManager();
    const { keyboard, triggerEvent } = createMockKeyboard();
    inputManager.registerKeyboardEvents(keyboard);
    triggerEvent('ArrowRight', 'keydown');
    inputManager.update();
    expect(inputManager.getInputs().steer).toBe(1);
  });

  it('should update steer with A and D keys', () => {
    const inputManager = new InputManager();
    const { keyboard, triggerEvent } = createMockKeyboard();
    inputManager.registerKeyboardEvents(keyboard);
    triggerEvent('a', 'keydown');
    inputManager.update();
    expect(inputManager.getInputs().steer).toBe(-1);
    triggerEvent('a', 'keyup');
    triggerEvent('d', 'keydown');
    inputManager.update();
    expect(inputManager.getInputs().steer).toBe(1);
  });

  it('should update throttle and brake on W/S and Up/Down', () => {
    const inputManager = new InputManager();
    const { keyboard, triggerEvent } = createMockKeyboard();
    inputManager.registerKeyboardEvents(keyboard);
    triggerEvent('w', 'keydown');
    inputManager.update();
    expect(inputManager.getInputs().throttle).toBe(1);
    triggerEvent('w', 'keyup');
    triggerEvent('ArrowDown', 'keydown');
    inputManager.update();
    expect(inputManager.getInputs().throttle).toBe(-1);
    expect(inputManager.getInputs().brake).toBe(true);
  });

  it('should update handbrake on Space and boost on Shift', () => {
    const inputManager = new InputManager();
    const { keyboard, triggerEvent } = createMockKeyboard();
    inputManager.registerKeyboardEvents(keyboard);
    triggerEvent(' ', 'keydown');
    triggerEvent('Shift', 'keydown');
    inputManager.update();
    expect(inputManager.getInputs().handbrake).toBe(true);
    expect(inputManager.getInputs().boost).toBe(true);
    triggerEvent(' ', 'keyup');
    triggerEvent('Shift', 'keyup');
    inputManager.update();
    expect(inputManager.getInputs().handbrake).toBe(false);
    expect(inputManager.getInputs().boost).toBe(false);
  });

  it('should reset steer when key is released', () => {
    const inputManager = new InputManager();
    const { keyboard, triggerEvent } = createMockKeyboard();
    inputManager.registerKeyboardEvents(keyboard);
    triggerEvent('ArrowLeft', 'keydown');
    inputManager.update();
    expect(inputManager.getInputs().steer).toBe(-1);
    triggerEvent('ArrowLeft', 'keyup');
    inputManager.update();
    expect(inputManager.getInputs().steer).toBe(0);
  });
});
