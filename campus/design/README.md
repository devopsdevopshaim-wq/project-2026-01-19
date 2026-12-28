# תכנון מבנים

כל תיקייה היא מבנה אחד. `design.json` מתאר מגרש, קירות, פתחים, חדרים ורהיטים, והוא המקור לשרטוטים וגם לבית שעומד בשכונה.
התכנון נעשה עם הסקיל `architectural-concept-design` (רישיון MIT, github.com/Mhrnqaruni/ai-agent-skill-architectural-concept-design). תכנון רעיוני, לא לבנייה.

## איך מעדכנים את הווילה לדוגמה

מתוך `campus/`, אחרי שינוי ב־`design/villa/design.json` (או במנורות, `lamps.json`: מיקום בתוכנית, קומה, הספק):

    python ../.claude/skills/architectural-concept-design/scripts/concept.py build design/villa/design.json
    node scripts/villa-dump.cjs <תיקיית עבודה>        # הגאומטריה והחומרים מתוך הדגם של הסקיל
    python blender/villa_light.py <תיקיית עבודה>       # אור המנורות, נאפה ב־Blender (pip install bpy)
    node scripts/villa-pack.mjs <תיקיית עבודה>         # public/models/villa ו־src/village/showVilla.json

`design/villa/output/` לא נשמר בגיט. ל־`public/models/villa/` מועתקים ממנו `drawings.pdf` ושתי תמונות התוכנית.
