import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {channels,productCopy,products,slides,validOffer} from '../site/data.js'

test('Pilihan paket memperbarui nama, deskripsi dan teks alternatif tanpa mengubah produk awal',()=>{
  const burger=productCopy('meal','burger')
  const chicken=productCopy('meal','chicken')
  for(const field of ['category','detail','alt']){
    assert.match(chicken[field],/ayam/i)
    assert.match(burger[field],/Double Melt/)
  }
  assert.deepEqual(productCopy('meal'),burger)
  assert.equal(channels.menu.href,'https://www.mcdonalds.co.id/menu/')
})

test('Promo mengikuti batas hari WIB dan mengabaikan penawaran tanpa syarat',()=>{
  const offer={start:'2026-12-01',end:'2026-12-31',terms:'Syarat',href:channels.promo.href}
  const check=(time,value=offer)=>validOffer(value,new Date(time))
  assert.equal(check('2026-11-30T16:59:59Z'),false)
  assert.equal(check('2026-11-30T17:00:00Z'),true)
  assert.equal(check('2026-12-31T16:59:59Z'),true)
  assert.equal(check('2026-12-31T17:00:00Z'),false)
  assert.equal(check('2026-12-15T00:00:00Z',null),false)
  assert.equal(check('2026-12-15T00:00:00Z',{...offer,terms:''}),false)
})

test('Semua produk memiliki poster dan label untuk kedua pose',()=>{
  for(const id of [...slides,'fries']){
    const {alt,action}=products[id]
    assert.ok(alt)
    assert.equal(new Set(action).size,2)
    for(const variant of ['','-small','-mid','-air']){
      if(id==='meal' && variant==='-air') continue // Paket terbuka memakai tiga poster.
      const file='site/media/'+id+variant+'.webp'
      assert.ok(existsSync(file),file)
    }
  }
})

function nodes(id){
  const data=readFileSync('site/media/'+id+'.glb')
  assert.equal(data.toString('ascii',0,4),'glTF')
  assert.equal(data.readUInt32LE(8),data.length)
  const model=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
  assert.ok(model.extensionsRequired.includes('EXT_meshopt_compression'))
  return model.nodes
}

test('Metadata gerak GLB lengkap dan wadah tidak ikut diangkat',()=>{
  const burger=nodes('burger'),fries=nodes('fries'),cola=nodes('cola')
  assert.equal(burger.filter(n=>Number.isFinite(n.extras?.explodeY)).length,11)
  const movable=(list,prefix,fields)=>list.filter(n=>n.name.startsWith(prefix)
    && fields.every(key=>Number.isFinite(n.extras?.[key]))).length
  assert.equal(movable(fries,'Fries_Stick_',['lift','lean','delay']),40)
  assert.equal(movable(cola,'Cola_Ice_',['lift','travelX','spin']),8)
  assert.equal(movable(cola,'Cola_Straw',['lift']),1)
  assert.equal(movable(nodes('chicken'),'Chicken_Crumb_',['travelX','travelY','travelZ','spin']),18)
  for(const name of ['Fries_Carton','Cola_Glass','Cola_Drink']){
    const node=[...fries,...cola].find(n=>n.name===name)
    assert.equal(node.extras?.lift,undefined)
  }
})
