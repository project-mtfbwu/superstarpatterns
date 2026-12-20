import json, sys, re
raw = json.load(open(sys.argv[1], encoding='utf-8'))
E = {
1:(450,'Observe, discover, stay humble, recognize capability, choose first action','Start calm and aware, recognize reality, discover rather than presume; choose the next useful action.','If it is 7:30, I get up, look at today honestly and name my first action.'),
2:(465,'Morning mobility, rehabilitation or activation appropriate to physical condition','Develop and preserve the body, train appropriately; outcomes do not define you.','If it is 7:45, I do my mobility and rehab set, within what my body allows today.'),
3:(510,'Have a normal breakfast and enjoy ordinary personal life, without compulsory productivity','Enjoy ordinary life without compulsive optimization or status performance.','If it is 8:30, I eat breakfast properly, with no work open.'),
4:(540,'Learning, coding, reading, researching, finding existing tools and applying them','Develop knowledge, discern, apply legitimate tools, remain teachable.','If it is 9:00, I open the one thing I am learning and apply it to something real.'),
5:(600,'Build, maintain and develop useful products, preserve what works, remain adaptable','Vishnu preservation/development, Krishna discernment, Superstar clarity and confidence; improve the ecosystem.','If it is 10:00, I open the product I am building and ship one improvement.'),
6:(660,'Create and distribute PGS/OAS/Nilmek content: shoot, edit, publish and broadcast using fast storytelling and face-pop moments','Shankha: communicate value clearly; expressive style without ego.','If it is 11:00, I shoot, edit or publish one piece of content.'),
7:(780,'Eat, laugh, observe, recharge; no mandatory work','Samatva: unhurried, humor, warmth and normal enjoyment.','If it is 1:00, I close the laptop and eat lunch.'),
8:(810,'Direct outreach, sales, honest offers, partnerships, follow-ups, packaging existing abilities, distribution and close','Dharma and karma: truthful, direct, street-smart selling; observe people, respect choice, act firmly without attachment to closed deals.','If it is 1:30, I open my lead list and make the first call or message.'),
9:(960,'Execute, validate successful systems, automate, develop future capability, understand why a plan worked','Payoff: see the result, preserve the mechanism, automate and develop; do not become attached to a single method.','If it is 4:00, I pick one system that worked and automate or improve it.'),
10:(1050,'Have appropriate pre-workout food and enjoy it; no movie stunts or overeating','Preserve health through sensible preparation and ordinary enjoyment.','If it is 5:30, I eat my pre-gym meal and pack my gym bag.'),
11:(1110,'Physical development; train within limits, casual calls/texts during suitable breaks','Strength and discipline without recklessness, respect injury signals.','If it is 6:30, I start today\'s session from my training plan, respecting my knees.'),
12:(1200,'Return, shower, get fresh, dinner, calls, relationships, play or entertainment','Connection and compassion, play, presence; no interactional ROI scorecard.','If I am back from the gym, I shower, eat dinner and call someone.'),
13:(1290,'Logic Pro, Ableton, synths, guitar, filmmaking experiments, creative play','Play with music and art; creative expression rather than proving status.','If it is 9:30, I pick up the guitar or open a project and play.'),
14:(1395,'Brief reflection, tomorrow\'s direction, shutdown','Reflect, detach from outcomes, recover.','If it is 11:15, I answer three questions and put the phone away.'),
15:(None,'Identify why momentum dropped; choose a manageable next action or rest','Distinguish obstacle from exhaustion; adapt the response, take an ethical useful step or rest.','If my energy drops, I ask: is this an obstacle or exhaustion? Then one small step, or rest.'),
16:(None,'Low stimulation: sit quietly, music, coffee, walk, a peaceful hobby, silence or rest without outcome pressure','Return to baseline; preserve peace, enjoy solitude, avoid forced activity.','If I need to reset, I put work aside for 5–20 minutes. No target.'),
}
KIND = {3:'life',7:'life',10:'life',12:'life',13:'life',14:'life',16:'rest',15:'anytime'}
fmname = {f['name']: f['num'] for f in raw['fm']}
modes = []
for m in raw['modes']:
    n = m['num']; start, do, dharma, ifthen = E[n]
    sts = [s.strip() for s in m.get('soundtrack','').split('+')]
    modes.append({'id': 'm%02d' % n, 'num': n, 'name': m['name'], 'when': m['when'], 'start': start,
        'anytime': start is None, 'kind': KIND.get(n, 'work'), 'state': m['state'], 'action': m['action'],
        'do': do, 'dharma': dharma, 'ifthen': ifthen, 'fm': [fmname[s] for s in sts if s in fmname], 'refs': m['refs']})
json.dump({'version': 'V6', 'modes': modes, 'fm': raw['fm']}, open(sys.argv[2],'w',encoding='utf-8'), ensure_ascii=False, separators=(',',':'))
print('ok', [m['fm'] for m in modes])
