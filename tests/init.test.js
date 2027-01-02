import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Project Scaffolding', () => {
  it('package.json exists and has correct dependencies', () => {
    const pkgPath = path.resolve(process.cwd(), 'package.json');
    expect(fs.existsSync(pkgPath)).toBe(true);
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    expect(pkg.name).toBe('neon-drift-circuit');
    expect(pkg.devDependencies.vite).toBeDefined();
    expect(pkg.devDependencies.vitest).toBeDefined();
  });

  it('vite.config.js exists', () => {
    const configPath = path.resolve(process.cwd(), 'vite.config.js');
    expect(fs.existsSync(configPath)).toBe(true);
  });

  it('index.html exists and contains Phaser CDN script and container', () => {
    const htmlPath = path.resolve(process.cwd(), 'index.html');
    expect(fs.existsSync(htmlPath)).toBe(true);
    const html = fs.readFileSync(htmlPath, 'utf8');
    expect(html).toContain('id="game-container"');
    expect(html).toContain('phaser');
  });

  it('.eslintrc.json exists', () => {
    const eslintPath = path.resolve(process.cwd(), '.eslintrc.json');
    expect(fs.existsSync(eslintPath)).toBe(true);
  });

  it('vitest.config.js exists', () => {
    const vitestPath = path.resolve(process.cwd(), 'vitest.config.js');
    expect(fs.existsSync(vitestPath)).toBe(true);
  });
});
