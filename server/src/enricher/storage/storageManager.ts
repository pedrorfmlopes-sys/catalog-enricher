import fs from 'node:fs';
import path from 'node:path';

export function makeExecutionDirs(storageRoot: string, manufacturerKey: string, execId: string) {
  const root = path.join(storageRoot, `manufacturer_${slug(manufacturerKey)}`, `execution_${execId}`);
  const dirs = {
    root,
    input: path.join(root, 'input'),
    output: path.join(root, 'output'),
    reports: path.join(root, 'reports'),
    items: path.join(root, 'items')
  };
  Object.values(dirs).forEach(d => fs.mkdirSync(d, { recursive: true }));
  return dirs;
}

export function makeItemDirs(itemsRoot: string, keyValue: string) {
  const safe = slug(keyValue);
  const root = path.join(itemsRoot, safe);
  const dirs = {
    root,
    images: path.join(root, 'images'),
    pdf: path.join(root, 'pdf'),
    cad: path.join(root, 'cad'),
    zips: path.join(root, 'zips'),
    other: path.join(root, 'other')
  };
  Object.values(dirs).forEach(d => fs.mkdirSync(d, { recursive: true }));
  return dirs;
}

export function slug(s: string): string {
  return String(s ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120) || 'item';
}
