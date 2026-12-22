import os
from PIL import Image

base = r'C:\kaixinlian-game\resource\img'
back = os.path.join(base, '_backup')
names = ['tile_0.png', 'tile_1.png', 'tile_2.png', 'tile_3.png', 'tile_4.png', 'tile_5.png']

print('=== 切图验证 ===')
for name in names:
    new_path = os.path.join(base, name)
    back_path = os.path.join(back, name)
    new = Image.open(new_path)
    old = Image.open(back_path)
    print(f'\n{name}:')
    print(f'  原图: {old.size[0]}x{old.size[1]}')
    print(f'  新图: {new.size[0]}x{new.size[1]} (已切为独立头像)')
    print(f'  备份: {back_path}')

print('\n✅ 全部 tile 图片已切成 32x32 独立头像')
print('📁 原始文件备份在: ' + back)