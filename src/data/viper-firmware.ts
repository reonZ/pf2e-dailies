import { createDaily, DailyRowSelect, DailyRowSelectOptionValue } from "daily";
import { CharacterPF2e, ConsumablePF2e, R, SYSTEM, ZeroToTen } from "foundry-helpers";
import { utils } from "utils";

const viperFirmware = createDaily({
    key: "viper-firmware",
    items: [
        {
            slug: "class", // Technomancer
            uuid: SYSTEM.itemUuid(
                "Compendium.sf2e-anachronism.classes.Item.hqRClk6ZQpjENv2C",
                "Compendium.sf2e.classes.Item.hqRClk6ZQpjENv2C",
            ),
            required: true,
        },
        {
            slug: "viper", // Viper
            uuid: SYSTEM.itemUuid(
                "Compendium.sf2e-anachronism.class-features.Item.KWVSfZLZIW4zCW7K",
                "Compendium.sf2e.class-features.Item.KWVSfZLZIW4zCW7K",
            ),
            required: true,
        },
    ],
    rows: (actor) => {
        const collections = actor.spellcasting.collections.filter(({ entry, size }) => {
            if (size === 0 || (entry.tradition ?? "arcane") !== "arcane") return false;
            if (entry.category === "prepared") return true;
            if (entry.category !== "items") return false;
            // for now we look for wand but ultimately, we will want to look for chip
            return actor.items.get<ConsumablePF2e<CharacterPF2e>>(entry.id.slice(0, -8))?.category === "wand";
        });

        if (!collections.length) {
            return [];
        }

        const rows: Record<string, DailyRowSelectOptionValue[]>[] = [];
        const maxRank = utils.getActorMaxRank(actor);

        for (const collection of collections) {
            for (const spell of collection) {
                const rank = spell.rank;
                if (rank > maxRank || spell.isCantrip) continue;

                rows[rank] ??= {};
                rows[rank][collection.name] ??= [];

                rows[rank][collection.name].push({
                    value: spell.id,
                    label: spell.name,
                });
            }
        }

        for (let i = 1; i < rows.length; i++) {
            const nextRow = rows[i + 1];
            if (!nextRow) break;

            for (const [group, options] of R.entries(rows[i])) {
                nextRow[group] ??= [];
                nextRow[group].push(...options);
            }
        }

        return R.map(rows.slice(1), (groups, i): DailyRowSelect => {
            const rank = (i + 1) as ZeroToTen;

            return {
                type: "select",
                slug: `rank${rank}`,
                label: utils.getSpellRankLabel(rank),
                options: R.pipe(
                    groups,
                    R.entries(),
                    R.flatMap(([group, options]) => {
                        return [{ group }, ...R.sortBy(options, R.prop("label"))];
                    }),
                ),
            };
        });
    },
    process: () => {},
});

export { viperFirmware };
