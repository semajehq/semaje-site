#!/usr/bin/env python3
"""Turns one real Semaje round trip into what the home page animates.

    python3 scripts/build_demo.py clip.wav    # writes demo/voice.json and site/voice.mp3 (needs ffmpeg)

demo/tts-request.json is the request sent to semaje-tts, demo/stt.json is semaje-stt's untouched answer
for the resulting clip.wav. voice.json holds a loudness curve and, for each transcribed word, its
timing and a font weight from how loudly it was spoken. Nothing here edits the transcript.
"""
import array, json, math, os, subprocess, sys, wave
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STEP=0.05  # seconds per loudness sample
LIGHT, HEAVY = 300, 900

def rms(samples): return math.sqrt(sum(x*x for x in samples)/len(samples)) if len(samples) else 0.0

def curve(samples, rate):
    n=int(rate*STEP); vals=[rms(samples[i:i+n]) for i in range(0,len(samples),n)]
    top=max(vals) or 1
    return [round(v/top,3) for v in vals]

def weights(loud):
    """Spread the words' loudness over the font's range, quietest to loudest."""
    lo,hi=min(loud),max(loud); span=(hi-lo) or 1
    return [int(round((LIGHT+(HEAVY-LIGHT)*(v-lo)/span)/10)*10) for v in loud]

def build(samples, rate, stt):
    words=[w for s in stt['segments'] for w in s['words']]
    ws=weights([rms(samples[int(w['start']*rate):int(w['end']*rate)]) for w in words])
    return {'duration':stt['duration'],'model':stt['model'],'transcribeMs':stt['timings']['transcribeMs'],'step':STEP,
            'loudness':curve(samples,rate),
            'words':[{'t':w['word'].strip(),'s':w['start'],'e':w['end'],'w':k} for w,k in zip(words,ws)]}

if __name__=='__main__':
    clip=sys.argv[1]
    with wave.open(clip) as f:
        assert f.getnchannels()==1 and f.getsampwidth()==2, 'expected 16-bit mono'
        rate=f.getframerate(); samples=array.array('h',f.readframes(f.getnframes()))
    data=build(samples,rate,json.load(open(f'{ROOT}/demo/stt.json',encoding='utf-8')))
    with open(f'{ROOT}/demo/voice.json','w',encoding='utf-8') as f: json.dump(data,f,ensure_ascii=False); f.write('\n')
    subprocess.run(['ffmpeg','-v','error','-y','-i',clip,'-ac','1','-b:a','80k',f'{ROOT}/site/voice.mp3'],check=True)
    print(len(data['words']),'words,',len(data['loudness']),'loudness samples')
