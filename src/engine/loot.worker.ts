import { rollDrop, type DropInput } from './dropRoll';

self.onmessage = ({ data: { id, input } }: MessageEvent<{ id:number; input:DropInput[] }>) => {
  self.postMessage({ id, output:input.map(rollDrop) });
};
