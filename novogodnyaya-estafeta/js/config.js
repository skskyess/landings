window.RELAY_CONFIG = {
  assets: new URL('img/', document.baseURI).href,

  api: 'demo-api',
  timezone: '+05:00',   
  startTime: '10:00:00', 
  endTime: '23:59:59',   
  topCount: 15,
  ratingCacheMs: 5 * 60 * 1000,

  road: {
    cropStart: 4,
    cropEnd: 4,
    stops: [15.8, 38.7, 61.3, 84.2],
    finished: 'road-finish.png', 
  },

  decorSets: {
    leaves: {
      top:    'leaf-1.png',  
      bottom: 'leaf-2.png', 
      check:  'leaf-3.png',  
      card:   'leaf-4.png',  
      note:   'leaf-1.png',  
    },
    snow: {
      top:    'snow-1.png',
      bottom: 'snow-2.png',
      check:  'snow-1.png',
      card:   'snow-2.png',
      note:   'snow-1.png',
    },
  },

   stages: [
    {
      api: ['777'],
      from: '2026-11-02',
      to: '2026-11-18',
      color: '#369066',
      decor: 'leaves',
      road: 'road-1.png',
      report: '#',
    },
    {
      api: ['Лото 5/36'],
      from: '2026-11-19',
      to: '2026-12-05',
      color: '#BE6983',
      decor: 'leaves',
      road: 'road-2.png',
      report: '#',
    },
    {
      api: ['6/49'],
      from: '2026-12-06',
      to: '2026-12-22',
      color: '#4098D3',
      decor: 'snow',
      road: 'road-3.png',
      report: '#',
    },
    {
      api: ['4/20'],
      from: '2026-12-23',
      to: '2027-01-08',
      color: '#097DB8',
      decor: 'snow',
      road: 'road-4.png',
      report: '#',
    },
  ],

  map: {
    script: 'https://api-maps.yandex.ru/2.1/?lang=ru-RU',
    points: 'demo-api/points',
    star: 'img/star6.png',
    center: [48.200217, 66.716842],
    zoom: 5,
  },
};