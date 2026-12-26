const fs=require("fs"), T=require(process.cwd()+'/demo3d/vendor/three.min.js'),assert=require('node:assert/strict')
eval(fs.readFileSync('demo3d/dog.js','utf8'))
const cars=Array.from({length:5},(_,i)=>createDog(T,0xE0573F+i, 'robot_'+(i+1)))
const dog=cars[0], near=dog.levels[0].object;
const find=name=>dog.getObjectByName(name), light=key=>find('Locker '+key+' status').material.color.getHexString()
const pose=()=>JSON.stringify(near.children.map(q=>[q.position.toArray(),q.quaternion.toArray()]))
for(const [count,onlyB,expected] of [[2,false,3],[1,true,2],[1,false,1],[true,false,1],[0,true,0],[false,false,0]]) {
 dog.userData.animate(3,1.5,count,'MOVING',6,onlyB)
 const got=Number(light('A')==='ffb22b') + 2*Number(light('B')==='ffb22b')
 assert.equal(got,expected)
}
assert.equal(cars[1].getObjectByName('Locker A status').material.color.getHexString(),'628197')
assert.equal(find('Seven-inch pneumatic tyres').geometry,cars[1].getObjectByName('Seven-inch pneumatic tyres').geometry)
dog.userData.animate(3,1,2,'MOVING',6)
const p=pose()
for(let i=0;i<1000;i++) {
 dog.userData.animate(i,.4+i%27/10,i%3,['IDLE','CHARGING','MOVING','FAULT','OFFLINE','RECOVERY'][i%6], i*4.12)
 for(const leg of ['Front','Rear'])for(const side of ['right','left']) {
  const joint=n=>find(leg+' '+side+' '+n).position
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  assert(Math.abs(dist(joint('hip'),joint('knee'))-.211)<1e-8)
  assert(Math.abs(dist(joint('wheel'),joint('knee'))-.217)<1e-8)
  assert(Math.abs(joint('wheel').y-.0889)<1e-8)
  assert(joint('knee').x<joint('hip').x)
 }
}
dog.userData.animate(3,1,2,'MOVING',6)
assert.equal(pose(),p)
dog.userData.animate(0,0,0,'IDLE',0)
dog.updateMatrixWorld()
for(const show of [true,false]){
 dog.userData.setCaseVisible(show)
 const box=new T.Box3()
 near.traverseVisible(m=>{if(m.isMesh)box.expandByObject(m,true)})
 const dims=box.getSize(new T.Vector3()).toArray()
 console.log({show,dims})
 assert(Math.abs(dims[1]-(show?.70:.50))<.005)
 assert(Math.abs(dims[2]-.43)<.002)
 assert(Math.abs(dims[0]-.70)<.005)
 assert(Math.abs(box.min.y)<.0005)
}
console.log('5 independent units, 1000 poses, replay, hub contact and bin masks OK')
