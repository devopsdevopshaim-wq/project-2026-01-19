"""Animates the photos of a Prime Clip kit with WanGP (Wan2GP), through its Python API.
Usage: python animate.py WAN2GP_FOLDER [--model MODEL_TYPE]
Finished clips go to clips/. A clip that exists is skipped, so delete one to make it again.
This program uses WanGP: https://github.com/deepbeepmeep/Wan2GP"""
import json, os, random, shutil, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
# Light image-to-video models, best choice first. The first one this WanGP version knows is used.
MODELS = ['minimax_h3_fl2va_pruned_pi_dwd_4step', 'minimax_h3_fl2va_pruned', 'ti2v_2_2_fastwan', 'ti2v_2_2']

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    root = Path(sys.argv[1]).resolve()
    if not (root / 'shared' / 'api.py').exists(): sys.exit('This Wan2GP version has no API (shared/api.py). Update Wan2GP and run again.')
    kit = json.loads((HERE / 'jobs.json').read_text(encoding='utf-8')); clips = HERE / 'clips'; clips.mkdir(exist_ok=True)
    todo = [j for j in kit['jobs'] if not (clips / (j['name'] + '.mp4')).exists()]
    if not todo: print('All clips are ready in', clips); return
    os.chdir(root); sys.path.insert(0, str(root))
    from shared.api import init
    s = init(root=root, output_dir=HERE / 'work', cli_args=['--attention', 'sdpa', '--profile', '4'])     # profile 4: lowest video memory
    known = {d.get('model_type') for d in s.list_model_defs()}
    want = [sys.argv[sys.argv.index('--model') + 1]] if '--model' in sys.argv else MODELS
    model = next((m for m in want if m in known or s.get_model_def(m)), None)
    if not model: sys.exit('None of these models is in this Wan2GP version: ' + ', '.join(want))
    print('Model:', model); bad = []
    for n, j in enumerate(todo, 1):
        print(f'\n=== {n}/{len(todo)}  {j["name"]}'); t = time.time(); c = s.get_default_settings(model)
        c.update(model_type=model, prompt=j['prompt'], image_start=str(HERE / 'photos' / (j['name'] + '.jpg')), image_prompt_type='S',
                 resolution=kit['size'], video_length=f'{kit["seconds"]}s', seed=random.randrange(1, 2 ** 31))
        r = s.submit_task(c).result(); files = [f for f in r.generated_files if str(f).lower().endswith('.mp4')]
        if r.success and files: shutil.copy(files[-1], clips / (j['name'] + '.mp4')); print(f'Ready after {(time.time() - t) / 60:.1f} minutes')
        else: bad.append(j['name']); print('FAILED:', '; '.join(map(str, r.errors)) or 'no video file')
    print('\nClips are in', clips)
    if bad: sys.exit('Not made: ' + ', '.join(bad))

if __name__ == '__main__': main()
