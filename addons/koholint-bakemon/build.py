# Zips both packs into one .mcaddon: open it on a device with Minecraft and
# both packs are imported at once.
import os, zipfile

os.makedirs('dist', exist_ok=True)
out = 'dist/Koholint Bakemon.mcaddon'
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for pack in ('Koholint Bakemon BP', 'Koholint Bakemon RP'):
        for root, _, files in os.walk(pack):
            for f in sorted(files):
                path = os.path.join(root, f)
                z.write(path, path)
print('Wrote', out)
