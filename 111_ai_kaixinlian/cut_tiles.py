import os
import shutil
from PIL import Image

base = r'C:\kaixinlian-game\resource\img'
names = ['tile_0.png', 'tile_1.png', 'tile_2.png', 'tile_3.png', 'tile_4.png', 'tile_5.png']

# 备份目录
backup_dir = os.path.join(base, '_backup')
os.makedirs(backup_dir, exist_ok=True)

for name in names:
    fpath = os.path.join(base, name)
    img = Image.open(fpath)
    w, h = img.size
    icon_size = h  # 方图，宽=高

    # 备份原图
    shutil.copy2(fpath, os.path.join(backup_dir, name))
    print(f'备份: {name} ({w}x{h})')

    # 切出第一个头像 (0, 0, icon_size, h)
    icon = img.crop((0, 0, icon_size, h))

    # 保存覆盖原图
    icon.save(fpath)
    print(f'切图: {name} -> {icon_size}x{h}')

print('\n全部完成！备份在: ' + backup_dir)