/* global jest */
const Phaser = {
  WEBGL: 'webgl',
  Arcade: 'arcade',
  Physics: {
    Arcade: 'arcade',
    Body: class Body {
      constructor() {}
    },
    setDrag: jest.fn(),
    setAngularVelocity: jest.fn(),
    setVelocity: jest.fn()
  }
};

export default Phaser;