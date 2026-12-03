// The Lantern Cup: a 5-round championship across all five circuits. One job: the
// points table — who scored what each round, and who leads going into the next one.
import { CARS, CUP_POINTS, RIVALS, TRACKS } from './config.js';

/** The eight cup entrants, in grid order: the player first, then the seven rivals. */
export function cupEntrants(playerName) {
  return [playerName, ...RIVALS.map((r) => r.name)];
}

/** A fresh cup: round 0 of 5, every entrant on 0 points. */
export function createCup(playerName) {
  return {
    playerName,
    round: 0,
    points: cupEntrants(playerName).map((name) => ({ name, pts: 0, isPlayer: name === playerName })),
  };
}

/** The circuit index of the cup's next round (rounds run the circuits in order). */
export function cupRoundTrack(cup) {
  return cup.round % TRACKS.length;
}

/**
 * Score one finished round: `finishOrder` is the entrant names in finishing order
 * (position 1 first). Points follow CUP_POINTS; returns the player's points.
 */
export function recordCupRound(cup, finishOrder) {
  finishOrder.forEach((name, i) => {
    const row = cup.points.find((p) => p.name === name);
    if (row) row.pts += CUP_POINTS[Math.min(i, CUP_POINTS.length - 1)] ?? 1;
  });
  cup.round += 1;
  const playerRow = cup.points.find((p) => p.isPlayer);
  return playerRow ? playerRow.pts : 0;
}

/** Standings, best first (ties keep grid order). */
export function cupStandings(cup) {
  return cup.points.slice().sort((a, b) => b.pts - a.pts);
}

/** The player's current cup position (1-based), or 0 when the cup is over. */
export function cupPlayerPosition(cup) {
  const order = cupStandings(cup);
  return order.findIndex((p) => p.isPlayer) + 1;
}

/** True once all five rounds are scored. */
export function cupFinished(cup) {
  return cup.round >= TRACKS.length;
}

/** The cup champion's name, once the cup is finished. */
export function cupChampion(cup) {
  return cupFinished(cup) ? cupStandings(cup)[0].name : null;
}

/** The player's car name, for the cup table's player row. */
export function playerCarName(carIndex) {
  return CARS[carIndex % CARS.length].name;
}
