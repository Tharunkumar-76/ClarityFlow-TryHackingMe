import type { Files } from './builder'

const encode = new TextEncoder()
function crc32(bytes:Uint8Array) {
  let crc = -1
  for (const byte of bytes) {
    crc ^= byte
    for (let bit=0; bit<8; bit++) crc=(crc>>>1)^((crc&1)?0xedb88320:0)
  }
  return (crc^-1)>>>0
}

export function projectZip(sourceFiles:Files, standalone?:string) {
  const files=standalone===undefined?sourceFiles:{
    ...Object.fromEntries(Object.entries(sourceFiles).map(([path,text])=>['source/'+path,text])),
    'README.md':sourceFiles['README.md']??'Open index.html to run the application.',
    'DESIGN.md':sourceFiles['DESIGN.md']??'',
    'index.html':standalone,
    'preview/standalone.html':standalone
  }
  const parts:Uint8Array<ArrayBuffer>[]=[]
  const directory:Uint8Array<ArrayBuffer>[]=[]
  let offset=0
  for(const [path,source] of Object.entries(files)){
    const name=encode.encode(path), data=encode.encode(source), checksum=crc32(data)
    const local=new Uint8Array(30), central=new Uint8Array(46)
    const l=new DataView(local.buffer), c=new DataView(central.buffer)
    l.setUint32(0,0x04034b50,true); c.setUint32(0,0x02014b50,true)
    l.setUint16(4,20,true); c.setUint16(4,20,true); c.setUint16(6,20,true)
    l.setUint16(6,0x800,true); c.setUint16(8,0x800,true)
    l.setUint32(14,checksum,true); c.setUint32(16,checksum,true)
    l.setUint32(18,data.length,true); l.setUint32(22,data.length,true)
    c.setUint32(20,data.length,true); c.setUint32(24,data.length,true)
    l.setUint16(26,name.length,true); c.setUint16(28,name.length,true)
    c.setUint32(42,offset,true)
    parts.push(local,name,data); directory.push(central,name)
    offset+=local.length+name.length+data.length
  }
  const end=new Uint8Array(22), view=new DataView(end.buffer)
  view.setUint32(0,0x06054b50,true)
  view.setUint16(8,directory.length/2,true); view.setUint16(10,directory.length/2,true)
  view.setUint32(12,directory.reduce((sum,part)=>sum+part.length,0),true)
  view.setUint32(16,offset,true)
  return new Blob([...parts,...directory,end],{type:'application/zip'})
}
