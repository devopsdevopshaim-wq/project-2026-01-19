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

const QUALITY = 'Photorealistic architectural interior photography, shot on a full-frame camera, natural global illumination, physically accurate reflections and soft shadows, realistic material textures, high dynamic range, ultra-detailed, 8K, magazine quality (Architectural Digest)';
const NEGATIVE = 'cartoon, CGI look, 3D render look, plastic textures, warped or bent lines, distorted perspective, extra furniture legs, floating objects, duplicate objects, blurry, low resolution, oversaturated, watermark, text, logo';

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

export function renderInstruction({ mode, scene, style, light, people, strict, notes }) {
  const lightTxt = light ? ` Lighting: ${light}.` : '';
  const peopleTxt = people ? ` Add ${people}, realistically lit and in correct scale.` : '';
  const styleTxt = style ? ` Style: ${style}.` : '';
  const notesTxt = notes ? ` Additional requirements: ${notes}` : '';
  const sceneTxt = scene ? ` The scene is a ${scene.size} room with ${scene.floor} floor, ${scene.walls}, ${scene.windows}, ${scene.ceiling}.` : '';
  const objects = scene?.items?.length ? scene.items.join('; ') : '';
  if (mode === 'render' && strict === 'strict') {
    // geometry lock: the model may only re-surface and re-light the given picture
    return [
      'TASK: Photorealistic re-render of the attached 3D viewport image. This is a materials-and-lighting pass ONLY, like a final render of the same 3D file.',
      'HARD CONSTRAINTS – the output must overlay the input pixel-for-pixel in composition:',
      '1. Identical camera: same viewpoint, height, focal length, field of view, perspective and framing. Do not zoom, crop, rotate, re-frame or straighten.',
      '2. Identical geometry: every wall, window, mullion, opening, floor edge and ceiling line stays exactly where it is.',
      `3. Identical objects: keep every object at the same position, scale, proportions, silhouette and orientation.${objects ? ' The objects are: ' + objects + '.' : ''} Do NOT add, remove, move, resize, duplicate or redesign anything – no extra furniture, plants, decor, art, lamps or people${people ? ' (except the people requested below)' : ''}.`,
      '4. Keep each object\'s color and material identity (oak stays oak, marble stays marble, bouclé stays bouclé) – only make it look real.',
      'ALLOWED CHANGES: replace flat CG shading with physically accurate materials (real wood grain, stone veining, fabric weave, brushed and polished metal, glass reflections), realistic global illumination, soft contact shadows and ambient occlusion, natural light falloff, subtle imperfections, and a photographed view through the windows.' + lightTxt + peopleTxt,
      sceneTxt.trim(),
      `OUTPUT: a high-end architectural interior photograph of exactly this scene, magazine quality, natural color, no CGI look, no text or watermark.${notesTxt}`,
    ].filter(Boolean).join('\n');
  }
  const keep = strict === 'balanced'
    ? 'Keep the camera angle, room layout and the placement and proportions of the main furniture. You may add small realistic decor details.'
    : strict === 'creative' ? 'Use the image as a loose reference for layout and mood; you may reinterpret furniture designs and add decor.'
      : 'Keep the exact camera angle, room geometry, wall and window positions, and the position, size and shape of every piece of furniture. Do not add or remove objects.';
  const furnTxt = objects ? ` Furniture: ${objects}.` : '';
  switch (mode) {
    case 'render':
      return `Transform this 3D model screenshot / sketch into a photorealistic architectural interior photograph. ${keep}${sceneTxt}${furnTxt}${styleTxt} Replace the flat CG materials with real, physically accurate materials: visible wood grain, natural stone veining, soft fabric texture, realistic metal reflections, glass with reflections. Add natural global illumination, soft contact shadows, ambient occlusion and realistic light falloff.${lightTxt}${peopleTxt} The view outside the windows should look like a real photographed landscape. Result: a high-end interior design photograph, 35mm, crisp, magazine quality, no CGI look.${notesTxt}`;
    case 'staging':
      return `Virtually stage this empty room. Keep the room architecture exactly as is (walls, windows, doors, floor, ceiling, camera angle, framing). Furnish and decorate it as a fully designed space${style ? ' in ' + style + ' style' : ''}, with furniture at realistic scale placed on the floor with correct contact shadows, plus rug, lighting fixtures, plants, art and accessories.${lightTxt}${peopleTxt} Photorealistic real-estate interior photography.${notesTxt}`;
    case 'restyle':
      return `Redesign this interior while keeping the same camera angle, framing and the same architecture (walls, windows, ceiling height, room shape).${styleTxt} Replace furniture, materials, colors and decor to fully match the new style, coherent and high-end.${lightTxt}${peopleTxt} Photorealistic interior design photography.${notesTxt}`;
    case 'edit':
      return `Edit this image: ${notes || 'improve realism'}. Change only what is requested and keep everything else identical (camera, framing, geometry, lighting direction, other objects). Photorealistic result.${lightTxt}${peopleTxt}`;
    default:
      return `${notes || 'A photorealistic luxury interior'}${styleTxt}${lightTxt}${peopleTxt} Photorealistic architectural interior photography, natural global illumination, realistic materials, magazine quality.`;
  }
}

function listJoin(a) { return a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1); }
function cap(t) { return t ? t[0].toUpperCase() + t.slice(1) : t; }
