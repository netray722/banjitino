import type { League } from '../pickup.types';
import { participants } from '../scorebook/box-score';
import { GOALS } from './card';
import type { CardLedger, Progress, SeasonGrants, SeasonProgress } from './card.types';

// Only completed Season Nights belong to this calculation. Career nights use
// the existing directory, which also counts Open Nights and game appearances.
export function cardHistory(league: League) {
  // League order puts the active season last, or the latest closed season during a break.
  // Historical imports can have newer IDs than the active season.
  const currentId = league.seasons.at(-1)?.id;
  const seasons = league.seasons.map((s) => {
    const nights = league.nights
      .filter((n) => n.closed && n.season === s.id)
      .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
    const pairs = new Set<string>();
    const players = new Map<
      number,
      { attended: number; last: number; streak: number; best: number; teammates: Set<number> }
    >();
    function row(id: number) {
      let data = players.get(id);
      if (!data) {
        data = { attended: 0, last: -2, streak: 0, best: 0, teammates: new Set() };
        players.set(id, data);
      }
      return data;
    }
    let checkIns = 0,
      games = 0;
    nights.forEach((night, index) => {
      for (const id of new Set(night.attendance)) {
        const p = row(id);
        p.attended++;
        p.streak = p.last === index - 1 ? p.streak + 1 : 1;
        p.best = Math.max(p.best, p.streak);
        p.last = index;
        checkIns++;
      }
      for (const game of night.games) {
        games++;
        const teams = game.roster
          ? game.roster.starters.map((team, i) => team.concat(game.roster!.subs[i]))
          : participants(game.teams, game.changes);
        for (const team of teams)
          for (const id of team)
            for (const other of team) {
              if (id >= other) continue;
              row(id).teammates.add(other);
              row(other).teammates.add(id);
              pairs.add(id + '-' + other);
            }
      }
    });
    return {
      players,
      info: {
        id: s.id,
        name: s.name,
        total: nights.length,
        ended: !!s.end,
        checkIns,
        games,
        pairs: pairs.size,
      },
    };
  });
  return (player: number, ledger: CardLedger): Progress => {
    const grants = { ...ledger.seasons };
    let season: SeasonProgress | undefined;
    for (const { players, info } of seasons) {
      const p = players.get(player);
      if (!p && info.id !== currentId) continue;
      const stats = {
        ...info,
        attended: p?.attended ?? 0,
        best: p?.best ?? 0,
        streak: p && p.last === info.total - 1 ? p.streak : 0,
        teammates: p?.teammates.size ?? 0,
      };
      if (info.id === currentId) season = stats;
      const prior = grants[info.id];
      const earned = new Set(prior?.earned);
      for (const [key, , metric, target] of GOALS) {
        const community = metric !== 'best' && metric !== 'teammates';
        if (stats[metric] >= target && (!community || stats.attended)) earned.add(key);
      }
      const grant: SeasonGrants = {
        ...prior,
        name: prior?.name ?? info.name,
        nights: Math.max(prior?.nights ?? 0, stats.attended),
        earned: [...earned],
      };
      if (info.ended && info.total > 0 && stats.attended === info.total) grant.perfect = true;
      if (grant.nights || earned.size) grants[info.id] = grant;
    }
    ledger.seasons = grants;
    const picked = ledger.picked ?? [];
    const choices = Object.values(grants).reduce((n, g) => n + g.earned.length, 0) - picked.length;
    return { nights: 0, season, grants, picked, choices };
  };
}
