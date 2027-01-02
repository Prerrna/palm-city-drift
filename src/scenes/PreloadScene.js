export class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload() {
    const { width, height } = this.scale;

    this.add.text(width / 2, height / 2 - 42, 'NEON DRIFT: CIRCUIT', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#00f0ff',
      stroke: '#ff2ea6',
      strokeThickness: 2
    }).setOrigin(0.5);

    const barBg = this.add.graphics();
    barBg.fillStyle(0x16162e, 0.9);
    barBg.fillRoundedRect(width / 2 - 160, height / 2, 320, 14, 7);
    barBg.lineStyle(1.5, 0x00f0ff, 0.6);
    barBg.strokeRoundedRect(width / 2 - 160, height / 2, 320, 14, 7);

    const progressBar = this.add.graphics();
    this.load.on('progress', (value) => {
      progressBar.clear();
      progressBar.fillStyle(0x00f0ff, 1);
      progressBar.fillRoundedRect(width / 2 - 157, height / 2 + 3, 314 * value, 8, 4);
    });

    this.load.json('manifest', 'assets/data/manifest.json');
  }

  create() {
    this.scene.start('MainMenuScene');
  }
}
