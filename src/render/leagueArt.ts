export const leagueSizes = {
  breach: 97, abyss: 96, ritual: 110, legion: 108, afterlight: 101,
  overrealm: 108, expedition: 106, delirium: 106, outlaw: 108
};

export type LeagueArt = keyof typeof leagueSizes;
const images = new Map<string, HTMLImageElement>();

export function leagueImage(id: LeagueArt, kind: 'badge' | 'prop') {
  const url = './assets/leagues/' + id + '-' + kind + '.png';
  let image = images.get(url);
  if (!image) {
    image = new Image();
    image.src = url;
    images.set(url, image);
  }
  return image;
}

export function drawLeagueBadge(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, size: number) {
  if (!Object.hasOwn(leagueSizes, id)) return false;
  const image = leagueImage(id as LeagueArt, 'badge');
  if (!image.naturalWidth) return false;
  ctx.drawImage(image, x - size/2, y - size/2, size, size);
  return true;
}

export function leagueBadgeHtml(id: string, fallback = '') {
  return Object.hasOwn(leagueSizes, id)
    ? '<img class="inline-block align-middle" width="17" height="17" alt="" src="./assets/leagues/' + id + '-badge.png">'
    : fallback;
}

export function drawLeagueProp(ctx: CanvasRenderingContext2D, id: LeagueArt, x: number, y: number, size = leagueSizes[id]) {
  const image = leagueImage(id, 'prop');
  if (image.naturalWidth) ctx.drawImage(image, x - size/2, y - size*0.78, size, size);
}
