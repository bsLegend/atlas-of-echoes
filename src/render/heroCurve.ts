export type Ring = [number,number,number,number,number?];

// Interpolate the spine and both section radii together. Keep hard edges on
// blades, bands and gems by sending those profiles straight to sweep.
export function curve(path:Ring[], steps=4) {
  const rings:Ring[]=[];
  for(let i=0;i<path.length-1;i++) {
    const a=path[Math.max(0,i-1)], b=path[i], c=path[i+1], d=path[Math.min(path.length-1,i+2)];
    for(let j=0;j<steps;j++) {
      const t=j/steps;
      const at=(k:number)=>{
        const start=b[k]??b[3], end=c[k]??c[3];
        const m=(end-(a[k]??a[3]))*.5, n=((d[k]??d[3])-start)*.5;
        return start+t*(m+t*(3*(end-start)-2*m-n+t*(2*(start-end)+m+n)));
      };
      rings.push([at(0),at(1),at(2),Math.max(0,at(3)),Math.max(0,at(4))]);
    }
  }
  rings.push(path[path.length-1]);
  return rings;
}
