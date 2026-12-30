// Positions are real: metres from State & Madison, y up, z south.
export const stops = [
  { t: ['Transit'], id: 'CTA-0114', h: 'Every train on time', p: 'ctOS schedules the L, the bridges and the signals as one system. The cyan traces below are trains on the real Loop tracks.',
    cam: [-900, 330, -980, -330, 0, -190], flags: [['Merchandise Mart', -602, 85, -556, 1], ['City Hall', -323, 62, -36], ['Bridge control', -470, 14, -395], ['Bridge control', -310, 14, -425, 1], ['L platform', -499, 16, -575]] },
  { t: ['Power'], id: 'GRID-0227', h: 'Load balanced by the block', p: 'Demand is forecast street by street and rerouted before a transformer notices. A blackout is now a setting.',
    cam: [-1500, 340, 1010, -860, 30, 420], flags: [['Union Station', -1027, 42, 535, 1], ['Substation', -780, 40, 720], ['Ogilvie', -1028, 60, 116, 1], ['Transformer', -1180, 30, 380]] },
  { t: ['Safety'], id: 'CPD-0193', h: 'Fast response', p: 'Cameras, call boxes and dispatch share one map. Response starts when the pattern does, not when the phone rings.',
    cam: [330, 430, 10, 90, 70, -650], flags: [['Fire Dept.', -175, 80, -790], ['Tribune Tower', 365, 145, -775, 1], ['Marina City', -94, 184, -496, 1], ['Trump Tower', 125, 425, -595, 1], ['Camera 0193', 215, 20, -470], ['Hospital', 581, 110, -1412]] },
  { t: ['Signal'], id: 'MAST-0442', h: 'One city, always listening', p: 'Phones, vehicles and buildings report in through a single mast network. If it has power, it has a voice.',
    cam: [-215, 610, 1180, -640, 400, 470], flags: [['ctOS relay', -674, 527, 533], ['ctOS relay', -650, 527, 533, 1], ['Board of Trade', -329, 190, 687, 1]] },
]
export const topics = [
  { t: 'Traffic', no: 'Traffic congestion hinders businesses and affects your personal life.', yes: 'ctOS clears the road before you know you are leaving.',
    m: [['Average commute time', 45, 18, 'mins.'], ['Delayed trains', 5, .3, '%']] },
  { t: 'Crime', no: 'Police arrive after the fact. By then you are already a statistic.', yes: 'ctOS flags the people involved before anything happens.',
    m: [['Average response time', 11, 2, 'mins.'], ['Predicted incidents', 0, 87, '%']] },
  { t: 'Health', no: 'Your doctor knows you for ten minutes a year.', yes: 'ctOS has your records, your purchases and your pulse. It never forgets an appointment.',
    m: [['Average clinic wait', 52, 6, 'mins.'], ['Records on file', 31, 100, '%']] },
  { t: 'Energy', no: 'One overloaded transformer can leave a whole district in the dark.', yes: 'ctOS decides which lights stay on.',
    m: [['Outage length', 94, 4, 'mins.'], ['Homes metered live', 8, 99, '%']] },
]
export const cams = { hero: [-250, 640, 1190, -330, 10, -90], heroEnd: [-420, 520, 760, -420, 20, -330], night: [820, 430, 980, -170, 90, -210], nightEnd: [260, 640, 1420, -200, 40, -260], top: [-60, 2350, 260, -60, 0, -60] }
