const official = 'https://www.mcdonalds.co.id'
export const channels = {
  source: official + '/',
  menu: {label:'Lihat Menu Resmi', href:official+'/menu/'},
  promo: {label:'Cek Promo Terbaru', href:official+'/promo'},
  locations: {label:'Cari Restoran', href:official+'/locations'},
  offer: null
}
const jakarta = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta'})
function calendarDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value+'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value
}
export function validOffer(offer, date = new Date()) {
  if (!offer?.terms?.trim() || !offer.href?.startsWith(official+'/promo') ||
      !calendarDay(offer.start) || !calendarDay(offer.end)) return false
  const day = jakarta.format(date)
  return day >= offer.start && day <= offer.end
}

function posters(prefix, size, expanded, midWidth=680) {
  const base = '/media/'+prefix
  return {
    src:base+'.webp', small:base+'-small.webp', mid:base+'-mid.webp',
    srcset:base+'-mid.webp '+midWidth+'w, '+base+'.webp '+size[0]+'w',
    air:expanded ? base+'-air.webp' : null, size, expanded
  }
}

export const products = {
  burger: {
    name:'Double Melt', label:'Burger', category:'Burger sapi', filter:'Utama', lines:['Double','Melt'],
    detail:'Dua patty sapi, keju leleh, dan acar renyah dalam satu gigitan.',
    alt:'Double Melt dengan dua lapis keju, patty sapi, acar dan selada',
    poster:posters('burger',[1280,966],[421,1160]), glb:'/media/burger.glb',
    camera:{tilt:.115, elevation:.165, padding:1.05, exposure:1.02}
  },
  chicken: {
    name:'Ayam Gulai', label:'Gulai', category:'Ayam berbumbu', filter:'Utama', lines:['Ayam','Gulai'],
    detail:'Tiga potong ayam berselimut saus gulai keemasan.',
    alt:'Tiga potong Ayam Gulai dengan saus keemasan',
    poster:{...posters('gulai',[1280,1024],[1280,1024]),detail:'/media/gulai-detail.webp'},
    glb:'/media/mcd-ayam-gulai-optimized.glb', clip:'Gulai_Separate_Return', openTime:1.56,
    camera:{tilt:-.045, elevation:.36, padding:1.09, exposure:.55}
  },
  cola: {
    name:'Cola Dingin', label:'Cola', category:'Minuman', filter:'Minuman', lines:['Cola','Dingin'],
    detail:'Es batu dan cola dingin untuk teman makanmu.',
    alt:'Segelas cola dengan sedotan dan es batu',
    poster:posters('cola',[424,1160],[609,1160],234), glb:'/media/cola.glb',
    camera:{tilt:-.085, elevation:.18, padding:1.08, exposure:1.02, fixedAngle:true}
  },
  meal: {
    name:'Satu Paket', label:'Paket', category:'Paket Double Melt', filter:'Paket', lines:['Satu','Paket'],
    detail:'Double Melt, kentang goreng, dan cola dingin dalam satu paket.',
    alt:'Double Melt dengan kentang goreng dan segelas cola',
    poster:posters('meal',[1280,960]),
    camera:{tilt:0, elevation:.15, padding:1.08, exposure:1.02, fixedAngle:true}
  },
  fries: {
    name:'Kentang Goreng', label:'Kentang', category:'Menu pendamping', filter:'Pendamping',
    detail:'Renyah di luar, lembut di dalam. Yang satu ini biasanya habis duluan.',
    alt:'Kentang goreng dalam kemasan merah', section:'kentang',
    poster:posters('fries',[1064,1160],[968,1160],587), glb:'/media/fries.glb',
    camera:{tilt:.1, elevation:.13, padding:1.16, exposure:1.02, fixedAngle:true, yaw:.12}
  },
  pie: {
    name:'Hot Apple Pie', label:'Apple Pie', category:'Dessert', filter:'Dessert', section:'apple-pie',
    detail:'Kulit renyah, potongan apel, dan saus kayu manis.',
    alt:'Hot Apple Pie renyah dalam kemasan bermotif apel',
    poster:{...posters('pie',[1280,1024],[1280,1024]),detail:'/media/pie-detail.webp',whole:'/media/pie-whole.webp'},
    glb:'/media/mcd-apple-pie-optimized.glb', clip:'Pie_Serve_Split_Return', openTime:3.37,
    camera:{tilt:-.23, elevation:.7, openElevation:.34, yaw:-.35, openYaw:.08, padding:1.09, exposure:.55}
  }
}
export const slides = ['burger','chicken','cola','meal']
export const choices = ['burger','chicken','fries','cola','pie','meal']
export const mains = ['burger','chicken']

export function productCopy(id, main) {
  if(id!=='meal' || main!=='chicken') return products[id]
  return {...products.meal, category:'Paket Ayam Gulai',
    detail:'Tiga potong ayam gulai, kentang goreng, dan cola dingin.',
    alt:'Ayam Gulai dengan kentang goreng dan segelas cola'}
}
