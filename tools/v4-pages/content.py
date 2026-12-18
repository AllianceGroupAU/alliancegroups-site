# Page content for the v4 inner pages. Copy is carried over from the live pages
# (Dec 2026), tightened, with "Class B", "owner-operated" and the owner's name removed.
B = 'https://alliancegroups.com.au/'
def L(slug, text):
    return f'<a href="{B}{slug}/">{text}</a>'

DONT = ('Don’t drill, cut, sand, scrape or water-blast it. Leave it alone and get it checked.')

PAGES = [
# ---------------------------------------------------------------- removal
dict(
 slug='asbestos-removal-brisbane',
 title='Asbestos Removal Brisbane | Licensed Removalist',
 desc='Asbestos removal Brisbane: licensed removal of fibro walls, eaves, roofs, sheds and meter boards, with the independent final inspection organised. 24/7. Call 0403 126 276.',
 crumb='Asbestos removal Brisbane',
 hero_img='hero-roofcrew-1600', hero_alt='Crew stripping an old roof back to the battens',
 kick='Licensed asbestos removal',
 h1=['Asbestos removal', '<em>Brisbane.</em>', 'Done by the book.'],
 lede='Fibro walls, eaves, roofs, sheds, fences, wet areas, vinyl and meter boards, removed by a licensed team (WorkSafe QLD licence 2331898). We organise the independent final inspection, so you finish with the paperwork in your hands.',
 service=dict(name='Asbestos removal in Brisbane', type='Licensed asbestos removal'),
 sections=[
  dict(kind='split', kick='Why licensed', h2='What a licensed removalist does differently.', body=f'''
<ul class="ticks">
<li><b>Licensed.</b> WorkSafe QLD asbestos removal licence 2331898 for bonded (non-friable) asbestos. Friable material is handed to licensed partners.</li>
<li><b>Notified and planned.</b> Every licensed job is notified and run under an asbestos removal control plan.</li>
<li><b>Controlled site.</b> The work area is isolated, signed and kept wet, and the crew works in the correct protective equipment.</li>
<li><b>Licensed disposal.</b> Waste is wrapped, labelled and taken to a facility licensed to accept it. See {L('asbestos-disposal-brisbane','asbestos disposal in Brisbane')}.</li>
<li><b>Independent final inspection.</b> Organised before the area is reoccupied, with the completion paperwork handed over.</li>
</ul>
<p class="warn">If you think something contains asbestos: {DONT} We’re available 24/7, weekends and public holidays included.</p>'''),
  dict(kind='jobs', kick='From real Alliance jobs', h2='On the tools, not on a stock site.', jobs=[
   ('job-15-c-800','Suspected asbestos cement sheeting under the tiles, seen from the roof space.'),
   ('job-04-c-800','Garage ceiling after suspect sheeting was safely removed and the area cleared.'),
   ('job-06-c-800','Garage walls and ceiling made safe after hazardous sheeting removal.')]),
  dict(kind='split', kick='Brisbane housing', h2='Why asbestos is still common in Brisbane homes.', body=f'''
<p>Asbestos-containing materials were used in Australia until the national ban at the end of 2003. Queensland Government guidance is that homes built or altered before 1990 are likely to contain some asbestos: post-war fibro cottages, 60s and 70s low-set brick homes, and older Queenslanders that were enclosed, extended or re-sheeted.</p>
<p>Brisbane heat, humidity and summer storms are hard on old fibre cement. Roof sheeting and cladding go brittle, which raises the risk of fibres being released if they’re damaged.</p>
<h3>Where we find it</h3>
<ul class="ticks cols">
<li>Fibro wall cladding, {L('asbestos-eaves-shed-removal-brisbane','eaves')} and {L('asbestos-soffit-removal-brisbane','soffits')}</li>
<li>{L('asbestos-roof-removal-brisbane','Asbestos cement roofs')} on houses, garages and sheds</li>
<li>Wet-area linings behind old bathroom and laundry tiles</li>
<li>{L('asbestos-vinyl-floor-removal-brisbane','Vinyl floor tiles')} and old sheet-vinyl backing</li>
<li>{L('asbestos-meter-board-removal-brisbane','Meter boards')}, now flagged in the smart meter rollout</li>
<li>{L('asbestos-fence-removal-brisbane','Fibro fences')} and garden edging</li>
<li>Pipe lagging, flue linings and old insulation, which may be friable</li>
</ul>'''),
  dict(kind='cards', kick='Services', h2='Asbestos work we take on in Brisbane.', cards=[
   ('Wall, roof, shed &amp; fence removal','Wall and eave sheeting, roofs, sheds, fences, flooring and wet areas.','asbestos-fence-removal-brisbane'),
   ('Meter board removal','Coordinated with your electrician so the new board can go straight in.','asbestos-meter-board-removal-brisbane'),
   ('Fragment &amp; soil clean-ups','Broken sheeting in yards, under houses or on vacant land.','asbestos-soil-removal-brisbane'),
   ('Testing &amp; inspection','Sampling and a written report before anything is disturbed.','asbestos-testing-inspection-brisbane'),
   ('Register support','Asbestos registers for workplaces, strata and rentals.','asbestos-compliance-documentation'),
   ('Completion paperwork','The independent final inspection after removal, organised for you.','asbestos-clearance-certificate-qld'),
   ('Commercial work','Strip-outs and removal on commercial premises, to the builder’s program.','commercial-asbestos-removal-brisbane'),
   ('Mould remediation','For properties with water damage, often alongside asbestos.','mould-remediation')]),
  dict(kind='steps', kick='How a job runs', h2='Five steps, start to sign-off.', steps=[
   ('Tell us about the job', f'Use the quote form or call 0403 126 276. Photos help.'),
   ('Inspection and written quote', 'We look at the material, its condition, access and quantity. If it’s unclear whether it’s asbestos, we recommend testing first.'),
   ('Planning and notification', 'We prepare an asbestos removal control plan and lodge the required notification before licensed work starts.'),
   ('Safe removal', 'The area is isolated and signed. Material is kept wet, removed as whole as possible, double-wrapped and labelled. Air monitoring is arranged where required.'),
   ('Disposal and final inspection', f'Waste goes to a licensed facility. We organise the independent final inspection and {L("asbestos-clearance-certificate-qld","completion paperwork")}.')]),
  dict(kind='emergency'),
  dict(kind='areas', kick='Where we work', h2='Brisbane, northside first.', body=f'''
<p>We work across the Brisbane City Council area, from the northside, southside and {L('asbestos-removal-wynnum','bayside')} to the western suburbs, and north through the City of Moreton Bay. We also cover the Sunshine Coast, {L('asbestos-removal-logan','Logan')}, {L('asbestos-removal-ipswich','Ipswich')} and the {L('asbestos-removal-redlands','Redlands')}.</p>''',
   links=[('asbestos-removal-moreton-bay','Moreton Bay'),('asbestos-removal-north-lakes','North Lakes'),('asbestos-removal-redcliffe','Redcliffe'),('asbestos-removal-caboolture','Caboolture'),('asbestos-removal-strathpine','Strathpine'),('asbestos-removal-petrie','Petrie'),('asbestos-removal-bray-park','Bray Park'),('asbestos-removal-sunshine-coast','Sunshine Coast')]),
 ],
 faq=[
  ('How do I compare asbestos removal companies in Brisbane?','Check the licence on the WorkSafe Queensland register, recent Google reviews, whether testing happens before the quote, a written scope, disposal receipts and an independent clearance. Alliance Building & Hazmat Group holds WorkSafe QLD licence 2331898 and publishes its Google reviews on its profile.'),
  ('Do you work with builders and renovators in Brisbane?','Yes. We remove bonded asbestos before renovations, extensions and strip-outs, working to the builder’s program, and supply the paperwork, transport and disposal, with an independent clearance at the end. Friable asbestos is handed to licensed partners.'),
  ('Can I remove asbestos myself in Queensland?','The safest option is licensed removal. Homeowners who do any asbestos work themselves must follow Queensland’s Public Health Regulation 2018: no power tools to cut or clean it, no high-pressure water or compressed air, and the waste must be double-wrapped in heavy plastic and taken to a site approved to accept asbestos.'),
  ('What is the difference between bonded and friable asbestos?','Bonded asbestos is held firmly in a material such as cement sheeting. Friable asbestos can be crumbled by hand and releases fibres more easily. Either way, don’t disturb it: keep people away and call us for advice.'),
  ('How do I know if my Brisbane home has asbestos?','You can’t tell reliably by looking. If your home was built or altered before 1990, assume it may contain asbestos until a sample has been tested. We can inspect, take samples safely and give you a report.'),
  ('How much does asbestos removal cost?','Every job is different. Price depends on the type and amount of material, its condition, access and disposal requirements. We provide a written quote after an inspection or once we’ve reviewed your photos and details.'),
  ('Do you offer emergency asbestos removal?','Yes. We’re available 24/7 for storm, fire, impact and water damage involving asbestos. Call 0403 126 276 at any time.'),
  ('Do I need completion paperwork after asbestos removal?','After licensed removal in Queensland, the work area must pass a final inspection before it is reoccupied. We organise it: an independent licensed asbestos assessor (or, for some bonded asbestos work, an independent competent person) inspects the area and issues the completion paperwork.'),
  ('Do you lodge a notification before removal?','Yes. Licensed asbestos removal work must be notified before it starts, and we prepare an asbestos removal control plan for the job.'),
  ('Do you cover Moreton Bay and the Sunshine Coast?','Yes. We cover Greater Brisbane, the City of Moreton Bay, including North Lakes, Redcliffe, Caboolture, Strathpine and Petrie, and the Sunshine Coast.')],
),
# ---------------------------------------------------------------- testing
dict(
 slug='asbestos-testing-inspection-brisbane',
 title='Asbestos Testing Brisbane | Asbestos Inspection & Sampling',
 desc='Asbestos testing and asbestos inspection in Brisbane, Moreton Bay and the Sunshine Coast. Safe sampling by a licensed team, accredited laboratory analysis and a clear written report. 0403 126 276.',
 crumb='Asbestos testing & inspection',
 hero_img='site-containment-1050', hero_alt='Work area lined with plastic and sample points marked on the wall',
 kick='Asbestos testing &amp; inspection',
 h1=['You can’t tell', '<em>by looking.</em>', 'We test it.'],
 lede='Asbestos testing and inspections across Greater Brisbane, Moreton Bay and the Sunshine Coast, so you know exactly what you’re dealing with before anything is drilled, cut, removed or cleaned up.',
 h1_seo='Asbestos Testing &amp; Inspection Brisbane',
 service=dict(name='Asbestos testing and inspection in Brisbane', type='Asbestos testing and inspection'),
 sections=[
  dict(kind='split', kick='When to test', h2='When should you get an asbestos test?', body='''
<ul class="ticks">
<li>Before anyone drills, cuts, sands or removes anything in a home built or altered before 1990</li>
<li>When you’re buying or selling an older property and want certainty</li>
<li>When you’re a landlord or property manager and need to know what’s in a rental</li>
<li>After storm, fire or impact damage has broken sheeting or roofing</li>
<li>When you find old sheeting or fragments in a yard, under a house or on acreage</li>
<li>When a workplace needs an asbestos register or management plan</li>
</ul>'''),
  dict(kind='jobs', kick='From real Alliance jobs', h2='What sampling actually looks like.', jobs=[
   ('job-15-c-800','Suspected asbestos cement sheeting under the tiles, seen from the roof space.'),
   ('job-12-c-800','Roof space with sarking and old roof sheeting, inspected for suspect material.'),
   ('job-10-c-800','Tile valley opened for inspection, exposing old sheeting and sarking for sampling.')]),
  dict(kind='compare', kick='Testing or inspection?', h2='Which one do you need?', cols=[
   ('Asbestos testing','For one material you’re worried about: a cracked eave sheet, an old meter board or vinyl flooring. We take a sample safely and send it to a NATA-accredited laboratory.'),
   ('Asbestos inspection',f'A walk-through of the whole property, or the area you plan to work on, to identify likely asbestos, with samples where needed. Suits renovations, purchases, rentals and workplaces. Workplaces needing a register: see {L("asbestos-compliance-documentation","register support")}.')]),
  dict(kind='split', kick='Your report', h2='What your asbestos report includes.', body='''
<ul class="ticks">
<li>The address, the date of the inspection and the areas inspected</li>
<li>Each material sampled, with its location and a photo where practical</li>
<li>The laboratory result for every sample</li>
<li>The condition of any asbestos found and whether it’s likely to be disturbed</li>
<li>Our recommendation for each: leave and manage, seal, or remove</li>
</ul>
<p class="warn">Please don’t break off samples yourself. Breaking a suspect material to post it off can release fibres, which is exactly what testing is meant to avoid.</p>'''),
  dict(kind='steps', kick='How testing works', h2='Book, sample, lab, answer.', steps=[
   ('Book','Use the quote form or call 0403 126 276. Tell us what you’re worried about and send photos if you can.'),
   ('Inspection and sampling','The material is wetted, a small sample cut out with hand tools, sealed in a labelled bag, and the sample point sealed so fibres aren’t released.'),
   ('Laboratory analysis','Samples go to an accredited laboratory. Turnaround depends on the lab and the number of samples; we give you a timeframe when you book.'),
   ('Report and advice','You get your results and clear advice on what to do next.')]),
  dict(kind='split', kick='If it’s positive', h2='What happens if asbestos is found?', body=f'''
<p>A positive result doesn’t automatically mean it has to come out. Bonded asbestos in good condition can often be left in place and managed, as long as it isn’t disturbed. Your report sets out the options: leave it, seal it, or remove it.</p>
<p>If removal is the right call, we provide licensed removal. See {L('asbestos-removal-brisbane','asbestos removal Brisbane')} or {L('asbestos-removal-moreton-bay','Moreton Bay')}. Outside Brisbane we also test across {L('asbestos-testing-moreton-bay','Moreton Bay')} and the {L('asbestos-testing-sunshine-coast','Sunshine Coast')}.</p>'''),
  dict(kind='emergency'),
 ],
 faq=[
  ('Who does asbestos inspection and testing on Brisbane’s northside?','Alliance Building & Hazmat Group, based in Bray Park, inspects and samples suspect materials across Brisbane’s northside and Moreton Bay. Samples go to a NATA-accredited laboratory and you get a written result. As a licensed removalist (WorkSafe QLD licence 2331898), we can also quote removal if needed.'),
  ('How long does it take to get asbestos test results?','It depends on the laboratory and how many samples are taken. We’ll give you an expected timeframe when you book, and send your results and advice as soon as they’re back.'),
  ('Can I use a DIY asbestos test kit?','Some people do, but collecting a sample means breaking the material, which can release fibres. It’s safer to have a trained person take the sample using wet methods and seal the sample point.'),
  ('Does a positive result mean the asbestos must be removed?','Not always. Bonded asbestos in good condition can often be left in place and managed. Removal is usually recommended if the material is damaged or deteriorating, or if it will be disturbed.'),
  ('Do workplaces need an asbestos register?','Under Queensland work health and safety laws, workplaces built before 31 December 2003 generally need an asbestos register identifying any asbestos present or likely to be present. We can inspect and help you prepare one.'),
  ('Do you test for asbestos in soil?','Yes. We assess yards, under-house areas and land where broken sheeting or fragments may be present, and take samples where needed.'),
  ('What does an asbestos inspection report include?','What was inspected and sampled, where each sample was taken, the laboratory results, the condition of any asbestos found, and our recommendations, such as leaving it in place and managing it, sealing it, or removal.'),
  ('What is the difference between asbestos testing and an asbestos inspection?','Testing means sampling a specific material and having it analysed by an accredited laboratory. An inspection is a walk-through of the property to identify materials likely to contain asbestos, with samples taken where needed.')],
),
# ---------------------------------------------------------------- emergency
dict(
 slug='emergency-hazmat-response',
 title='24/7 Emergency Asbestos Removal Brisbane | Alliance',
 desc='24/7 emergency asbestos removal in Brisbane, North Lakes, Redcliffe and Moreton Bay for storm, fire, impact and water damage. Call 0403 126 276.',
 crumb='24/7 emergency',
 hero_img='band-storm-1200', hero_alt='Storm-damaged house stripped back to the frame',
 kick='24/7 emergency response',
 h1=['Storm, fire', 'or impact?', '<em>Call now.</em>'],
 h1_seo='24/7 emergency asbestos &amp; hazmat response in Brisbane',
 lede='A storm, fire, fallen tree or vehicle impact can leave broken asbestos exposed. Call 0403 126 276, day or night, and we’ll make it safe.',
 emergency_cta=True,
 service=dict(name='24/7 emergency asbestos and hazmat response', type='Emergency hazmat response'),
 sections=[
  dict(kind='now', kick='Right now', h2='What to do while you wait.', steps=[
   ('Keep people and pets away','Close nearby doors and windows if you can do so safely.'),
   ('Keep it damp','Lightly mist broken material with a garden hose on a gentle spray. Never pressure-wash or blast it, and don’t sweep, vacuum or pick it up.'),
   ('Treat it as asbestos','Until it’s been tested, especially if the property was built or altered before 1990.'),
   ('Call 0403 126 276','24 hours a day, 7 days a week. Photos help us understand the site before we arrive.')]),
  dict(kind='jobs', kick='From real Alliance jobs', h2='The kind of call-outs we take.', jobs=[
   ('job-08-c-800','Collapsing water-damaged ceiling, isolated and treated as hazardous until tested.'),
   ('job-09-c-800','Solar mount penetration on a metal roof, identified as the leak point.'),
   ('job-01-c-800','Damaged skylight on a tile roof, traced as the water entry point during a leak inspection.')]),
  dict(kind='split', kick='On site', h2='What we do when we get there.', body=f'''
<ul class="ticks">
<li>Assess the damage and isolate the affected area</li>
<li>Make the area safe and stop further disturbance</li>
<li>Take samples where it’s unclear whether material contains asbestos, for a NATA-accredited laboratory</li>
<li>Remove damaged asbestos with licensed removal</li>
<li>Arrange air monitoring and final inspection where required</li>
<li>Document the work for your insurer or property manager</li>
</ul>
<p>We respond across the northside and Moreton Bay, including storm-damaged fibro homes on the Peninsula ({L('asbestos-removal-redcliffe','Redcliffe')}) and older homes and sheds around {L('asbestos-removal-north-lakes','North Lakes')}.</p>'''),
  dict(kind='split', kick='Common emergencies', h2='What usually breaks.', body='''
<ul class="ticks">
<li>Storm-damaged fibro walls, eaves and roof sheeting</li>
<li>Trees or branches through old fibro or asbestos roofs</li>
<li>Fire-damaged properties with suspect materials</li>
<li>Vehicle impact into fibro walls or fences</li>
<li>Water damage to older wet-area linings, often alongside mould</li>
</ul>
<p>Insurance work is welcome. We document what was found and what was done so you can pass it to your insurer or property manager. Check your policy for its own requirements.</p>'''),
  dict(kind='split', kick='After hours', h2='Emergency asbestos removal in Brisbane.', body=f'''
<p>When a storm, fire, fallen tree or vehicle impact leaves fibro broken on a Brisbane property, it isn’t a planned renovation. It’s material that may contain asbestos, sitting open where people, children and pets can walk through it. Emergency removal means answering that call, after hours included, making the area safe, containing the damage, and removing the broken material with licensed removal once the site is under control.</p>
<p>If the job later becomes a planned strip-out rather than an emergency, our {L('asbestos-removal-brisbane','asbestos removal Brisbane')} page sets out that work. See also {L('answers/asbestos-roof-leak-storm-damage','asbestos after a roof leak or storm')}.</p>'''),
 ],
 faq=[
  ('Do you really answer at night?','Yes. We provide 24/7 emergency response. Call 0403 126 276 at any time.'),
  ('Will my insurer accept your paperwork?','We provide documentation of the work for your insurer or property manager, including completion paperwork. Check your policy for its specific requirements.'),
  ('Can I clean up a few broken sheets myself?','Please don’t sweep, vacuum or pick up broken material. Keep people away and keep it damp with a light mist from a garden hose on a gentle spray. Never pressure-wash or blast it. Then call us. We can make the area safe and remove it properly.'),
  ('What is emergency asbestos removal in Brisbane?','It is the after-hours and urgent work that follows storm, fire, fallen-tree or impact damage when fibro or other suspect material is broken and exposed. The first steps are to make the area safe and contain the damage. The broken material is then removed with licensed asbestos removal.'),
  ('Do you take after-hours callouts for broken fibro?','Yes. Call 0403 126 276 day or night. While you wait, don’t touch or sweep the material, and keep children and pets away from the damaged area.'),
  ('Is insurance work welcome after storm or fire damage?','Yes. We document what was found and what was done so you can pass it to your insurer or property manager. Check your policy for its own requirements.')],
),
# ---------------------------------------------------------------- mould
dict(
 slug='mould-remediation',
 title='Mould Remediation Brisbane & Moreton Bay | Alliance',
 desc='Mould remediation for homes, strata and commercial properties across Brisbane and Moreton Bay after leaks, flooding or ongoing damp. Call 0403 126 276.',
 crumb='Mould remediation',
 hero_img='site-fans-1200', hero_alt='Drying fans running on a stripped floor after water damage',
 kick='Mould remediation',
 h1=['Mould needs', 'more than', '<em>a wipe-down.</em>'],
 h1_seo='Mould remediation in Brisbane, done properly',
 lede='After a leak, flood or long-term damp, we contain the mould, remove it and help you find the cause, so it doesn’t come straight back.',
 service=dict(name='Mould remediation in Brisbane', type='Mould remediation'),
 sections=[
  dict(kind='split', kick='When to call', h2='Signs it’s time to get it looked at.', body='''
<ul class="ticks">
<li>Visible mould on ceilings, walls or cupboards after a leak or storm</li>
<li>A persistent musty smell in a room, wardrobe or subfloor</li>
<li>Water damage in an older bathroom or laundry, where linings may also contain asbestos</li>
<li>Mould in a rental, strata or commercial property that needs documented remediation</li>
</ul>'''),
  dict(kind='jobs', kick='From real Alliance jobs', h2='Find the water, then fix the mould.', jobs=[
   ('job-05-c-800','Water-stained ceiling: moisture source traced and mould risk assessed.'),
   ('job-07-c-800','Ceiling opened for inspection, checking the framing for moisture and mould.'),
   ('job-02-c-800','Moss and trapped moisture on aged roof tiles, flagged as a damp and mould risk.')]),
  dict(kind='steps', kick='How we approach it', h2='Inspect, contain, remove, report.', steps=[
   ('Inspect','We look at the extent of the growth and the likely moisture source.'),
   ('Contain','The work area is isolated to limit spores spreading to clean areas.'),
   ('Remove and clean','Affected materials are removed or treated and surfaces cleaned.'),
   ('Report','You get documentation of the work for your records, insurer or property manager.')]),
  dict(kind='split', kick='Older homes', h2='Mould and asbestos, together.', body=f'''
<p>In older properties, water damage often affects wall linings and flooring that may contain asbestos. Please don’t start pulling out wet sheeting until it’s been checked. Our guide to {L('flood-mould-removal-brisbane','flood mould removal in Brisbane')} explains the first 48 hours.</p>
<p>We test suspect materials, remove damaged asbestos and carry out mould remediation, so one team handles both hazards.</p>
<h3>Fixing the cause</h3>
<p>Mould returns if the moisture source isn’t fixed. We point out the likely cause, such as a leak, poor ventilation or drainage, so you can have it repaired by the right trade.</p>'''),
  dict(kind='emergency'),
 ],
 faq=[
  ('Can I just bleach the mould?','Surface cleaning may hide the problem for a while, but it won’t deal with growth inside porous materials or the moisture that caused it. For anything more than a small patch, get it assessed.'),
  ('Do you do mould work after hours?','Yes. After-hours and weekend work is available, which suits tenants and businesses.'),
  ('Can mould and asbestos be in the same area?','Yes. Water damage in older bathrooms, laundries and ceilings can affect linings that may contain asbestos. Don’t pull out wet sheeting until it has been checked; we can test it and handle both.')],
),
# ---------------------------------------------------------------- about
dict(
 slug='about',
 title='About Alliance Building & Hazmat Group | Brisbane',
 desc='Alliance is an asbestos and hazmat specialist serving Brisbane, North Lakes, Redcliffe, Caboolture and the City of Moreton Bay.',
 crumb='About', page_type='AboutPage',
 hero_img='site-danger-tape-1050', hero_alt='Ute, skip bin and dust hazard tape set up on a job',
 kick='About Alliance',
 h1=['Focused on', '<em>hazardous</em>', 'materials.'],
 lede='Alliance Building & Hazmat Group is an asbestos and hazmat business based in Bray Park, in Moreton Bay’s Pine Rivers district, working across Greater Brisbane, the City of Moreton Bay and the Sunshine Coast.',
 sections=[
  dict(kind='split', kick='What we do', h2='One focus, done properly.', body='''
<p>Licensed asbestos removal, asbestos testing and inspection, 24/7 emergency hazmat response, mould remediation and the compliance documentation that goes with it. That focus is deliberate: it means the controls, equipment and paperwork are right every time.</p>'''),
  dict(kind='split', kick='How we work', h2='The standards on every job.', body='''
<ul class="ticks">
<li>An asbestos removal control plan and the required notification before licensed removal starts</li>
<li>Samples analysed by a NATA-accredited laboratory</li>
<li>Air monitoring where required and an independent final inspection at the end</li>
<li>Coordination with electricians on meter board replacements</li>
<li>Documentation for insurers and property managers</li>
<li>Small jobs welcome, plus after-hours and weekend work</li>
</ul>'''),
  dict(kind='jobs', kick='On the job', h2='Before anything gets disturbed.', jobs=[
   ('job-16-c-800','Roof inspection underway, tracing water entry before any hazardous material is disturbed.'),
   ('job-14-c-800','Roof trusses from inside the roof space, checked for moisture and suspect materials.'),
   ('job-12-c-800','Roof space with sarking and old roof sheeting, inspected for suspect material.')]),
  dict(kind='licence'),
  dict(kind='areas', kick='Where we work', h2='We come to you.', body=f'''
<p>We’re a service-area business without a public shopfront. We cover the Brisbane City Council area and the City of Moreton Bay, plus the Sunshine Coast.</p>''',
   links=[('asbestos-removal-north-lakes','North Lakes'),('asbestos-removal-redcliffe','Redcliffe'),('asbestos-removal-caboolture','Caboolture'),('asbestos-removal-strathpine','Strathpine'),('asbestos-removal-bray-park','Bray Park'),('asbestos-removal-petrie','Petrie'),('service-areas','All areas')]),
  dict(kind='wide', img='job-17-w-1400', alt='Sunset over Moreton Bay', cap='Home turf: sunset over Moreton Bay.'),
 ],
 faq=[
  ('Is Alliance Building & Hazmat Group a licensed asbestos removalist?','Yes. Alliance Building & Hazmat Group holds WorkSafe QLD asbestos removal licence 2331898 (ABN 52 359 709 869), based in Bray Park QLD 4500. We remove bonded (non-friable) asbestos; friable work is referred to licensed partners. You can check the licence on the WorkSafe Queensland register.'),
  ('Where can I read reviews of Alliance Building & Hazmat Group?','Our reviews are on our Google Business Profile, Alliance Building & Hazmat Group in Bray Park. They come from homeowners, property managers and builders across Greater Brisbane and Moreton Bay.')],
),
# ---------------------------------------------------------------- service areas
dict(
 slug='service-areas',
 title='Asbestos Removal Service Areas SEQ | Alliance',
 desc='Alliance Building & Hazmat Group covers Brisbane, Moreton Bay, Ipswich, Logan and the Redlands for asbestos removal, asbestos testing, emergency make-safe and mould remediation.',
 crumb='Areas we cover', page_type='CollectionPage',
 hero_img='sunset-tape', hero_alt='Roofline at dusk behind orange safety barrier tape', hero_path='nd/img/sunset-tape-1168',
 kick='Brisbane &amp; South East Queensland',
 h1=['Brisbane to', 'the <em>Sunshine Coast.</em>'],
 h1_seo='Areas we cover',
 lede='Greater Brisbane, the City of Moreton Bay and the Sunshine Coast, plus Ipswich, Logan and the Redlands. Our strongest focus is Brisbane’s northside and Moreton Bay, where we’re based.',
 sections=[
  dict(kind='regions', kick='By region', h2='Pick your area.', regions=[
   ('North','Moreton Bay','Strathpine, North Lakes, Redcliffe, Caboolture and surrounds.','asbestos-removal-moreton-bay'),
   ('North coast','Sunshine Coast','Asbestos removal, testing and mould remediation on the Sunshine Coast.','asbestos-removal-sunshine-coast'),
   ('Central','Brisbane','Licensed removal across the city, with the final inspection organised.','asbestos-removal-brisbane'),
   ('West','Ipswich','Ipswich, Goodna, Springfield, Ripley and Rosewood.','asbestos-removal-ipswich'),
   ('South','Logan','Springwood, Woodridge, Browns Plains, Beenleigh and surrounds.','asbestos-removal-logan'),
   ('East','Redlands','Capalaba, Wellington Point, Cleveland, Victoria Point and Redland Bay.','asbestos-removal-redlands')]),
  dict(kind='suburbs', kick='Brisbane suburbs', h2='Right across Brisbane City.', lede='Older Queenslanders and post-war fibro homes, units, rentals, strata and commercial sites. A few of the suburbs we regularly cover:', groups=[
   ('Northside',['Chermside','Aspley','Kedron','Stafford','Everton Park','Mitchelton','Ferny Grove','Nundah','Sandgate','Bracken Ridge','Zillmere','Bald Hills']),
   ('Southside',['Annerley','Moorooka','Salisbury','Coopers Plains','Sunnybank','Mount Gravatt','Holland Park','Acacia Ridge','Rocklea','Calamvale']),
   ('Eastside',['Camp Hill','Carina','Coorparoo','Morningside','Cannon Hill','Bulimba',('Wynnum','asbestos-removal-wynnum'),'Manly','Tingalpa','Wakerley']),
   ('Westside',['Toowong','Indooroopilly','Kenmore','Ashgrove','The Gap','Oxley','Inala','Darra','Jindalee','Corinda'])]),
  dict(kind='split', kick='Disposal', h2='Asbestos waste in Brisbane.', body='''
<p>Brisbane City Council’s resource recovery centres do not accept asbestos or materials containing asbestos. Asbestos waste has to go to a site approved to accept it, so the easiest option is to have your removalist take it away.</p>
<p class="src">Source: <a href="https://www.brisbane.qld.gov.au/about-council/your-brisbane/environment-and-sustainability/recycling/how-to-safely-dispose-asbestos-in-brisbane" rel="noopener">Brisbane City Council, how to safely dispose of asbestos</a>. Checked October 2026.</p>'''),
 ],
 faq=[
  ('Do you have a licensed asbestos removalist for the Sunshine Coast?','Yes. Alliance Building & Hazmat Group, based in Bray Park, holds WorkSafe QLD asbestos removal licence 2331898. We cover Greater Brisbane, Moreton Bay and the Sunshine Coast, with most work on the northside and in Moreton Bay. Send photos through the quote form or call 0403 126 276.'),
  ('Do you cover the Sunshine Coast or Gold Coast?','Yes for the Sunshine Coast: our service area is Greater Brisbane, the City of Moreton Bay and the Sunshine Coast, plus Ipswich, Logan and the Redlands. For the Gold Coast and other jobs further out in South East Queensland, call 0403 126 276 and we’ll tell you straight away whether we can help.'),
  ('Can I take asbestos to a Brisbane City Council tip?','No. Brisbane City Council says its resource recovery centres do not accept asbestos or materials containing asbestos. Have a licensed removalist handle disposal.'),
  ('Do you charge to come out?','We explain whether an inspection is needed and confirm any applicable fees before anything is booked. Photos often let us scope the job without a separate visit.')],
),
# ---------------------------------------------------------------- answers
dict(
 slug='answers',
 title='Asbestos & Mould Guides for Queensland | Alliance',
 desc='Plain-English answers to common asbestos and mould questions in Brisbane and Moreton Bay, from registers to storm damage, linked to official Queensland sources.',
 crumb='Guides', page_type='CollectionPage',
 hero_img='hero-roofstrip-960', hero_alt='Old roof sheeting partly stripped back to the battens',
 kick='Answers',
 h1=['Straight answers', 'on <em>asbestos</em>', 'and mould.'],
 h1_seo='Asbestos and mould guides',
 lede='The questions Queensland homeowners and property managers ask most, answered plainly, with links to official sources.',
 sections=[
  dict(kind='guides', kick='Guides', h2='Start with your question.', guides=[
   ('I drilled or cut into fibro. What now?','Stop, keep people out, don’t vacuum and get it tested. Steps based on QLD government guidance.','drilled-into-fibro','Urgent'),
   ('Is my roof asbestos?','If your Brisbane home was built before 1990, its roof may contain asbestos. Signs to look for, and how to get it tested.','is-my-roof-asbestos','Homeowners'),
   ('How much does asbestos removal cost in Brisbane?','What drives the cost: area, material, access, condition, testing and disposal.','asbestos-removal-cost-brisbane','Homeowners'),
   ('Can I remove asbestos myself in Queensland?','The 10 square metre non-friable limit, homeowner rules and licensing for workplaces, from official Queensland guidance.','can-i-remove-asbestos-myself-queensland','Homeowners'),
   ('Asbestos after a roof leak or storm damage','What to do and not do, insurance paperwork and 24/7 make-safe in Brisbane.','asbestos-roof-leak-storm-damage','Urgent'),
   ('How to tell if it’s mould or asbestos','Two different hazards that can turn up together in water-damaged homes. How to tell them apart.','mould-or-asbestos','Homeowners'),
   ('What is an asbestos register, and who needs one?','Who needs one in Queensland under the WHS Regulation 2011, and what it must include.','what-is-an-asbestos-register','Property managers'),
   ('How often must an asbestos register be reviewed in Queensland?','At least every 5 years with the management plan, when more asbestos is found, or after removal or disturbance.','asbestos-register-review','Property managers'),
   ('What must an asbestos management plan include in Queensland?','The four things WHS Regulation s429 says a plan must cover, who needs one and when to review it.','asbestos-management-plan','Property managers'),
   ('Does a Queensland body corporate need an asbestos register?','Most residential-only bodies corporate aren’t PCBUs, but employees or commercial common areas change that.','body-corporate-asbestos-register','Property managers')]),
  dict(kind='shield'),
  dict(kind='emergency'),
 ],
 faq=[],
),
# ---------------------------------------------------------------- intake
dict(
 slug='intake',
 title='Request an Asbestos Quote | Contact Alliance Brisbane',
 desc='Request a quote for asbestos removal, testing, mould remediation or compliance work in Brisbane and Moreton Bay. Photos welcome. 24/7 emergencies: 0403 126 276.',
 crumb='Get a quote', page_type='ContactPage', intake=True,
 hero_img='story2-containment-1080', hero_alt='Doorway sealed with plastic sheeting for containment',
 kick='Free, no-obligation quote',
 h1=['Tell us', 'about <em>the job.</em>'],
 lede='Five quick steps. A photo gets you the fastest quote. For emergencies, don’t wait for a reply: call 0403 126 276, 24/7.',
 sections=[],
 faq=[],
),
]
