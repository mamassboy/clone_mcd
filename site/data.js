const official = 'https://www.mcdonalds.co.id'
export const channels = {
  source: official + '/',
  checked: '2026-12-30',
  menu: {label:'Lihat menu resmi', href:official+'/menu/'},
  promo: {label:'Cek promo terbaru', href:official+'/promo'},
  locations: {label:'Cari restoran', href:official+'/locations'},
  offer: {
    label:'Lihat ketentuan misi',
    href:official+'/promo/misi-akhir-tahun-mcd',
    start:'2026-12-01', end:'2026-12-31',
    terms:'Misi Akhir Tahun McD berlangsung 1–31 Desember 2026. Buka satu stiker setiap hari di aplikasi McDonald’s dan selesaikan misinya untuk mengumpulkan XP.'
  }
}
export function validOffer(offer, date = new Date()) {
  if (!offer?.terms || !offer.href || !offer.end || !offer.start) return false
  const day = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta'}).format(date)
  return day >= offer.start && day <= offer.end
}
export const products = {
  burger: {
    label:'Burger', category:'Burger sapi', lines:['Double','Melt'],
    detail:'Dua patty sapi, dua lapis keju leleh, dan acar renyah di antara roti bertabur wijen.',
    alt:'Double Melt dengan dua lapis keju, patty sapi, acar dan selada',
    action:['Buka lapisan','Satukan burger']
  },
  chicken: {
    label:'Ayam', category:'Ayam goreng', lines:['Ayam','Krispi'],
    detail:'Dua potong ayam berbalut tepung keemasan. Renyah sampai gigitan terakhir.',
    alt:'Paha bawah dan paha atas ayam goreng berbalut tepung keemasan',
    action:['Pisahkan ayam','Satukan ayam']
  },
  cola: {
    label:'Cola', category:'Minuman', lines:['Cola','Dingin'],
    detail:'Segelas cola dingin dan es batu untuk jeda segar di antara dua gigitan.',
    alt:'Segelas cola dengan sedotan dan es batu',action:['Angkat es','Masukkan es']
  },
  meal: {
    label:'Paket',category:'Paket Double Melt',lines:['Satu','Paket'],
    detail:'Double Melt, kentang goreng, dan cola dingin dalam satu paket.',
    alt:'Double Melt dengan kentang goreng dan segelas cola', action:['Buka paket','Satukan paket']
  },
  fries: {
    label:'Kentang',category:'Menu pendamping',lines:['Kentang','dulu?'],
    detail:'Renyah di luar, lembut di dalam. Yang satu ini biasanya habis duluan.',
    alt:'Kentang goreng dalam kemasan merah',action:['Terbangkan kentang','Masukkan lagi']
  }
}
export const slides = ['burger','chicken','cola','meal']
export const choices = ['burger','chicken','fries','cola']
export function productCopy(id, main) {
  if(id!=='meal' || main!=='chicken') return products[id]
  return {...products.meal,category:'Paket Ayam Krispi',
    detail:'Dua potong ayam krispi, kentang goreng, dan cola dingin dalam satu paket.',
    alt:'Ayam krispi dengan kentang goreng dan segelas cola'}
}
