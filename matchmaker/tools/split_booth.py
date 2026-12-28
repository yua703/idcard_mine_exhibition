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
        # 左手中指指甲尖下面那幾格淺色是水晶球的反光，不是手
        if r=='L' and x>=37 and y>=64 and hx(n[x,y]) in ('#f2d0c8','#edbdb2'): continue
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

# ── 發光圖裡的粉紫色煙：從發光底圖擦掉（煙改成程式照同樣的畫法生出來） ──
import colorsys
gp=G.load()
WISPS={'a':(64,0,75,21),'b':(84,50,97,62),'c':(0,68,10,82),'d':(14,9,24,22)}
wisp_px=set()
for k,(x0,y0,x1,y1) in WISPS.items():
    w=Image.new('RGBA',(W,H),(0,0,0,0)); wp=w.load()
    for y in range(y0,y1):
        for x in range(x0,x1):
            if gp[x,y]==n[x,y]: continue
            r,g2,b,a=gp[x,y]; h,s,v=colorsys.rgb_to_hsv(r/255,g2/255,b/255)
            magenta=0.75<h<0.95 and s>0.45 and v>0.6
            cream=k=='a' and 65<=x<=70 and v>0.75 and s<0.4
            if magenta or cream:
                wp[x,y]=gp[x,y]; wisp_px.add((x,y))
# 發光底圖把這些煙擦掉（換成一般版的顏色），免得和會動的煙重複
ng=Image.open(out+'noball_glow.png').convert('RGBA'); ngp=ng.load()
for (x,y) in wisp_px: ngp[x,y]=n[x,y]
ng.save(out+'noball_glow.png')
print('wisp pixels',len(wisp_px))

# ── 蠟燭：從底圖拆出左右兩根（不含燭光後面的光暈），底圖另存一份擦掉蠟燭的 ──
def is_purple(c):
    r,g2,b=c[:3]; return b>g2+25 and r>g2+20
def candle_mask(x_wax, x_hold):
    m=set(); nb=Image.open(out+'noball.png').convert('RGBA'); p_=nb.load()
    for y in range(80,134):
        for x in range(x_hold[0],x_hold[1]+1):
            c=p_[x,y]; lum=0.3*c[0]+0.59*c[1]+0.11*c[2]
            if y<91:   # 火焰：只要亮的
                if x_wax[0]<=x<=x_wax[1] and lum>150: m.add((x,y))
            elif y<115:  # 燭身
                if x_wax[0]<=x<=x_wax[1] and not is_purple(c) and (lum>90 or y<=92): m.add((x,y))
            else:      # 燭台
                if not is_purple(c) and lum>25: m.add((x,y))
    return m
CL=candle_mask((8,13),(5,17)); CR=candle_mask((82,89),(79,92))
for name,mk in (('candle_l',CL),('candle_r',CR)):
    for src,suf in ((out+'noball.png',''),(out+'noball_glow.png','_glow')):
        s_=Image.open(src).convert('RGBA'); sp=s_.load()
        o_=Image.new('RGBA',(W,H),(0,0,0,0)); op=o_.load()
        for (x,y) in mk: op[x,y]=sp[x,y]
        o_.save(out+name+suf+'.png')
for src,dst in ((out+'noball.png',out+'noball_nocandle.png'),(out+'noball_glow.png',out+'noball_nocandle_glow.png')):
    inpaint(Image.open(src).convert('RGBA'), CL|CR).save(dst)
print('candles',len(CL),len(CR))
# 燭光後面的光暈也一起擦掉（換成旁邊的背景色）
for dst in (out+'noball_nocandle.png',out+'noball_nocandle_glow.png'):
    im_=Image.open(dst).convert('RGBA'); ip=im_.load()
    holes=set()
    for (fx,fy) in ((11,88),(85,91)):
        for y in range(fy-9,min(fy+9,96)):
            for x in range(fx-9,fx+10):
                if 0<=x<W and (x-fx)**2+(y-fy)**2<=81: holes.add((x,y))
    bgc=ip[1,82]
    for h in holes: ip[h]=bgc
    im_.save(dst)

# ── 水晶球重新整理成正圓：球體、光暈、底座加紅布分成三層 ──
# 被手擋住的地方：先用左右對稱的那一邊補，對稱那邊也被擋住，就用同一圈的顏色補
from collections import Counter
CX,CY=48.5,76
R_ORB,R_HALO=18.3,24.3
def build_orb(src):
    s_=src.load()
    prof={}
    for r in range(0,19):
        cs=Counter(s_[x,y] for y in range(H) for x in range(W)
                   if round(((x-CX)**2+(y-CY)**2)**.5)==r and (x,y) not in mask and y<92)
        prof[r]=cs.most_common(1)[0][0]
    palette=set(prof.values())|{c for r in range(0,18) for c in [prof[r]]}
    # 球裡原本就有的亮點顏色也算
    for y in range(H):
        for x in range(W):
            d=((x-CX)**2+(y-CY)**2)**.5
            if d<=16 and (x,y) not in mask and y<92: palette.add(s_[x,y])
    orb=Image.new('RGBA',(W,H),(0,0,0,0)); op=orb.load()
    ok=lambda x,y: 0<=x<W and (x,y) not in mask and y<92 and s_[x,y] in palette
    outline=prof[18]
    for y in range(H):
        for x in range(W):
            d=((x-CX)**2+(y-CY)**2)**.5
            if d>R_ORB: continue
            if d>17.3: op[x,y]=outline; continue
            mx=int(round(2*CX-x))
            if ok(x,y): op[x,y]=s_[x,y]
            elif ok(mx,y): op[x,y]=s_[mx,y]
            else: op[x,y]=prof[min(18,round(d))]
    return orb
def build_halo(src, color):
    s_=src.load()
    halo=Image.new('RGBA',(W,H),(0,0,0,0)); hp=halo.load()
    for y in range(H):
        for x in range(W):
            d=((x-CX)**2+(y-CY)**2)**.5
            if R_ORB<d<=R_HALO:
                c=s_[x,y]
                # 發光版光暈上原本畫的白色小亮點留著
                hp[x,y]=c if (x,y) not in mask and c[:3]==(255,255,255) else color
    return halo
orbN=build_orb(N); orbG=build_orb(G)
haloN=build_halo(N,(0x51,0x2e,0x25,255)); haloG=build_halo(G,(0x69,0x3c,0x40,255))
orbN.save(out+'orb.png'); orbG.save(out+'orb_glow.png'); haloN.save(out+'halo.png'); haloG.save(out+'halo_glow.png')
# 遊戲裡用的水晶球＝光暈＋球體（取代原本切一半的版本）
for h_,o_,name in ((haloN,orbN,'ball'),(haloG,orbG,'ball_glow')):
    c_=Image.new('RGBA',(W,H),(0,0,0,0)); c_.alpha_composite(h_); c_.alpha_composite(o_); c_.save(out+name+'.png')
# 底座＋紅布
TABLE={(0x98,0x35,0x81),(0x61,0x21,0x54),(0xba,0x48,0x96)}
BG={(0x12,0x0c,0x10),(32,16,19),(18,12,16),(0x20,0x10,0x13)}
for src,name in ((out+'noball_nocandle.png','stand'),(out+'noball_nocandle_glow.png','stand_glow')):
    s_=Image.open(src).convert('RGBA'); sp=s_.load()
    st=Image.new('RGBA',(W,H),(0,0,0,0)); tp=st.load()
    for y in range(90,126):
        for x in range(18,81):
            c=sp[x,y]
            if c[:3] in TABLE or c[:3] in BG: continue
            if y<92 and ((x-CX)**2+(y-CY)**2)**.5<=R_HALO+0.5: continue
            tp[x,y]=c
    # 清掉孤立的雜點（上下左右都沒有鄰居）
    for y in range(H):
        for x in range(W):
            if tp[x,y][3] and not any(0<=x+dx<W and 0<=y+dy<H and tp[x+dx,y+dy][3] for dx,dy in ((1,0),(-1,0),(0,1),(0,-1))):
                tp[x,y]=(0,0,0,0)
    st.save(out+name+'.png')
# 1920 寬的桌子（240×41 格，放大 8 倍＝1920×328）：照原圖的桌巾規律延伸
TW,TH=240,41
tb=Image.new('RGBA',(TW,TH),(0x98,0x35,0x81,255)); tbp=tb.load()
for x in range(TW):
    tbp[x,0]=(0xba,0x48,0x96,255)
    if x%6==0:
        for y in range(1,TH): tbp[x,y]=(0x61,0x21,0x54,255)
for (sx,sy) in ((3,101),(21,102),(15,105),(75,105),(81,102),(93,101)):
    for k in range(0,TW,96):
        if sx+k<TW: tbp[sx+k,sy-99]=(0xba,0x48,0x96,255)
tb.save(out+'table_wide.png')
print('orb/halo/stand/table done')
# 發光版底座：照一般版底座的形狀取（發光版桌巾顏色不同，不能用顏色判斷）
stN=Image.open(out+'stand.png').convert('RGBA'); sn=stN.load()
gsrc=Image.open(out+'noball_nocandle_glow.png').convert('RGBA'); gs=gsrc.load()
sg=Image.new('RGBA',(W,H),(0,0,0,0)); sgp=sg.load()
for y in range(H):
    for x in range(W):
        if sn[x,y][3]>0: sgp[x,y]=gs[x,y]
sg.save(out+'stand_glow.png')
