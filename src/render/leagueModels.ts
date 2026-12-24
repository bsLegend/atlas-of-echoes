import { tarotNode } from './tarotNode';
import { magician, cavalier, sunRay, tarotCard } from './arcanaModels';
import { buildArcanaChest } from './arcanaChest';
import { buildMirage, buildDjinn } from './mirage';
import { buildAfterlight, buildBreach } from './leagueSpirits';
import { buildDelirium, buildOverrealm } from './leaguePortals';
import { buildAbyss, buildAbyssPit, buildClock, buildLegion, buildRitual } from './leagueRelics';
import { buildBuriedFlag, buildCharge, buildChest, buildExpedition, buildRemnant, buildRunicMarker } from './leagueExpedition';
import { buildTruck, buildVaultCase } from './leagueConvoy';
import { leagueSizes } from './leagueArt';

const builders = {
  topHat:magician, cavalier, sunRay, chargeRay:()=>sunRay(true), tarot:tarotCard, tarotNode,
  mirage:buildMirage, djinn:buildDjinn,
  breach:buildBreach, abyss:buildAbyss, ritual:buildRitual, legion:buildLegion,
  expedition:buildExpedition, afterlight:buildAfterlight, overrealm:buildOverrealm,
  delirium:buildDelirium, outlaw:buildTruck,
  clock:buildClock, pit:buildAbyssPit, hoard:()=>buildChest(true), vault:buildVaultCase,
  charge:buildCharge, remnant:buildRemnant, runic:buildRunicMarker,
  digSite:buildBuriedFlag, cache:()=>buildChest(false),
  arcanaChest0:()=>buildArcanaChest(0),
  arcanaChest1:()=>buildArcanaChest(1),
  arcanaChest2:()=>buildArcanaChest(2),
  arcanaChest3:()=>buildArcanaChest(3),
  arcanaChest4:()=>buildArcanaChest(4),
  arcanaChest5:()=>buildArcanaChest(5)
};

export type LeagueModel = keyof typeof builders;
export const modelSizes:Record<LeagueModel,number> = {
  ...leagueSizes, topHat:100, cavalier:100, sunRay:100, chargeRay:100, tarot:100, tarotNode:100, clock:64, pit:100, hoard:94, vault:82,
  charge:85, remnant:92, runic:87, digSite:82, cache:83,
  arcanaChest0:100, arcanaChest1:100, arcanaChest2:100, arcanaChest3:100, arcanaChest4:100, arcanaChest5:100
};

export function buildLeagueModel(id: LeagueModel) {
  return builders[id]();
}
