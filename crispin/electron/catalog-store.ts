// Loads the bundled catalog (read-only inside the installed app) and merges the
// user's own programs, which are kept in <userData>/custom-programs.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Catalog, CustomProgramInput, Program } from '../src/shared/types';

const WINGET_ID = /^[A-Za-z0-9][A-Za-z0-9+_-]*(\.[A-Za-z0-9+_-]+)+$/;

export class CatalogStore {
  constructor(private bundledPath: string, private customPath: string) {}

  private readCustom(): Program[] {
    if (!existsSync(this.customPath)) return [];
    try {
      const data = JSON.parse(readFileSync(this.customPath, 'utf8'));
      return Array.isArray(data.programs) ? data.programs : [];
    } catch {
      return [];
    }
  }

  private writeCustom(programs: Program[]) {
    mkdirSync(dirname(this.customPath), { recursive: true });
    writeFileSync(this.customPath, JSON.stringify({ schemaVersion: 1, programs }, null, 2));
  }

  load(): Catalog {
    const catalog: Catalog = JSON.parse(readFileSync(this.bundledPath, 'utf8'));
    const custom = this.readCustom();
    if (custom.length) {
      catalog.sections = [...catalog.sections, { id: 'custom', label: { en: 'Added by me', he: 'הוספתי בעצמי' } }];
      catalog.programs = [...catalog.programs, ...custom];
    }
    return catalog;
  }

  add(input: CustomProgramInput): Program {
    const program = toProgram(input);
    const all = this.readCustom();
    if (all.some((p) => p.id === program.id) || this.load().programs.some((p) => p.id === program.id)) {
      throw new Error(`A program with the id ${program.id} already exists`);
    }
    this.writeCustom([...all, program]);
    return program;
  }

  remove(id: string) {
    this.writeCustom(this.readCustom().filter((p) => p.id !== id));
  }
}

export function toProgram(input: CustomProgramInput): Program {
  const name = input.name?.trim();
  if (!name) throw new Error('Name is required');
  const reason = (input.reason || '').trim();
  const base = {
    name,
    section: 'custom' as const,
    category: input.category || 'utilities',
    recommended: false,
    reason: { he: reason, en: reason },
    homepage: input.homepage?.trim() || null,
  };
  if (input.kind === 'winget') {
    const id = input.wingetId?.trim() || '';
    if (!WINGET_ID.test(id)) throw new Error('A winget id looks like Publisher.Package');
    return {
      ...base,
      id,
      install: { method: 'winget', wingetId: id, fallback: base.homepage ? { type: 'manual', url: base.homepage } : undefined },
      detect: { wingetId: id },
    };
  }
  const url = checkUrl(input.url);
  const slug = `custom.${name.toLowerCase().replace(/[^a-z0-9א-ת]+/g, '-').replace(/^-|-$/g, '') || Date.now()}`;
  if (input.kind === 'web') {
    return { ...base, id: slug, install: { method: 'web-shortcut', url }, detect: { shortcut: slug } };
  }
  const isMsi = /\.msi(\?|$)/i.test(url);
  return {
    ...base,
    id: slug,
    install: { method: 'winget', wingetId: '', fallback: { type: isMsi ? 'msiexec' : 'exe', url, args: input.args?.trim() || (isMsi ? '/qn /norestart' : '/S') } },
    detect: { registryName: name },
  };
}

function checkUrl(raw?: string): string {
  let u: URL;
  try {
    u = new URL((raw || '').trim());
  } catch {
    throw new Error('A valid URL is required');
  }
  if (u.protocol !== 'https:') throw new Error('Only https:// addresses are allowed');
  return u.toString();
}

export const customPathFor = (userData: string) => join(userData, 'custom-programs.json');
