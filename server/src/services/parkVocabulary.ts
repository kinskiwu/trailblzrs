// Designations are matched in order and the first pattern that fits wins, so
// "National Monument & Preserve" is a monument and "National Historic Trail" a trail.
// Source: the 475 designation strings the NPS /parks endpoint returns.
export const DESIGNATION_GROUPS = [
  { value: 'national-park', label: 'National Parks', pattern: /^national (and state )?parks?\b/i },
  { value: 'national-monument', label: 'National Monuments', pattern: /monument/i },
  { value: 'river-trail', label: 'Rivers, Trails and Parkways', pattern: /river|trail|parkway/i },
  { value: 'memorial-battlefield', label: 'Memorials and Battlefields', pattern: /memorial|battlefield|military|cemetery/i },
  { value: 'historic', label: 'Historic Sites and Parks', pattern: /historic|heritage/i },
  { value: 'shore-recreation', label: 'Shores, Preserves and Recreation Areas', pattern: /seashore|lakeshore|recreation|preserve|reserve/i },
  { value: 'other', label: 'Other', pattern: /(?:)/ },
] as const; // prettier-ignore

// Topic names come from the NPS /topics endpoint.
export const SCENERY_GROUPS = [
  { value: 'coast', label: 'Coast', topics: ['Coasts, Islands and Atolls', 'Oceans', 'Estuaries and Mangroves'] },
  { value: 'lakes', label: 'Lakes', topics: ['Lakes'] },
  { value: 'rivers', label: 'Rivers and waterfalls', topics: ['River and Riparian', 'Waterfalls'] },
  { value: 'mountains', label: 'Mountains and glaciers', topics: ['Mountains', 'Glaciers'] },
  { value: 'canyons', label: 'Canyons and rock formations', topics: ['Canyons and Canyonlands', 'Rock Landscapes and Features'] },
  { value: 'forests', label: 'Forests', topics: ['Forests and Woodlands'] },
  { value: 'caves', label: 'Caves', topics: ['Caves, Caverns and Karst'] },
  { value: 'volcanoes', label: 'Volcanoes and geothermal', topics: ['Volcanoes', 'Geothermal'] },
  { value: 'night-sky', label: 'Night sky', topics: ['Night Sky'] },
] as const; // prettier-ignore

export const STATES = [
  ['AL', 'Alabama'], ['AK', 'Alaska'], ['AS', 'American Samoa'], ['AZ', 'Arizona'],
  ['AR', 'Arkansas'], ['CA', 'California'], ['CO', 'Colorado'], ['CT', 'Connecticut'],
  ['DE', 'Delaware'], ['DC', 'District of Columbia'], ['FL', 'Florida'], ['GA', 'Georgia'],
  ['GU', 'Guam'], ['HI', 'Hawaii'], ['ID', 'Idaho'], ['IL', 'Illinois'], ['IN', 'Indiana'],
  ['IA', 'Iowa'], ['KS', 'Kansas'], ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'],
  ['MD', 'Maryland'], ['MA', 'Massachusetts'], ['MI', 'Michigan'], ['MN', 'Minnesota'],
  ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'],
  ['NV', 'Nevada'], ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'],
  ['NY', 'New York'], ['NC', 'North Carolina'], ['ND', 'North Dakota'],
  ['MP', 'Northern Mariana Islands'], ['OH', 'Ohio'], ['OK', 'Oklahoma'], ['OR', 'Oregon'],
  ['PA', 'Pennsylvania'], ['PR', 'Puerto Rico'], ['RI', 'Rhode Island'],
  ['SC', 'South Carolina'], ['SD', 'South Dakota'], ['TN', 'Tennessee'], ['TX', 'Texas'],
  ['UT', 'Utah'], ['VT', 'Vermont'], ['VI', 'U.S. Virgin Islands'], ['VA', 'Virginia'],
  ['WA', 'Washington'], ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming'],
] as const; // prettier-ignore

export const FILTER_CAPS = { state: 10, act: 8, scene: 5 } as const;

export const MAX_ACTIVITY_LENGTH = 80;
export const FREE_ENTRANCE_LABEL = 'No entrance fee';

export const PET_YES_SHARE = 0.5;
export const PET_MIN_ENTRIES = 5;
export const WINTER_MIN_SHARE = 0.5;
// A share over fewer entries is noise: one winter entry out of one is 100%.
export const WINTER_MIN_ENTRIES = 3;
export const SNOW_ACTIVITIES = [
  'Snowshoeing',
  'Skiing',
  'Cross-Country Skiing',
  'Downhill Skiing',
  'Snowmobiling',
  'Snow Play',
] as const;
export const CAMP_VALUES = ['any', 'rv'] as const;
