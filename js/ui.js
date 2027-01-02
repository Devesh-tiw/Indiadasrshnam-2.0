export const $ = (selector) => document.querySelector(selector)
export const icon = (name) => `<svg aria-hidden="true"><use href="./vendor/icons.svg#${name}"/></svg>`
export const money = (n) => '₹' + n.toLocaleString('en-IN')
export const price = (site) =>
  site.stays?.length ? Math.min(...site.stays.map((s) => s.price)) : Infinity
export const photo = (site) => './public' + site.image
export const categories = {
  all: ['All', 'compass'],
  ghat: ['Ghats', 'map-pin'],
  mountain: ['Hills', 'mountain'],
  spiritual: ['Spiritual', 'church'],
  heritage: ['Heritage', 'landmark'],
  trek: ['Treks', 'footprints'],
  wildlife: ['Nature', 'trees'],
  water: ['Water', 'compass'],
  sight: ['Sights', 'map-pin'],
}
const names = [
  'Ayodhya',
  'Varanasi',
  'Prayagraj',
  'Mathura',
  'Naimisharanya',
  'Bodh Gaya',
  'Puri',
  'Dwarka',
  'Somnath',
  'Rameswaram',
  'Guwahati',
  'Amritsar',
  'Katra',
  'Nashik',
  'Kedarnath',
  'Badrinath',
  'Yamunotri',
  'Gangotri',
  'Ujjain',
  'Omkareshwar',
  'Tirupati',
  'Chidambaram',
  'Manali',
  'Shimla',
  'Rishikesh',
  'Munnar',
  'Ooty',
  'Triund',
  'Valley of Flowers',
  'Hampi',
  'Jodhpur',
  'Thanjavur',
  'Nalanda',
  'Jim Corbett',
  'Wayanad',
]
const ids = [
  110, 105, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 103, 104, 101, 102, 106, 107, 61,
  1, 201, 202, 203, 204, 205, 301, 302, 401, 402, 6, 403, 501, 502,
]
export const place = (site) => names[ids.indexOf(site.id)] || site.title
let timer
export function notify(text) {
  clearTimeout(timer)
  $('#notice').textContent = text
  timer = setTimeout(() => ($('#notice').textContent = ''), 3200)
}
export const reduced = matchMedia('(prefers-reduced-motion: reduce)')
export function locate() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject()
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve([coords.latitude, coords.longitude]),
      reject,
      { timeout: 10000, maximumAge: 60000 },
    )
  })
}
