#!/usr/bin/env python3
"""Builds site/*.html from the page bodies below so every page shares one header, nav and footer.

    python3 scripts/build_pages.py          # write site/*.html
    python3 scripts/build_pages.py --check  # exit 1 if a committed page differs (used by the tests)

Standard library only. Edit copy here (the home page is scripts/home.html), never in site/*.html.
Every number must trace to a measured source listed on accuracy.html.
"""
from html import escape as esc
import hashlib, json, os, re, sys
HERE=os.path.dirname(os.path.abspath(__file__))
VOICE=json.load(open(os.path.join(HERE,'../demo/voice.json'),encoding='utf-8'))
# Same mark as the app header (semaje-web src/components/Header.jsx) and the lucide Moon/Sun icons it uses.
BRAND_SVG='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 15c2.8-6 6-9 9.5-9C17.2 6 19 7.7 19 10c0 2.6-2.3 4-5.3 3.4"/><path d="M4 18c3.7-2 7.1-2.8 10.3-2.3 2.2.3 4 1.2 5.5 2.8"/></svg>'
_ICON='<svg class="{c}" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{d}</svg>'
MOON_SVG=_ICON.format(c='icon-moon', d='<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>')
SUN_SVG=_ICON.format(c='icon-sun', d='<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>')
NAV=[('index.html','Overview'),('components.html','Components'),('accuracy.html','Language accuracy'),('self-host.html','Run it'),('pricing.html','Pricing')]
def page(fname, title, desc, body):
    cur = ' aria-current="page"'
    links=''.join(f'<li><a href="{h}"{cur if h==fname else ""}>{t}</a></li>' for h,t in NAV)
    signin_cur = cur if fname=='sign-in.html' else ''
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/dm-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="styles.css">
<script src="theme.js"></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site"><div class="inner">
<a class="brand" href="index.html" aria-label="Semaje home"><span class="brand-mark" aria-hidden="true">{BRAND_SVG}</span><span class="brand-name">Semaje</span></a>
<nav class="primary" aria-label="Site"><ul>{links}</ul></nav>
<div class="header-tools">
<button type="button" class="icon-button theme-toggle" aria-label="Use dark theme" title="Dark theme" hidden>{MOON_SVG}{SUN_SVG}</button>
<a class="button secondary signin-link" href="sign-in.html"{signin_cur}>Sign in</a>
</div>
</div></header>
<main id="main">
{lay_out(fname, body)}
</main>
<footer><div class="inner">
<p>Semaje is open-source software you run on your own machines. This site describes what has been built and what has been measured. Numbers here come from the project's own test runs. Sources and methods are on the <a href="accuracy.html">accuracy page</a>.</p>
</div></footer>
</body>
</html>
'''

def stamp(html):
    """Add a fingerprint of each asset's contents to its address. GitHub Pages lets browsers keep files for ten
    minutes, so without this a returning visitor can get a new page with the previous stylesheet or script."""
    def tag(m):
        with open(os.path.join(OUT, m[2]), 'rb') as f: return f'{m[1]}{m[2]}?v={hashlib.sha256(f.read()).hexdigest()[:10]}"'
    return re.sub(r'((?:href|src|data-src)=")([\w./-]+\.(?:css|js|svg|mp3))"', tag, html)

def wave_path(values, width, height, every=1):
    """A smooth line through the recording's loudness, swinging above and below the middle."""
    v=values[::every]; step=width/(len(v)-1); mid=height/2
    pts=[(i*step, mid+(mid-3)*x*(1 if i%2 else -1)) for i,x in enumerate(v)]
    d=f'M0 {mid:.0f}'
    for (x0,y0),(x1,y1) in zip(pts,pts[1:]):
        m=(x0+x1)/2; d+=f'C{m:.0f} {y0:.1f} {m:.0f} {y1:.1f} {x1:.0f} {y1:.1f}'
    return d

def bars_svg(values, every=2):
    v=values[::every]
    rects=''.join(f'<rect x="{i*8}" y="{50-max(2,x*48):.0f}" width="4.5" height="{max(4,x*96):.0f}" rx="2.2"/>' for i,x in enumerate(v))
    return f'<svg class="mast-wave" viewBox="0 0 {len(v)*8} 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{rects}</svg>'

def home():
    """scripts/home.html with the real recording's words, timings and loudness filled in."""
    w=VOICE['words']; clock=lambda t: f'0:{int(t):02d}'
    spans=' '.join(f'<span class="w" data-t="{esc(x["t"])}" style="--w:{x["w"]}">{esc(x["t"])}</span>' for x in w)
    hits=''
    for i,x in enumerate(w):
        if x['t'].strip('.,')!='you': continue
        a,z=max(0,i-3),i+4; j=lambda l: esc(' '.join(y['t'] for y in l))
        hits+=f'<li><p><time>{clock(x["s"])}</time><span>{j(w[a:i])} <mark>{esc(x["t"])}</mark> {j(w[i+1:z])}</span></p></li>'
    body=open(os.path.join(HERE,'home.html'),encoding='utf-8').read()
    for k,v in {'WORDS':spans,'HITS':hits,'DURATION':f'{VOICE["duration"]:.2f}','SECONDS':f'{VOICE["transcribeMs"]/1000:.1f}','MARK':BRAND_SVG,'FLOW':wave_path(VOICE['loudness'],1200,60,4)}.items():
        body=body.replace('{{'+k+'}}',v)
    assert '{{' not in body, 'unfilled placeholder in home.html'
    data=json.dumps({k:VOICE[k] for k in ('duration','step','loudness','words')},ensure_ascii=False).replace('</','<\\/')
    return body.replace('id="dots"',f'id="dots" data-measured="MEASURED_COUNT"')+f'\n<script type="application/json" id="voice">{data}</script>\n<script type="module" src="voice.js"></script>'

def lay_out(fname, body):
    """The home page brings its own full-width sections. Every other page opens with the same teal masthead."""
    body=body.strip()
    if fname=='index.html': return body
    m=re.match(r'(<h1>.*?</h1>\s*(?:<p class="lede">.*?</p>)?)(.*)',body,re.S)
    return f'<div class="mast">{bars_svg(VOICE["loudness"])}<div class="wrap">{m[1].strip()}</div></div>\n<div class="wrap page">\n{m[2].strip()}\n</div>'

pages={}
pages['index.html']=('Semaje: speech to text and back, on your own servers',
 'Self-hosted transcription, captions and read-aloud built on open-source speech models.', home())
pages['components.html']=('Components: Semaje','Every part of Semaje: what it does, how it is tested, and its current limits.', '''
<h1>The parts of Semaje</h1>
<p class="lede">Each part lives in its own repository and can be run, tested and upgraded on its own. Here is what each one does, what has been checked, and what hasn't.</p>

<div class="grid">
<section class="card" aria-labelledby="c-platform"><span class="tag">Core</span><h3 id="c-platform">Platform (semaje)</h3>
<p>The API, job workers and database. It handles uploads, the transcription queue, the transcript library, search, exports, workspaces, roles, API keys, webhooks and the audit log.</p>
<ul><li>Checked: unit and Postgres test suites, plus a recovery drill. The drill restarts the database, kills a worker mid-job, takes storage offline, and runs a backup and restore.</li>
<li>Limit: it runs on one machine. Running several API replicas multiplies the sign-in rate limits.</li></ul></section>

<section class="card" aria-labelledby="c-web"><span class="tag">Core</span><h3 id="c-web">Web app (semaje-web)</h3>
<p>The browser interface for the library, recording, meetings, settings, speech models, local AI and API keys. When a service is down it says so, rather than showing a working state.</p>
<ul><li>Checked: unit tests, plus rendered browser tests at desktop and phone widths against a stand-in API.</li></ul></section>

<section class="card" aria-labelledby="c-stt"><span class="tag">Core</span><h3 id="c-stt">Speech recognition (semaje-stt)</h3>
<p>Whisper for the languages it handles best, and Meta Omnilingual ASR for the long tail. Each request goes to an engine that lists the language, and a language no installed engine lists is refused, not guessed.</p>
<ul><li>Checked: accuracy on a few languages with public, licensed test audio (<a href="accuracy.html">results</a>).</li>
<li>Limit: most listed languages haven't been measured. The default models are the smallest ones.</li></ul></section>

<section class="card" aria-labelledby="c-tts"><span class="tag">Core</span><h3 id="c-tts">Speech output (semaje-tts)</h3>
<p>Piper voices by default, MMS-TTS for about 1,100 languages when an operator accepts its non-commercial license, and custom voices you train.</p>
<ul><li>Checked: intelligibility on seven languages, by synthesizing a sentence and reading it back with speech recognition.</li>
<li>Limit: with the default commercial-safe settings there is no Swahili or Kikuyu voice. Igbo, Zulu, Xhosa, Wolof and Luo have no open voice yet.</li></ul></section>

<section class="card" aria-labelledby="c-ext"><span class="tag caution">Install from source</span><h3 id="c-ext">Browser extension (semaje-extension)</h3>
<p>Dictation into any text field, live captions for a tab, transcription of page media, and read-aloud. One source tree builds for Chromium browsers, Firefox and Safari.</p>
<ul><li>Limit: it isn't listed in any browser store yet. It works only with your own Semaje server.</li></ul></section>

<section class="card" aria-labelledby="c-lang"><span class="tag">Shared</span><h3 id="c-lang">Language registry (semaje-languages)</h3>
<p>One code per language (for example <code>swh_Latn</code>) with every common alias: <code>sw</code>, <code>sw-KE</code>, <code>Kiswahili</code>. Every other part resolves languages through it, so they always agree.</p>
<ul><li>1,693 entries. An entry means the language is known by name, not that it is transcribed well.</li></ul></section>

<section class="card" aria-labelledby="c-bot"><span class="tag caution">Experimental</span><h3 id="c-bot">Meeting bot (semaje-meeting-bot)</h3>
<p>An optional container that joins Google Meet, Microsoft Teams or Zoom as a clearly named, visible participant, records the call once the host admits it, and hands the audio to your Semaje server.</p>
<ul><li>Limit: it hasn't been measured in a live meeting yet, and Zoom support is experimental.</li></ul></section>

<section class="card" aria-labelledby="c-llm"><span class="tag">Optional</span><h3 id="c-llm">Local AI enrichment</h3>
<p>Summaries, action items and questions answered from a transcript, using a model on your own machine: Ollama, any OpenAI-compatible local server, or a local Claude Code install. Settings lists the models each server reports.</p>
<ul><li>Limit: hosted providers such as OpenAI or Anthropic are listed as not available. Connecting one would send transcripts off your machines and needs a key-handling design first.</li></ul></section>

<section class="card" aria-labelledby="c-sso"><span class="tag">Core</span><h3 id="c-sso">Sign-in and single sign-on</h3>
<p>Email and password accounts, or single sign-on through your organization's OpenID Connect provider (Authorization Code with PKCE). Keycloak, Authelia and Dex are documented. You can turn off password sign-in completely.</p>
<ul><li>Checked: the full sign-in flow through a real Dex provider's login page in a browser, including replayed and cross-browser callbacks, uninvited users and invites.</li>
<li>Limit: Keycloak and Authelia have not been tried yet. Single logout is not built.</li></ul></section>
</div>
''')
pages['self-host.html']=('Run it: Semaje','How to run Semaje on your own machine or server.', '''
<h1>Run it yourself</h1>
<p class="lede">Semaje runs with Docker Compose. The default profile fits a laptop CPU with 8 GB of memory.</p>

<h2>Start</h2>
<div class="table-wrap"><pre style="margin:0;padding:14px 16px;overflow-x:auto"><code>git clone https://github.com/semajehq/semaje
cd semaje
cp .env.example .env
deploy/semaje cpu up</code></pre></div>
<p>The web app then runs on <code>http://localhost:8080</code>. By default it's single-user with no sign-in, and it only listens on this machine. It refuses to start on a network address in that mode.</p>

<h2>Open it to a team</h2>
<ol>
<li>Set <code>AUTH_ADAPTER=local-db</code> and a random <code>JWT_SECRET</code> (<code>openssl rand -hex 32</code>).</li>
<li>To add single sign-on, register Semaje as an OpenID Connect client in your identity provider and set the <code>OIDC_*</code> values. The platform's <code>docs/sso.md</code> covers Keycloak, Authelia and Dex.</li>
<li>Put a TLS-terminating proxy in front of it. The stack has no TLS of its own.</li>
<li>The first account becomes the workspace owner. Other people join by invite, or through allowed email domains with single sign-on.</li>
</ol>

<h2>Choose models for your hardware</h2>
<div class="table-wrap"><table>
<caption>Larger models are slower and more accurate. These are recommendations. Only the 8 GB CPU defaults have measured accuracy numbers so far.</caption>
<thead><tr><th scope="col">Hardware</th><th scope="col">Whisper</th><th scope="col">Omnilingual</th></tr></thead>
<tbody>
<tr><td>CPU, 8 GB</td><td><code>base</code></td><td><code>omniASR_CTC_300M_v2</code></td></tr>
<tr><td>CPU, 16 GB</td><td><code>small</code></td><td><code>omniASR_CTC_1B_v2</code></td></tr>
<tr><td>GPU, 8 GB</td><td><code>large-v3-turbo</code></td><td><code>omniASR_LLM_1B_v2</code></td></tr>
<tr><td>GPU, 16 GB or more</td><td><code>large-v3</code></td><td><code>omniASR_LLM_3B_v2</code></td></tr>
</tbody></table></div>
<p>Models download only when an operator chooses to. Nothing is fetched on its own.</p>
''')
pages['sign-in.html']=('Sign in: Semaje','Sign in to your Semaje workspace.', '''
<h1>Sign in to your workspace</h1>
<p class="lede">Semaje has no central account. Each organization runs its own server, and you sign in there with your email and password or through your organization's single sign-on.</p>

<div id="signin-configured" hidden>
<div class="actions">
<a class="button" id="signin-go" href="#">Go to <span id="signin-name">your workspace</span></a>
</div>
<p>This opens your Semaje server's sign-in page. If your organization uses single sign-on, you'll see a <strong>Sign in with …</strong> button there, and it sends you to your identity provider. Semaje never sees your password in that case.</p>
</div>

<div id="signin-unconfigured">
<div class="note"><p><strong>This site isn't linked to a Semaje server yet.</strong> If your organization gave you a Semaje address, open it and sign in there. If you run this site, set <code>appUrl</code> in <code>config.json</code> to your Semaje web address, for example <code>https://semaje.example.org</code>.</p></div>
</div>

<h2>How single sign-on works</h2>
<ol>
<li>Your Semaje server sends you to your organization's identity provider, such as Keycloak, Authelia or Dex, using OpenID Connect with PKCE.</li>
<li>You sign in there, with multi-factor authentication if your provider requires it.</li>
<li>Semaje checks the provider's signed answer. It must come from the expected provider, be meant for this server, belong to this browser's sign-in attempt, and carry a verified email.</li>
<li>You get in if you were invited, if your email domain is allowed, or if you're the first person on a new server.</li>
</ol>
<p>Removing someone in your identity provider stops new sign-ins for them. Removing them from the Semaje workspace ends their access to it.</p>
<script type="module" src="sign-in.js"></script>
''')
pages['accuracy.html']=('Language accuracy: Semaje','What has been measured for each language, how, and what has not been checked.', '''
<h1>Language accuracy, with the evidence</h1>
<p class="lede">These are three different numbers. Only the last one tells you how well a language is transcribed.</p>

<div class="counts" role="list">
<div role="listitem"><strong>1,693</strong><span>languages <em>listed</em> in the registry: known by name and code</span></div>
<div role="listitem"><strong>1,674</strong><span>languages <em>routed</em>: an installed engine lists them (1,642 Omnilingual, 32 Whisper)</span></div>
<div role="listitem"><strong>MEASURED_COUNT</strong><span>languages with speech recognition accuracy <em>measured</em> on real, licensed speech</span></div>
</div>
<div class="note"><p>A language that is listed or routed but not measured might work well or badly. Nobody has checked. If you need a language that isn't measured below, test it on your own consented recordings before you rely on it.</p></div>

<h2>How to read these numbers</h2>
<ul>
<li><strong>CER</strong> (character error rate) and <strong>WER</strong> (word error rate) count the mistakes against a human transcript. Lower is better. CER is the fairer measure for languages with long words or non-Latin scripts.</li>
<li>These are small spot checks of read speech, run on the <strong>smallest</strong> default models on a laptop CPU. Meetings, accents, crosstalk and phone audio will usually do worse. Larger models usually do better.</li>
</ul>

<h2>Spot check: FLEURS read speech</h2>
<div class="table-wrap"><table>
<caption>Google FLEURS test set (CC-BY-4.0), 5 utterances per language. Whisper <code>base</code> int8 and <code>omniASR_CTC_300M_v2</code> on an Apple M4 CPU. RTF below 1 means faster than real time.</caption>
<thead><tr><th scope="col">Language</th><th scope="col">Served by</th><th scope="col" class="num">CER</th><th scope="col" class="num">WER</th><th scope="col" class="num">Whisper alone, CER</th><th scope="col" class="num">RTF</th></tr></thead>
<tbody>
<tr><td>English</td><td>Whisper</td><td class="num">2.8%</td><td class="num">7.9%</td><td class="num">2.8%</td><td class="num">0.20</td></tr>
<tr><td>Swahili</td><td>Omnilingual</td><td class="num">4.9%</td><td class="num">22.4%</td><td class="num">24.3%</td><td class="num">0.09</td></tr>
<tr><td>Luganda</td><td>Omnilingual</td><td class="num">4.9%</td><td class="num">46.5%</td><td class="num">not supported</td><td class="num">0.15</td></tr>
<tr><td>Luo (Dholuo)</td><td>Omnilingual</td><td class="num">6.9%</td><td class="num">40.3%</td><td class="num">not supported</td><td class="num">0.23</td></tr>
<tr><td>Amharic</td><td>Omnilingual</td><td class="num">11.6%</td><td class="num">35.3%</td><td class="num">148%</td><td class="num">0.10</td></tr>
<tr><td>Yoruba</td><td>Omnilingual</td><td class="num">26.1%</td><td class="num">69.0%</td><td class="num">51.5%</td><td class="num">0.11</td></tr>
</tbody></table></div>
<p>Five utterances is a very small sample. Treat these as a sign of direction, not as a guarantee.</p>

<h2>Kikuyu and Dholuo: WAXAL engine comparison</h2>
<div class="table-wrap"><table>
<caption>An earlier run: Google WAXAL test recordings, the same 40 clips for each engine. Rows whose audio doesn't match its script were left out.</caption>
<thead><tr><th scope="col">Language</th><th scope="col">Omnilingual CTC-300M (default)</th><th scope="col">MMS-1b-all (opt-in, non-commercial license)</th></tr></thead>
<tbody>
<tr><td>Kikuyu</td><td>CER 21.4%, WER 86.1%</td><td>CER 19.1%, WER 57.1%</td></tr>
<tr><td>Dholuo</td><td>CER 10.7%, WER 47.6%</td><td>CER 10.0%, WER 37.3%</td></tr>
</tbody></table></div>
<p>WAXAL is read speech, and where each speaker comes from isn't verified. These numbers don't show how Kenyan meetings will transcribe. That needs consented meeting recordings, which haven't been collected yet.</p>
WAXAL_FULL

<h2>Speech output intelligibility</h2>
<div class="table-wrap"><table>
<caption>Synthesize a sentence, then read it back with speech recognition. Lower CER means easier to understand. One sentence per voice.</caption>
<thead><tr><th scope="col">Language</th><th scope="col">Voice</th><th scope="col" class="num">CER</th></tr></thead>
<tbody>
<tr><td>Kikuyu</td><td>MMS-TTS (non-commercial)</td><td class="num">4.5%</td></tr>
<tr><td>Swahili</td><td>Piper <code>sw_CD-lanfrica-medium</code> (non-commercial)</td><td class="num">5.7%</td></tr>
<tr><td>English</td><td>Piper <code>en_GB-cori-high</code></td><td class="num">7.1%</td></tr>
<tr><td>Yoruba</td><td>MMS-TTS (non-commercial)</td><td class="num">7.1%</td></tr>
<tr><td>Nepali</td><td>Piper <code>ne_NP-chitwan-medium</code></td><td class="num">9.1%</td></tr>
<tr><td>French</td><td>Piper <code>fr_FR-mls-medium</code></td><td class="num">17.0%</td></tr>
<tr><td>Amharic</td><td>MMS-TTS (non-commercial)</td><td class="num">18.2%</td></tr>
</tbody></table></div>

<h2>Where these come from</h2>
<p>Each table matches <code>docs/languages.md</code> in the semaje repository, which also has the commands to reproduce it. The speech recognition evals fail if a language gets worse than its recorded threshold.</p>
''')

pages['pricing.html']=('Pricing: Semaje','Semaje is free open-source software. Enterprise builds and deployments are billed per engagement.', '''
<h1>Free to run. Paid when you want us to build it for you.</h1>
<p class="lede">Semaje is open source under the Apache-2.0 license. You can run it, change it and use it commercially without paying anyone. Billing starts only when an organization asks for an enterprise build, deployment or support.</p>

<h2>Two ways to use Semaje</h2>
<div class="grid">
<section class="card" aria-labelledby="p-oss"><span class="tag">Free</span><h3 id="p-oss">Open source</h3>
<p>Everything in the repositories, on your own hardware.</p>
<ul>
<li>Transcription, speech output, library, search and exports</li>
<li>Teams, roles, API keys, audit log and single sign-on</li>
<li>Browser extension and meeting bot</li>
<li>Your audio and transcripts stay on your machines</li>
<li>Help through public issues on GitHub</li>
</ul>
<div class="actions"><a class="button secondary" href="self-host.html">Run it yourself</a></div>
</section>

<section class="card" aria-labelledby="p-ent"><span class="tag">Billed per engagement</span><h3 id="p-ent">Enterprise</h3>
<p>For organizations that want Semaje designed, deployed and looked after for them. Each engagement is scoped and quoted on its own, and you're billed only for what you agree to.</p>
<ul>
<li>Deployment on your servers or your cloud account, including TLS and backups</li>
<li>Connecting your identity provider for single sign-on</li>
<li>Accuracy testing on your own consented recordings, and model choice for your languages</li>
<li>Custom voices, and tuning for your vocabulary and domain</li>
<li>Integrations with your tools, and changes built for your workflow</li>
<li>Support terms and response times agreed in writing</li>
</ul>
<div class="actions" id="enterprise-contact" hidden><a class="button" id="enterprise-contact-link" href="#">Talk to us about an enterprise build</a></div>
<p id="enterprise-contact-missing" class="note-inline">To ask about an enterprise build, contact the Semaje team through <a href="https://github.com/semajehq">github.com/semajehq</a>.</p>
</section>
</div>

<h2>What stays the same either way</h2>
<ul>
<li>The software is the same open-source code. Enterprise work doesn't lock features behind a license.</li>
<li>Your data stays where you run Semaje. An engagement doesn't need your recordings to leave your infrastructure unless you choose to share them.</li>
<li>Accuracy claims follow the <a href="accuracy.html">measured evidence</a>. If your languages aren't measured yet, measuring them comes first.</li>
</ul>
<script type="module" src="contact.js"></script>
''')

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site')

# Languages with measured speech recognition accuracy: the union of the STT tables on accuracy.html.
# The count shown on the page is computed from this list; tests check it against the table rows.
MEASURED_STT = sorted({'English', 'Swahili', 'Luganda', 'Luo (Dholuo)', 'Amharic', 'Yoruba', 'Kikuyu'})
# Filled from the full WAXAL Kenyan-language evaluation once its summary exists (see README).
WAXAL_FULL = """
<h2>Kenyan languages: full WAXAL test splits</h2>
<div class="table-wrap"><table>
<caption>Every clip in the public google/WaxalNLP test splits for Swahili, Dholuo and Kikuyu, run on 2026-12-22 with the default install on an Apple M4 CPU. Clips whose audio doesn't fit their script are left out. The range is a 95% bootstrap interval.</caption>
<thead><tr><th scope="col">Language</th><th scope="col">Engine</th><th scope="col" class="num">Clips (speakers)</th><th scope="col" class="num">CER</th><th scope="col" class="num">95% range</th><th scope="col" class="num">WER</th></tr></thead>
<tbody>
<tr><td>Swahili</td><td>Omnilingual (automatic)</td><td class="num">142 (7)</td><td class="num">7.3%</td><td class="num">5.8–8.9%</td><td class="num">24.0%</td></tr>
<tr><td>Swahili</td><td>Whisper <code>base</code> (forced)</td><td class="num">142 (7)</td><td class="num">18.2%</td><td class="num">16.9–19.6%</td><td class="num">87.3%</td></tr>
<tr><td>Dholuo</td><td>Omnilingual (automatic)</td><td class="num">182 (8)</td><td class="num">10.4%</td><td class="num">8.3–13.1%</td><td class="num">44.5%</td></tr>
<tr><td>Kikuyu</td><td>Omnilingual (automatic)</td><td class="num">156 (7)</td><td class="num">22.5%</td><td class="num">19.2–26.6%</td><td class="num">88.5%</td></tr>
</tbody></table></div>
<p>Character accuracy is usable for Swahili and Dholuo. Kikuyu word accuracy is poor on the smallest model: most words contain at least one mistake. Like the rows above, this is read speech from a handful of speakers, not Kenyan meetings.</p>
"""

def render():
    out = {}
    for f, (t, d, b) in pages.items():
        b = b.replace('MEASURED_COUNT', str(len(MEASURED_STT))).replace('WAXAL_FULL', WAXAL_FULL)
        out[f] = stamp(page(f, t, d, b))
    return out

if __name__ == '__main__':
    check = '--check' in sys.argv
    stale = []
    for f, html in render().items():
        path = os.path.join(OUT, f)
        if check:
            if not os.path.exists(path) or open(path, encoding='utf-8').read() != html: stale.append(f)
        else:
            open(path, 'w', encoding='utf-8').write(html)
    if stale:
        sys.exit('Out of date, run python3 scripts/build_pages.py: ' + ', '.join(stale))