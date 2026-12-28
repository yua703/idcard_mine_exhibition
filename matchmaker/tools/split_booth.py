# 把手繪的媒婆圖拆成圖層：在 matchmaker 資料夾執行 python3 tools/split_booth.py
from PIL import Image
from collections import Counter
N=Image.open('art-source/2_媒婆/手繪_一般 booth_full.png').convert('RGBA')
G=Image.open('art-source/2_媒婆/手繪_發光 booth_glow.png').convert('RGBA')
W,H=N.size
n=N.load()
hx=lambda c:'#%02x%02x%02x'%c[:3]
HAND={'#e6c3b0','#b88f86','#f2d0c8','#edbdb2','#612154','#c34aaa','#9e2a2b','#fd7273','#9aa0ad','#8a2c7a',
      '#a8823a','#f9d084','#66532e','#5c4721','#3c291a','#482d1c','#121016','#642222','#2a1a1e'}
def region(x,y):
    if x<=47 and 37<=y<=72:
        if 28<=x<=33 and y<41: return None
        return 'L'
    if x>=46 and 66<=y<=90: return 'R'
    if 60<=x<=80 and 60<=y<=66: return 'R'
    if x>=88 and 62<=y<=90: return 'R'
    return None
mask={}
for y in range(H):
    for x in range(W):
        r=region(x,y)
        if r and hx(n[x,y]) in HAND:
            # 右手區的 #612154 只算在球上（指甲），桌巾不算
            mask[(x,y)]=r
def inpaint(img, holes):
    img=img.copy(); p=img.load(); holes=set(holes)
    while holes:
        done=[]
        for (x,y) in holes:
            nb=[p[x+dx,y+dy] for dx,dy in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1),(1,-1),(-1,1))
                if 0<=x+dx<W and 0<=y+dy<H and (x+dx,y+dy) not in holes]
            if len(nb)>=2: done.append(((x,y),Counter(nb).most_common(1)[0][0]))
        if not done:
            for h in list(holes):
                done.append((h,(18,12,16,255)))
        for h,c in done: p[h]=c; holes.discard(h)
    return img
def cut(img, which):
    out=Image.new('RGBA',(W,H),(0,0,0,0)); o=out.load(); s=img.load()
    for (x,y),r in mask.items():
        if r==which: o[x,y]=s[x,y]
    return out
out='images/booth/'
base=inpaint(N, mask.keys()); base.save(out+'base.png')
baseG=inpaint(G, mask.keys()); baseG.save(out+'base_glow.png')
for which,name in (('L','hand_l'),('R','hand_r')):
    cut(N,which).save(out+name+'.png'); cut(G,which).save(out+name+'_glow.png')
# 水晶球（含外圈光暈）單獨一層，和拿掉水晶球的底圖
CX,CY,R=48.5,76,25
ball=set()
for y in range(H):
    for x in range(W):
        if (x-CX)**2+(y-CY)**2<=R*R and y<=91: ball.add((x,y))
b=Image.new('RGBA',(W,H),(0,0,0,0)); bp=b.load(); bs=base.load()
for (x,y) in ball: bp[x,y]=bs[x,y]
b.save(out+'ball.png')
bg=Image.new('RGBA',(W,H),(0,0,0,0)); bgp=bg.load(); bgs=baseG.load()
for (x,y) in ball: bgp[x,y]=bgs[x,y]
bg.save(out+'ball_glow.png')
STAND={'#3d2a1a','#a8823a','#bb8744','#4e3630','#5e4620','#1d1a20','#1a1c20','#4d3241','#7d374a','#3d0d14','#5b262e'}
def clear_ball(img):
    img=img.copy(); p=img.load()
    for y in range(H):
        for x in range(W):
            d=((x-CX)**2+(y-CY)**2)**.5
            if d<=R+0.5 and (y<91 or (y<=93 and hx(n[x,y]) not in STAND)):
                p[x,y]=(32,16,19,255) if d<R-3 else (18,12,16,255)
    return img
clear_ball(base).save(out+'noball.png')
clear_ball(baseG).save(out+'noball_glow.png')
# 燭火的位置
fl=[(x,y) for y in range(H) for x in range(W) if hx(n[x,y]) in ('#ffcf6b','#fff4cf')]
print('mask',len(mask),'flame',fl)
