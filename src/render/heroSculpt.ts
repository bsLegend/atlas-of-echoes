import { sculpt, type Point } from './monsterSculpt';
import { curve, type Ring } from './heroCurve';

export function heroSculpt() {
  const {joint,parts,sweep,panel}=sculpt(true);
  const flow=(color:number,rings:Ring[],flat=false)=>sweep(color,curve(rings),flat?28:12,flat);
  const seam=(color:number,r:number,...points:Point[])=>{
    const path:Ring[]=points.map(p=>[...p,r]);
    sweep(color,points.length>8?path:curve(path,3),r<.4?7:10);
  };
  function stud(c:number,x:number,y:number,z:number,r:number,d=r) {
    sweep(c,curve([[x,y-r,z,0],[x,y-r*.68,z,r*.78,d*.78],[x,y,z,r,d],[x,y+r*.68,z,r*.78,d*.78],[x,y+r,z,0]],2),14,true);
  }
  // Loft a gridded surface with shared normals. u runs across, t down.
  function surface(color:number,cols:number,rows:number,point:(u:number,t:number)=>Point) {
    const part=parts[parts.length-1], [x,y,z]=part.pivot;
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++) {
      const [a,b,c]=point(j*2/cols-1,i/rows);
      const k=part.colors.length;
      part.xyz.push(a-x,b-y,c-z);
      part.colors.push(color);
      if(i&&j) part.indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1);
    }
  }
  return {joint,parts,sweep,panel,flow,seam,stud,surface};
}
