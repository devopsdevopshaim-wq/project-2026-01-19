// Prompt engine: Hebrew UI options -> professional English prompts for
// image models (Gemini / Midjourney / Flux / GPT Image) and video models
// (Veo / Kling / Seedance / Runway / Sora).

export const OPTS = {
  space: [
    ['living', 'סלון', 'living room'], ['living_dining', 'סלון + פינת אוכל', 'open-plan living and dining room'], ['kitchen', 'מטבח', 'kitchen'],
    ['bedroom', 'חדר שינה', 'master bedroom'], ['bathroom', 'חדר רחצה', 'luxury bathroom'], ['dining', 'פינת אוכל', 'dining room'],
    ['office', 'חדר עבודה', 'home office'], ['kids', 'חדר ילדים', "children's bedroom"], ['lobby', 'לובי', 'residential lobby'],
    ['restaurant', 'מסעדה', 'restaurant interior'], ['cafe', 'בית קפה', 'specialty coffee shop'], ['retail', 'חנות', 'boutique retail store'],
    ['villa_ext', 'חזית וילה', 'modern villa exterior'], ['terrace', 'מרפסת / פטיו', 'outdoor terrace'], ['pool', 'בריכה', 'infinity pool area'],
  ],
  style: [
    ['modern_lux', 'מודרני יוקרתי', 'modern luxury'], ['minimal', 'מינימליסטי', 'warm minimalist'], ['japandi', "ג'פנדי", 'Japandi'],
    ['scandi', 'סקנדינבי', 'Scandinavian'], ['parisian', 'פריזאי (הוסמן)', 'Parisian Haussmann'], ['midcentury', 'מיד־סנצ׳ורי', 'mid-century modern'],
    ['industrial', 'תעשייתי', 'industrial loft'], ['wabi', 'וואבי־סאבי', 'wabi-sabi'], ['mediterranean', 'ים תיכוני', 'Mediterranean'],
    ['classic', 'קלאסי מודרני', 'contemporary classic'], ['artdeco', 'ארט דקו', 'Art Deco'], ['boho', 'בוהו', 'bohemian'], ['brutalist', 'ברוטליסטי', 'soft brutalist'],
  ],
  palette: [
    ['warm_neutral', 'ניטרלי חם', 'warm neutral palette of cream, sand and greige'], ['earthy', 'אדמה', 'earthy palette of terracotta, rust and olive'],
    ['mono', 'מונוכרום', 'monochrome palette of black, white and grey'], ['dark_moody', 'כהה ודרמטי', 'dark moody palette of charcoal, walnut and brass'],
    ['autumn', 'סתווי', 'cozy autumnal palette of cognac, amber and cream'], ['coastal', 'חופי', 'coastal palette of white, sand and soft blue'],
    ['green', 'ירוק טבעי', 'botanical palette of sage, olive and natural wood'], ['pastel', 'פסטל', 'soft pastel palette'],
  ],
  materials: [
    ['herringbone', 'פרקט אדרה', 'herringbone wood parquet'], ['walnut', 'עץ אגוז', 'walnut wood'], ['oak', 'עץ אלון', 'light oak'],
    ['marble_white', 'שיש לבן', 'white marble'], ['marble_black', 'שיש שחור', 'black marble'], ['travertine', 'טרוורטין', 'travertine'],
    ['microcement', 'מיקרוטופינג', 'microcement'], ['terrazzo', 'טרצו', 'terrazzo'], ['boucle', 'בוקלה', 'boucle upholstery'],
    ['velvet', 'קטיפה', 'velvet upholstery'], ['leather', 'עור', 'leather'], ['linen', 'פשתן', 'linen'],
    ['brass', 'פליז', 'brushed brass accents'], ['black_metal', 'מתכת שחורה', 'matte black metal'], ['rattan', 'ראטן', 'rattan'], ['limewash', 'סיד', 'limewash walls'],
  ],
  lighting: [
    ['morning', 'בוקר רך', 'soft morning daylight streaming through the windows'], ['noon', 'יום בהיר', 'bright natural daylight'],
    ['golden', 'שעת זהב', 'warm golden hour sunlight with long soft shadows'], ['overcast', 'מעונן', 'soft diffused overcast light'],
    ['blue_hour', 'שעה כחולה', 'blue hour dusk outside with warm interior lights glowing'], ['night', 'לילה חמים', 'night, warm 2700K interior lighting, cozy pools of light'],
    ['cinematic', 'קולנועי', 'cinematic chiaroscuro lighting with dramatic contrast'],
  ],
  camera: [
    ['wide', 'רחב בגובה העיניים', 'eye-level wide-angle shot, 24mm lens, vertical lines corrected'], ['corner', 'פינה (שתי נקודות מגוז)', 'two-point perspective from the corner of the room, 20mm lens'],
    ['frontal', 'חזיתי סימטרי', 'perfectly symmetrical frontal composition, 35mm lens'], ['high', 'זווית גבוהה', 'high-angle shot looking down into the room'],
    ['detail', 'קלוז־אפ פרטים', 'close-up detail shot, 85mm lens, shallow depth of field'], ['aerial', 'מבט על', 'top-down aerial view'],
  ],
  people: [
    ['none', 'בלי אנשים', ''], ['woman_dress', 'אישה בשמלה שחורה הולכת', 'an elegant woman in a flowing black evening dress walking gracefully through the space'],
    ['reading', 'אישה קוראת עם כלב', 'a woman in a chunky knit sweater reading on the sofa beside a sleeping golden retriever puppy'],
    ['couple_cooking', 'זוג מבשל', 'a couple cooking together and laughing'], ['family', 'משפחה', 'a family relaxing together'],
    ['architect', 'אדריכל מציג', 'an architect presenting the space to clients'],
  ],
  extras: [
    ['plants', 'צמחים', 'lush indoor plants'], ['fireplace', 'אח דולקת', 'a glowing fireplace'], ['garden_view', 'נוף לגינה', 'floor-to-ceiling windows overlooking a lush garden'],
    ['city_view', 'נוף עירוני', 'panoramic city skyline view'], ['sea_view', 'נוף לים', 'panoramic sea view'], ['art', 'אמנות', 'large abstract art on the walls'],
    ['books', 'ספרים ועיצוב', 'curated books and decor objects'], ['flowers', 'פרחים', 'fresh flowers in a vase'], ['cove', 'תאורת גומחה', 'recessed cove lighting in the ceiling'],
    ['double_height', 'חלל כפול', 'double-height ceiling'],
  ],
  motion: [
    ['dolly_in', 'דולי פנימה איטי', 'slow, smooth dolly-in towards the center of the room'], ['orbit', 'סיבוב סביב', 'slow 90-degree orbit around the main furniture group'],
    ['pan', 'פאן רוחבי', 'slow lateral pan from left to right revealing the space'], ['crane', 'מנוף מטה מהנברשת', 'crane down from the chandelier to eye level'],
    ['walkthrough', 'סיור מגוף ראשון', 'steady gimbal walkthrough entering from the doorway'], ['detail_reveal', 'פרט → חלל', 'start on a close-up material detail, then pull back to reveal the whole room'],
    ['timelapse', 'טיים־לאפס אור', 'static camera, time-lapse of sunlight moving across the floor from day to night'], ['static', 'מצלמה סטטית', 'locked-off static camera with subtle natural motion in the scene'],
  ],
  ratio: [['16:9', '16:9 (מסך רחב)'], ['9:16', '9:16 (רילס / טיקטוק)'], ['4:5', '4:5 (אינסטגרם)'], ['1:1', '1:1 (ריבוע)'], ['3:2', '3:2 (צילום)'], ['21:9', '21:9 (קולנועי)']],
};

export const find = (list, id) => (OPTS[list].find((o) => o[0] === id) || [])[2] || '';

const QUALITY = 'Editorial architectural interior photograph for Architectural Digest, full-frame camera with a 35mm lens at eye level, natural depth of field, straight verticals, warm balanced true-to-life color, soft daylight with gradual natural falloff into the corners, warm glow from the room\'s lamps, a lived-in home with casually creased cushions, a draped knit throw, books and a ceramic cup, real fabric weave and wood grain, subtle film grain';
const NEGATIVE = 'video game look, CGI, raw 3D render, plastic or overly glossy surfaces, flat uniform lighting, sterile empty showroom, perfectly smooth untouched cushions, blown-out windows, HDR halos, oversaturated colors, cartoon, warped or bent lines, distorted wide-angle perspective, extra furniture legs, floating objects, duplicate objects, blurry, low resolution, watermark, text, logo';

export function buildPrompts(s) {
  const space = find('space', s.space) || 'living room';
  const style = find('style', s.style);
  const palette = find('palette', s.palette);
  const mats = (s.materials || []).map((m) => find('materials', m)).filter(Boolean);
  const light = find('lighting', s.lighting);
  const cam = find('camera', s.camera);
  const people = find('people', s.people);
  const extras = (s.extras || []).map((e) => find('extras', e)).filter(Boolean);
  const notes = (s.notes || '').trim();

  const subject = `A ${style ? style + ' ' : ''}${space}`;
  const featuring = [...mats.length ? [`featuring ${listJoin(mats)}`] : [], ...extras];
  let image = `${subject}${featuring.length ? ', ' + featuring.join(', ') : ''}.`;
  if (palette) image += ` ${cap(palette)}.`;
  if (people) image += ` ${cap(people)}.`;
  if (notes) image += ` ${notes.replace(/\.?$/, '.')}`;
  image += ` ${cap(light || 'natural daylight')}. ${cap(cam || 'eye-level wide-angle shot')}. ${QUALITY}.`;

  const motion = find('motion', s.motion) || 'slow, smooth dolly-in';
  const dur = s.duration || 8;
  let video = `${dur === 8 || dur === 11 || dur === 18 ? 'An' : 'A'} ${dur}-second cinematic interior showcase video of a ${style ? style + ' ' : ''}${space}`;
  if (palette) video += ` in a ${palette.replace(/ palette.*$/, '')} palette`;
  video += `. Camera: ${motion}, stabilized, constant speed, no cuts.`;
  if (mats.length) video += ` The camera reveals ${listJoin(mats)}.`;
  if (people) video += ` ${cap(people)}, natural realistic movement.`;
  if (extras.length) video += ` ${cap(listJoin(extras))}.`;
  video += ` Lighting: ${light || 'natural daylight'}. Subtle ambient life: sheer curtains moving gently in the breeze, soft light shifting on surfaces, dust motes in sunbeams. Photorealistic, shot on ARRI Alexa, 24fps, shallow depth of field, ${s.ratio || '16:9'}.`;
  if (notes) video += ` ${notes.replace(/\.?$/, '.')}`;

  const ar = (s.ratio || '16:9').replace(':', ':');
  const mj = `${image.replace(/\.$/, '')} --ar ${ar} --style raw --v 7 --q 2 --no ${NEGATIVE.split(', ').slice(0, 6).join(', ')}`;
  return { image, negative: NEGATIVE, video, midjourney: mj };
}

// Instruction prompts for image-to-image work with Gemini / GPT Image.
export const RENDER_MODES = {
  render: { he: 'הדמיה → פוטוריאליסטי', desc: 'הופך צילום מסך מהסטודיו, סקיצה או מודל גולמי לרינדור מציאותי' },
  staging: { he: 'ריהוט חדר ריק', desc: 'מעלים צילום של חדר ריק ומקבלים אותו מרוהט ומעוצב' },
  restyle: { he: 'החלפת סגנון', desc: 'אותו חדר, אותה גאומטריה – סגנון וחומרים חדשים' },
  edit: { he: 'עריכה חופשית', desc: 'החלפת רצפה, הוספת צמחים, שינוי תאורה – מה שכותבים' },
  text: { he: 'טקסט → תמונה', desc: 'יוצרים הדמיה מאפס לפי תיאור (בלי תמונה)' },
};

// ---- AI render prompt: editorial photography of a real, lived-in home
const PHOTO = 'Photograph it like an editorial interior feature in Architectural Digest: a full-frame camera with a 35mm lens, f/5.6 for natural depth of field (only the far background softens slightly), perfectly straight verticals, warm and balanced true-to-life color with clean neutral whites, gentle natural contrast that keeps detail in the shadows and in the windows, and a very fine film grain. No HDR look and no artificial sharpening.';
const LIGHT_BEHAVIOR = 'Soft daylight enters through the windows and wraps gently across the floor and furniture, falling off gradually toward the back of the room; corners, the undersides of furniture and the gaps between cushions sit in deeper, soft natural shadow; every object has a soft contact shadow where it touches the floor; the lamps, pendants and cove lights in the room glow a warm 2700K and cast soft pools of light on nearby surfaces; the window glass shows faint, soft reflections of the room.';
const LIVED = {
  lived: 'Make it feel like a real home that people live in, photographed on a quiet afternoon – not a showroom: sofa cushions and throw pillows with natural creases and soft dents as if someone just got up, a chunky knit throw blanket casually draped over the sofa arm with real folds, an open book resting face-down and a small stack of books, a stoneware cup of coffee or a ceramic tray on the coffee table, a few personal objects placed naturally. Show the real weave of linen, wool and bouclé, gentle wrinkles in upholstery and curtains, real wood grain with subtle wear, and the tiny irregularities of plaster and natural stone. Keep it tidy and editorial: lived-in, never messy.',
  subtle: 'Make it feel like a real home rather than a showroom: natural creases and soft dents in cushions and upholstery, gentle wrinkles in linen and curtains, the real weave of fabrics, real wood grain with subtle wear and the tiny irregularities of plaster and stone. Do not add new objects.',
  none: '',
};
const AVOID = 'Avoid: video-game or CGI look, raw 3D-render appearance, plastic or overly glossy surfaces, flat uniform lighting, a sterile empty showroom, perfectly smooth untouched cushions, blown-out white windows, HDR halos, oversaturated colors, distorted wide-angle perspective, floating objects, duplicated or warped furniture, text, watermark or logos.';

export function renderInstruction({ mode, scene, style, light, people, strict, notes, life = 'lived' }) {
  const peopleTxt = people ? ` Add ${people}, naturally posed, realistically lit and in correct scale.` : '';
  const styleTxt = style ? ` Style: ${style}.` : '';
  const notesTxt = notes ? `\nAdditional requirements: ${notes}` : '';
  const lightPreset = light || scene?.lighting || '';
  const lightTxt = `LIGHT: ${lightPreset ? cap(lightPreset) + '. ' : ''}${LIGHT_BEHAVIOR}`;
  const lived = LIVED[life] ?? LIVED.lived;
  const sceneTxt = scene ? `The room is ${scene.size}, with ${scene.floor} floor, ${scene.walls}, ${scene.windows} and a ${scene.ceiling}.` : '';
  const objects = scene?.items?.length ? scene.items.join('; ') : '';
  const block = (...parts) => parts.filter(Boolean).join('\n');

  if (mode === 'render' && strict === 'strict') {
    // geometry lock: re-surface and re-light the given picture; only small soft props may be added
    return block(
      'TASK: Turn the attached 3D viewport image into a real photograph of the same room. The image shows the exact layout with placeholder CG materials; this is a materials, lighting and styling pass only.',
      'HARD CONSTRAINTS – the result must overlay the input in composition:',
      '1. Same camera: identical viewpoint, height, field of view, perspective and framing. Do not zoom, crop, rotate or re-frame.',
      '2. Same architecture: every wall, window, mullion, opening, floor edge and ceiling line stays exactly where it is.',
      `3. Same furniture: every piece keeps its position, scale, proportions, silhouette and orientation.${objects ? ' The pieces are: ' + objects + '.' : ''} Do not add, remove, move, resize or redesign any furniture, lighting fixture or architectural element.`,
      '4. Keep each object\'s color and material identity (oak stays oak, marble stays marble, bouclé stays bouclé) – only make it look real.',
      life === 'lived' ? 'The only additions allowed are small soft styling props resting on existing surfaces (cushion creases, a throw, books, a cup, a tray); they must not hide or change any furniture or architecture.' : '',
      `MATERIALS: replace flat CG shading with physically accurate materials – real wood grain, stone veining, fabric weave, brushed and polished metal, glass with reflections.${peopleTxt}`,
      lightTxt,
      lived,
      PHOTO,
      sceneTxt,
      AVOID + notesTxt,
    );
  }
  const keep = strict === 'balanced'
    ? 'Keep the camera angle, room layout and the placement and proportions of the main furniture. You may refine details and add decor.'
    : strict === 'creative' ? 'Use the image as a loose reference for layout and mood; you may reinterpret furniture designs and add decor.'
      : 'Keep the exact camera angle, room geometry, wall and window positions, and the position, size and shape of every piece of furniture.';
  const furnTxt = objects ? ` Furniture: ${objects}.` : '';
  switch (mode) {
    case 'render':
      return block(`TASK: Turn this 3D model screenshot or sketch into a real photograph of the room. ${keep}${furnTxt}${styleTxt}`,
        `MATERIALS: physically accurate materials – visible wood grain, natural stone veining, soft fabric weave, realistic metal and glass reflections.${peopleTxt}`,
        lightTxt, lived, PHOTO, sceneTxt, AVOID + notesTxt);
    case 'staging':
      return block(`TASK: Virtually stage this empty room. Keep the architecture exactly as is (walls, windows, doors, floor, ceiling, camera angle, framing). Furnish and decorate it as a fully designed home${style ? ' in ' + style + ' style' : ''}, with furniture at realistic scale resting on the floor with correct contact shadows, plus a rug, lighting fixtures, large plants in clay pots, art and accessories.${peopleTxt}`,
        lightTxt, lived, PHOTO, AVOID + notesTxt);
    case 'restyle':
      return block(`TASK: Redesign this interior while keeping the same camera angle, framing and architecture (walls, windows, ceiling height, room shape).${styleTxt} Replace furniture, materials, colors and decor to fully match the new style, coherent and high-end.${peopleTxt}`,
        lightTxt, lived, PHOTO, AVOID + notesTxt);
    case 'edit':
      return block(`TASK: Edit this image: ${notes || 'make it look like a real photograph'}. Change only what is requested and keep everything else identical (camera, framing, geometry, light direction, other objects).${peopleTxt}`,
        light ? `LIGHT: ${cap(light)}.` : '', PHOTO, AVOID);
    default:
      return block(`${notes || 'A warm, lived-in luxury living room'}.${styleTxt}${peopleTxt}`, lightTxt, lived, PHOTO, AVOID);
  }
}

function listJoin(a) { return a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1); }
function cap(t) { return t ? t[0].toUpperCase() + t.slice(1) : t; }
