import type { Game, League } from '../domain/pickup.types';
import { participants } from '../domain/scorebook/box-score';
import { readAppearance } from './appearance';

export async function captureComposition(db: D1Database, league: League, game: Game) {
  const ids = participants(game.teams, game.changes).flat();
  const rows = await db
    .prepare("SELECT player,appearance FROM members WHERE status!='pending'")
    .all<{ player: number; appearance: string | null }>();
  const styles = new Map(rows.results.map((r) => [r.player, r.appearance]));
  game.composition = {};
  for (const id of ids) {
    const p = league.players.find((p) => p.id === id);
    if (p)
      game.composition[id] = {
        positions: [...p.positions],
        playstyle: readAppearance(id, styles.get(id)).playstyle,
      };
  }
}
