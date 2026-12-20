"""python scripts/trace-cabinet.py [source.jpg]  (numpy, opencv-python, Pillow)"""
import hashlib
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, PngImagePlugin

source = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(
    r"C:\Users\91878\.grok\agent-host-daemon\projects\C-codered-qr-codered-qr-1\assets\image-1ad38738-091c-4f0b-a823-2bb14f38a8e1.jpg")
original = np.array(Image.open(source).convert("RGB"))
assert original.shape == (1024, 576, 3)
out = original.copy()
y, x = np.indices(out.shape[:2])
rng = np.random.default_rng(101)
noise = rng.normal(0, 1, x.shape)


def mask(points):
    return cv2.fillPoly(np.zeros_like(x, dtype=np.uint8), [np.int32(points)], 255)


def blend(area, paint, blur=1):
    alpha = cv2.GaussianBlur(area, (0, 0), blur)[..., None] / 255
    out[:] = np.clip(out + alpha * (paint - out.astype(float)), 0, 255)


for l, t, r, b in [(108, 31, 208, 52), (359, 29, 422, 52),
                    (104, 136, 214, 158), (328, 138, 457, 157)]:
    area = mask([(l,t),(r,t),(r,b),(l,b)])
    fixed = cv2.inpaint(out, area, 4, cv2.INPAINT_NS)
    blend(area, fixed + noise[..., None]*3, .65)

# Interpolate between clean vertical strips on opposite sides of each display.
for l,t,r,b in [(102,78,215,111),(343,76,444,111),(108,180,205,277),(341,179,445,279)]:
    left = original[t:b,l-4:l].mean(1)
    right = original[t:b,r:r+4].mean(1)
    weight = np.linspace(0,1,r-l)[None,:,None]
    patch = left[:,None]*(1-weight)+right[:,None]*weight
    patch = cv2.GaussianBlur(patch,(1,15),3)
    if l == 102:
        ramp = np.linspace(0,1,b-t)[:,None,None]
        patch = (1-ramp)*original[75:78,l:r].mean(0)+ramp*original[111:115,l:r].mean(0)
    out[t:b,l:r] = np.clip(patch + noise[t:b,l:r,None]*5,0,255)

out[153:162,143:155] = out[153:162,128:140]

# Trace the foreground silhouettes, keeping the exposed glass and deck.
area = mask([(0,790),(45,753),(36,738),(72,695),(126,697),(139,662),
             (176,662),(192,734),(178,733),(171,719),(175,750),(193,739),
             (205,752),(182,797),(134,811),(91,818),(0,947)])
area |= mask([(576,827),(512,786),(529,760),(481,702),(465,704),(460,696),
              (440,696),(437,690),(417,692),(396,662),(355,667),(342,747),
              (366,751),(375,715),(405,781),(377,772),(360,749),(348,760),
              (371,803),(432,823),(576,970)])
area = cv2.dilate(area,np.ones((8,8),np.uint8))
paint = original.copy()


def polygon(color,*points):
    cv2.fillPoly(paint,[np.int32(points)],color)


def oval(center,axes,color,angle=0):
    cv2.ellipse(paint,center,axes,angle,0,360,color,-1)


# Continue the CRT raster and perspective tile seams under the fingers.
paint[650:750] = original[650:750,250:330].take(np.arange(576)%80,axis=1)
paint[650:713] = original[650:713,286:316].take(np.arange(576)%30,axis=1)
for a,b,c,d in [(31,677,195,750),(318,677,520,750),(404,616,445,682),
                (444,646,487,682)]:
    lean = 7 if a<200 else -6
    polygon((70,99,98),(a,b),(c,b),(c+lean,d),(a+lean,d))
    polygon((104,246,150),(a+3,b+3),(c-3,b+3),(c+lean-3,d-2),(a+lean+3,d-2))
    for i in range(a+41,c-5,41):
        cv2.line(paint,(i,b),(i+lean,d),(54,181,117),3)
    if b==677:
        cv2.line(paint,(a,712),(c,712),(51,176,112),3)
paint[748:797] = original[748:797,250:326].take(np.arange(576)%76,axis=1)
polygon((26,17,66),(0,780),(51,757),(78,758),(50,800),(0,820))
polygon((26,17,66),(576,775),(518,755),(499,758),(520,798),(576,818))
polygon((37,23,89),(0,794),(576,794),(576,912),(0,912))
polygon((27,136,206),(57,885),(94,838),(249,837),(229,863),(470,846),(488,891))
polygon((10,6,47),(0,885),(576,894),(576,986),(0,957))
paint[894:980,:100] = original[894:980,105:106]
paint[894:980,490:] = original[894:980,484:485]
fade = np.clip(np.minimum(x,575-x)/70,0,1)
paint[756:980] = paint[756:980]*(.42+.58*fade[756:980,:,None])
for cx,cy in [(138,841),(465,840)]:
    oval((cx,cy+7),(43,23),(15,8,51))
    oval((cx,cy),(41,19),(105,45,157))
    oval((cx,cy-4),(39,16),(155,67,198))
    oval((cx,cy-6),(30,12),(36,18,84))
oval((138,837),(17,8),(81,40,133))
cv2.line(paint,(139,838),(128,781),(14,9,56),10)
cv2.line(paint,(142,831),(131,781),(69,189,227),4)
for center,axes,color in [((124,773),(32,31),(24,8,64)),((124,772),(29,28),(21,161,135)),
                          ((126,766),(26,23),(48,246,154)),((136,757),(10,5),(157,255,203))]:
    oval(center,axes,color,-21)
for dx,dy,color in [(0,0,(15,8,51)),(2,-2,(31,224,148))]:
    polygon(color,(439+dx,809+dy),(481,809+dy),(490,841),(450+dx,842))
    oval((469,838+dy),(20,10),color)
oval((460,809),(22,10),(16,55,73))
oval((460,809),(20,8),(51,255,144))
texture = noise*3 + (y<748)*(3*np.sin(x*2.1)+3*np.sin(y*2.1)+noise*2)
blend(area,cv2.GaussianBlur(paint,(5,5),1.1)+texture[...,None],1.1)

meta = PngImagePlugin.PngInfo()
meta.add_text("Source",f"User-supplied {source.name}; SHA256 {hashlib.sha256(source.read_bytes()).hexdigest()}")
meta.add_text("Description","scripts/trace-cabinet.py: cleared displays and reconstructed hand-occluded cabinet.")
Image.fromarray(out).save(Path(__file__).resolve().parents[1]/"client/public/cabinet.png",pnginfo=meta)
