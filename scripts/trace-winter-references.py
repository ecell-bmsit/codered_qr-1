"""Lossless reference-to-canvas trace. No palette reduction or redraw approximation.
The main room is retained pixel for pixel; only screenshot chrome is cropped.
Character mattes follow the supplied sprite silhouettes and discard their blue sky.
Run from repository root with Python/Pillow/numpy/OpenCV.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np
import cv2
import json

ROOT=Path(__file__).resolve().parents[1]
ASSETS=ROOT/'client/public/assets'
OUT=ASSETS/'winter-traced'
OUT.mkdir(exist_ok=True)
(ROOT/'.impeccable/artwork').mkdir(parents=True,exist_ok=True)

def trace(name, image, provenance):
    a=np.asarray(image.convert('RGBA'))
    flat=a.reshape(-1,4)
    runs=[]
    prev=None
    n=0
    for pixel in flat:
        color=((int(pixel[0])<<24)|(int(pixel[1])<<16)|(int(pixel[2])<<8)|int(pixel[3])) if pixel[3] else 0
        if color==prev:n+=1
        else:
            if prev is not None:runs.extend([n,prev])
            prev=color;n=1
    runs.extend([n,prev])
    payload={'width':image.width,'height':image.height,'source':provenance,'runs':runs}
    (OUT/f'{name}.json').write_text(json.dumps(payload,separators=(',',':')),encoding='utf-8')
    print(name, image.size, 'runs',len(runs)//2)

source=Image.open(ASSETS/'main-inspo.png').convert('RGBA')
# Remove the status bar and rounded screenshot edges, not room content.
room=source.crop((6,17,356,382))
trace('room',room,{'file':'main-inspo.png','crop':[6,17,356,382],'lossless':True})

ref=Image.open(ASSETS/'timer-inspo2.jpg').convert('RGB')
# Coordinates refer to the doubled inspection crops, then map to source pixels.
santa=[(176,126),(205,126),(205,134),(242,134),(242,145),(263,145),(263,157),(280,157),(280,172),(294,172),(294,183),(308,183),(308,199),(318,199),(318,221),(326,221),(326,249),(337,249),(337,274),(332,274),(332,301),(320,301),(320,323),(336,323),(336,335),(355,335),(355,354),(371,354),(371,380),(389,380),(389,411),(406,411),(406,436),(419,436),(419,533),(28,533),(28,511),(16,511),(16,453),(25,453),(25,433),(69,433),(69,408),(80,408),(80,389),(91,389),(91,366),(107,366),(107,352),(124,352),(124,335),(139,335),(139,319),(128,319),(128,289),(105,289),(105,322),(92,322),(92,339),(60,339),(60,330),(47,330),(47,304),(56,304),(56,291),(75,291),(75,227),(84,227),(84,200),(96,200),(96,184),(106,184),(106,173),(118,173),(118,157),(141,157),(141,143),(176,143)]
deer=[(148,27),(171,27),(171,95),(181,95),(181,71),(194,71),(194,46),(214,46),(214,81),(205,81),(205,113),(221,113),(221,142),(290,142),(290,119),(279,119),(279,88),(272,88),(272,47),(294,47),(294,69),(308,69),(308,97),(321,97),(321,33),(331,33),(331,23),(346,23),(346,34),(361,34),(361,92),(371,92),(371,76),(390,76),(390,97),(379,97),(379,111),(362,111),(362,137),(356,137),(356,146),(355,173),(326,173),(326,186),(314,186),(314,236),(302,236),(302,256),(295,256),(295,318),(308,318),(308,428),(296,428),(296,441),(262,441),(262,555),(217,555),(217,460),(209,460),(209,446),(135,446),(135,463),(121,463),(121,555),(70,555),(70,431),(77,431),(77,375),(58,375),(58,344),(79,344),(79,337),(207,337),(207,322),(216,322),(216,271),(201,271),(201,259),(187,259),(187,240),(190,240),(190,187),(175,187),(175,181),(160,181),(160,169),(147,169),(147,136),(162,136),(162,125),(146,125),(146,115),(131,115),(131,101),(117,101),(117,79),(134,79),(134,95),(147,95)]

def matte(name,box,polygon):
    im=ref.crop(box)
    mask=Image.new('L',im.size)
    ImageDraw.Draw(mask).polygon([(int(x/2),int(y/2)) for x,y in polygon],fill=255)
    a=np.asarray(im)
    m=np.asarray(mask).copy()
    # Derive the alpha edge from the image's color boundary, seeded by the trace.
    kernel=np.ones((3,3),np.uint8)
    interior=cv2.erode(m,kernel,iterations=2)>0
    exterior=cv2.dilate(m,kernel,iterations=2)==0
    labels=np.full(m.shape,cv2.GC_PR_BGD,np.uint8)
    labels[m>0]=cv2.GC_PR_FGD
    labels[interior]=cv2.GC_FGD
    labels[exterior]=cv2.GC_BGD
    # Known blue sky outside the sprite must stay transparent.
    sky=(a[:,:,2].astype(int)>a[:,:,0].astype(int)*1.22)&(a[:,:,0]<110)&(a[:,:,2]>a[:,:,1]*1.12)
    labels[sky & ~interior]=cv2.GC_BGD
    green=(a[:,:,1]>a[:,:,0]*1.15)&(a[:,:,1]>a[:,:,2]*1.12)
    labels[green]=cv2.GC_BGD
    cv2.grabCut(cv2.cvtColor(a,cv2.COLOR_RGB2BGR),labels,None,np.zeros((1,65),np.float64),np.zeros((1,65),np.float64),5,cv2.GC_INIT_WITH_MASK)
    alpha=np.where((labels==cv2.GC_FGD)|(labels==cv2.GC_PR_FGD),255,0).astype(np.uint8)
    # Retain exact source RGB in all opaque sprite pixels.
    rgba=Image.fromarray(np.dstack([a,alpha]))
    bounds=rgba.getbbox();rgba=rgba.crop(bounds)
    rgba.save(ROOT/f'.impeccable/artwork/{name}-matte.png')
    trace(name,rgba,{'file':'timer-inspo2.jpg','crop':list(box),'trim':list(bounds),'opaquePixelsLossless':True})
matte('santa',(60,570,270,850),santa)
matte('reindeer',(555,560,770,850),deer)
