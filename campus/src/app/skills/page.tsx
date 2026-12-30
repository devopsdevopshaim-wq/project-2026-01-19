import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import SkillsCatalog, { type InstalledSkill } from '@/floors/SkillsCatalog';

export const metadata = { title: 'קטלוג סקילים · קמפוס דיגיטלי' };

/** Read at build time: the skills in the repository's .claude/skills and the plugins enabled in .claude/settings.json. */
function installed(): InstalledSkill[] {
  const root = resolve(process.cwd(), '..', '.claude');
  const out: InstalledSkill[] = [];
  const dir = join(root, 'skills');
  if (existsSync(dir))
    for (const name of readdirSync(dir).sort()) {
      const f = join(dir, name, 'SKILL.md');
      if (!existsSync(f)) continue;
      const head = readFileSync(f, 'utf8').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
      const field = (k: string) => {
        const line = head.match(new RegExp(`^${k}:[ \\t]*(.*)((?:\\n[ \\t]+.*)*)`, 'm'));
        if (!line) return '';
        // YAML block text ("description: >-") continues on the indented lines below the key
        const first = /^[>|][+-]?\d?$/.test(line[1].trim()) ? '' : line[1];
        return `${first} ${line[2]}`.replace(/\s+/g, ' ').trim().replace(/^(["'])([\s\S]*)\1$/, '$2');
      };
      out.push({ name: field('name') || name, description: field('description'), kind: 'skill', where: `.claude/skills/${name}/SKILL.md` });
    }
  try {
    const s = JSON.parse(readFileSync(join(root, 'settings.json'), 'utf8'));
    for (const [id, on] of Object.entries(s.enabledPlugins ?? {})) {
      if (!on) continue;
      const market = id.split('@')[1];
      const repo = s.extraKnownMarketplaces?.[market]?.source?.repo;
      out.push({ name: id.split('@')[0], description: '', kind: 'plugin', where: `.claude/settings.json → enabledPlugins${repo ? ` (מ־${repo})` : ''}` });
    }
    const hooks = JSON.stringify(s.hooks ?? {});
    if (hooks.includes('rtk hook')) out.push({ name: 'rtk', description: '', kind: 'tool', where: '.claude/settings.json → hooks (PreToolUse)' });
  } catch {}
  return out;
}

export default function Page() {
  return <SkillsCatalog installed={installed()} />;
}
