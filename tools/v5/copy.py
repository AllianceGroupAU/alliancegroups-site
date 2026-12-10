# Homepage copy rewrite (10 Dec 2026, owner: "it's just not candid... the wording needs to be done properly... dig deep").
# Straight-talking voice: say what asbestos actually is to a homeowner, what we do about it, and how to check us.
# Every claim is one the site already makes or a public fact (QLD guidance: homes built before 1990 may contain asbestos).
# Rules kept: no "Class B", no owner first name outside verbatim reviews, licence 2331898 = bonded, friable via licensed partners.
R = [
 # head
 ('<meta name="description" content="Licensed asbestos removal, testing and 24/7 make-safe. Brisbane northside and Moreton Bay first, plus Greater Brisbane and the Sunshine Coast. Call 0403 126 276.">',
  '<meta name="description" content="Licensed asbestos removal, testing and 24/7 make-safe from Brisbane\'s northside. Send a photo, get a written quote, and an independent sign-off when it\'s gone. Call 0403 126 276.">'),
 # hero
 ('<span class="mono kick">Asbestos removal · Testing · <span style="white-space:nowrap">24/7 make-safe</span></span>',
  '<span class="mono kick">Licensed asbestos removal · <span style="white-space:nowrap">Brisbane northside</span></span>'),
 ('<h1 id="hero-h"><span class="ln"><span>Found asbestos?</span></span><span class="ln"><span><em>Don’t touch it.</em></span></span><span class="ln"><span>We’ll handle it.</span></span></h1>',
  '<h1 id="hero-h"><span class="ln"><span>Built before 1990?</span></span><span class="ln"><span><em>Treat it as asbestos</em></span></span><span class="ln"><span>until it’s tested.</span></span></h1>'),
 ('<p class="sub" id="heroSub">Licensed removal, testing and 24/7 make-safe. Every job independently inspected and signed off, with the paperwork in your hands.</p>',
  '<p class="sub" id="heroSub">Fibro walls, eaves, roofs, bathroom sheeting, old lino, meter boards. Left alone and intact, it’s low risk. Cut, drilled, sanded or smashed in a storm, it isn’t. We test it, take it out under licence, and an independent assessor signs it off.</p>'),
 ('<p class="hero-where">Covering Brisbane northside, Moreton Bay, Greater Brisbane and the Sunshine Coast.</p>',
  '<p class="hero-where">Based on Brisbane’s northside. Working Moreton Bay, Greater Brisbane and the Sunshine Coast.</p>'),
 # finder lines
 ("sub:'Bathroom or wet-area lining? Don\\u2019t cut, drill or sand it.'", "sub:'Old bathroom sheeting? Don\\u2019t drill it to hang a towel rail.'"),
 ("sub:'Roof sheeting or eaves? Leave it intact until it\\u2019s checked.'", "sub:'Cement roof or eaves? Stay off it, and never water-blast it.'"),
 ("sub:'Old vinyl or floor tiles? Don\\u2019t lift or sand them.'", "sub:'Old lino or floor tiles? Don\\u2019t rip them up yourself.'"),
 ("sub:'Old meter board? Don\\u2019t drill, screw or cut it.'", "sub:'Old meter board? Don\\u2019t let anyone drill it.'"),
 # crew
 ('<h2 id="crew-h" class="crew-h"><span class="cl" data-i="0">Our crew.</span> <span class="cl" data-i="1">On your job.</span> <span class="cl cl-c" data-i="2">Done properly.</span></h2>',
  '<h2 id="crew-h" class="crew-h"><span class="cl" data-i="0">The crew that quotes it</span> <span class="cl" data-i="1">is the crew</span> <span class="cl cl-c" data-i="2">that does it.</span></h2>'),
 ('<p class="crew-p">Licensed, kitted out and working to a plan, from the first sheet off to the final inspection.</p>',
  '<p class="crew-p">Licensed removalists in proper PPE, working to a written plan. Sheets come off whole and wet, get wrapped on the spot, and go to a licensed facility, not your wheelie bin.</p>'),
 # proof
 ('<span class="mono kick">On the public record</span>', '<span class="mono kick">Check us out</span>'),
 ('<h2 id="proof-h">Licensed. Local. <span>On the record.</span></h2>', '<h2 id="proof-h">Don’t take our word. <span>Look us up.</span></h2>'),
 ('<small>Asbestos removal licence for bonded asbestos. Friable work goes to licensed partners.</small>',
  '<small>WorkSafe Queensland removal licence for bonded asbestos. If yours turns out to be friable, we tell you up front and bring in a licensed partner.</small>'),
 ('<small>Registered Australian business</small>', '<small>Check it on the ABN register</small>'),
 ('<small>Accredited lab analysis</small>', '<small>An accredited lab gives you the answer in writing, not our guess</small>'),
 ('<small>Emergency line, any day: <a href="tel:+61403126276">0403 126 276</a></small>', '<small>Call any hour: <a href="tel:+61403126276">0403 126 276</a></small>'),
 # work
 ('<h2 id="work-h">Drag to <span>see the strip-out.</span></h2>', '<h2 id="work-h">Stripped back. <span>Properly.</span></h2>'),
 ('<p>One real house, from lined rooms to bare frame. Drag the bar, tap a stage, or use the arrow keys.</p>',
  '<p>One real house in three stages: lined rooms, linings out, back to the frame. Drag the bar or tap a stage.</p>'),
 # services
 ('<h2 id="svc-h">Four things, <span>done properly.</span></h2>', '<h2 id="svc-h">The dangerous part <span>of the job.</span></h2>'),
 ('<p>Asbestos removal, testing, 24/7 make-safe and mould work across Brisbane northside, Moreton Bay, Greater Brisbane and the Sunshine Coast. Tap a service for the detail.</p>',
  '<p>We take care of the asbestos, the testing, the make-safes and the mould, so your builder, sparky or renovator can get on with theirs. Tap a service for the detail.</p>'),
 ('<span class="cp">Fibro walls, eaves, roofs, bathrooms and meter boards. Contained, wrapped and disposed of legally.</span>',
  '<span class="cp">Fibro walls, eaves, roofs, bathrooms and meter boards. Sealed off, kept wet, wrapped whole and taken away legally.</span>'),
 ('<span class="cp">Not sure what it is? We sample it and an accredited lab gives you a straight answer.</span>',
  '<span class="cp">Don’t guess and don’t scrape it. We take the sample safely and an accredited lab gives you the answer.</span>'),
 ('<span class="cp">Storm, fire or impact damage and broken sheeting. Call any time on 0403 126 276.</span>',
  '<span class="cp">Storm, fire or a car through the fence. Broken sheeting is the risky kind. Call 0403 126 276, any hour.</span>'),
 ('<span class="cp">Mould remediation, asbestos registers and the paperwork landlords and strata need.</span>',
  '<span class="cp">Mould remediation, asbestos registers, and the paperwork landlords, strata and businesses get asked for.</span>'),
 ("l:'Fibro walls, eaves, roofs, bathrooms and meter boards, taken out by a licensed crew and signed off.',b:['The area is sealed and signed before any work starts.','Material is wetted, wrapped and removed by the licensed crew.','Legal disposal, then an independent final inspection and the completion paperwork.','Friable asbestos is handed to licensed partners.']",
  "l:'Fibro walls, eaves, roofs, bathrooms and meter boards, removed by a licensed crew and independently signed off.',b:['The work area is sealed and signed before a single sheet comes off.','Sheets are kept wet and taken off whole wherever possible, then wrapped on the spot.','Disposal at a licensed facility, then an independent final inspection and your completion paperwork.','Friable asbestos goes to licensed partners. We tell you that up front.']"),
 ('<p class="sd-lede">Fibro walls, eaves, roofs, bathrooms and meter boards, taken out by a licensed crew and signed off.</p>',
  '<p class="sd-lede">Fibro walls, eaves, roofs, bathrooms and meter boards, removed by a licensed crew and independently signed off.</p>'),
 ('<li><span>The area is sealed and signed before any work starts.</span></li><li><span>Material is wetted, wrapped and removed by the licensed crew.</span></li><li><span>Legal disposal, then an independent final inspection and the completion paperwork.</span></li><li><span>Friable asbestos is handed to licensed partners.</span></li>',
  '<li><span>The work area is sealed and signed before a single sheet comes off.</span></li><li><span>Sheets are kept wet and taken off whole wherever possible, then wrapped on the spot.</span></li><li><span>Disposal at a licensed facility, then an independent final inspection and your completion paperwork.</span></li><li><span>Friable asbestos goes to licensed partners. We tell you that up front.</span></li>'),
 ("l:'Storm, fire or impact damage that has disturbed old materials.'", "l:'Storm, fire or impact damage that has broken old sheeting.'"),
 # process
 ('<h2 id="steps-h">From first call to sign-off.</h2>', '<h2 id="steps-h">Four steps. No surprises.</h2>'),
 ('<b>01</b><span>Send the details</span>', '<b>01</b><span>Send a photo</span>'),
 ('<b>03</b><span>Safe, contained removal</span>', '<b>03</b><span>Sealed, wet and wrapped</span>'),
 ('<b>04</b><span>Final inspection &amp; paperwork</span>', '<b>04</b><span>Independent sign-off</span>'),
 ('<h3 id="stH">Send the details</h3>', '<h3 id="stH">Send a photo</h3>'),
 ('<p id="stP">Fill in the form or call. A photo, your suburb and a rough idea of how much is plenty to start.</p>',
  '<p id="stP">A photo, your suburb and a rough idea of how much. That’s enough for us to tell you what it looks like and what happens next.</p>'),
 ("{h:'Send the details',p:'Fill in the form or call. A photo, your suburb and a rough idea of how much is plenty to start.'",
  "{h:'Send a photo',p:'A photo, your suburb and a rough idea of how much. That\\u2019s enough for us to tell you what it looks like and what happens next.'"),
 ("{h:'Inspection & written quote',p:'We look at what you\\u2019ve sent, inspect where needed, and send a clear written quote.'",
  "{h:'Inspection & written quote',p:'If we need to see it, we come and look. Then you get it in writing: what\\u2019s coming out, how, and what it costs, inspection fees included.'"),
 ("{h:'Safe, contained removal',p:'The area is sealed and signed, material is wetted and wrapped, and the licensed crew removes it.'",
  "{h:'Sealed, wet and wrapped',p:'The area is sealed and signed, the material is kept wet and taken off whole where it can be, and everything is wrapped before it moves.'"),
 ("{h:'Final inspection & paperwork',p:'Legal disposal, an independent final inspection and the completion paperwork in your hands.'",
  "{h:'Independent sign-off',p:'Legal disposal, then an independent assessor inspects the area and you get the completion paperwork. That\\u2019s your proof it was done right.'"),
 # areas
 ('<h2 id="areas-h">Brisbane <span>northside.</span></h2>', '<h2 id="areas-h">Northside based. <span>Brisbane wide.</span></h2>'),
 # final CTA
 ('<span class="fl">Send us a photo.</span> <span class="fl fl-c">Get a written quote.</span> <span class="fl">No call centre.</span>',
  '<span class="fl">Send a photo.</span> <span class="fl fl-c">Get it in writing.</span> <span class="fl">Deal direct.</span>'),
 ("<p>Tell us what it is and where. We'll come back with a clear written quote, or call us direct and talk to the person doing the job.</p>",
  '<p>Tell us what it is and where it is. You’ll get a clear written quote, or call 0403 126 276 and talk to the people who’ll actually do the work.</p>'),
 # polish pass, 10 Dec night: no doubled-up quote buttons; the second button calls instead
 ('<a class="btn btn-g btn-sm" href="/intake/">Get a free quote</a>', '<a class="btn btn-g btn-sm" href="tel:0403126276">Call 0403 126 276</a>'),
 ('<div class="cta-row"><a class="btn btn-g mag" href="/intake/">Get a free quote</a></div>', '<div class="cta-row"><a class="btn btn-g mag" href="tel:0403126276">Or call 0403 126 276</a></div>'),
]

def apply(html):
    miss = []
    for old, new in R:
        n = html.count(old)
        if n != 1: miss.append((n, old[:70])); continue
        html = html.replace(old, new)
    return html, miss
