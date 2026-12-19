import { calculateDamage, type DamageInput } from './damageJobs';

self.onmessage = ({ data: { id, input } }: MessageEvent<{ id:number; input:DamageInput }>) => {
  self.postMessage({ id, output:calculateDamage(input) });
};
