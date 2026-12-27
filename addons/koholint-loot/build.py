# Zips the pack into an .mcaddon: open it on a device with Minecraft and
# it is imported.
import os, zipfile

os.makedirs('dist', exist_ok=True)
out = 'dist/Koholint Loot.mcaddon'
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for pack in ('Koholint Loot BP',):
        for root, _, files in os.walk(pack):
            for f in sorted(files):
                path = os.path.join(root, f)
                z.write(path, path)
print('Wrote', out)
