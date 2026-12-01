import { createDaily, DailyRowSelect, DailyRowSelectOptionValue } from "daily";
import { CharacterPF2e, ConsumablePF2e, getItemSourceId, OneToTen, R, SYSTEM } from "foundry-helpers";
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
    prepare: (actor) => {
        const maxRank = utils.getActorMaxRank(actor);
        const ranks = R.fromKeys(R.range(1, maxRank + 1) as OneToTen[], (rank): RanksRecordEntry => {
            return { label: utils.getSpellRankLabel(rank), rank, slug: `rank${rank}` };
        }) as RanksRecord;
        return { maxRank, ranks };
    },
    rows: (actor, _items, { maxRank, ranks }) => {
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

        const rowsData: RowsData = {};

        for (const collection of collections) {
            for (const spell of collection) {
                const spellRank = spell.rank;
                if (spellRank > maxRank || spell.isCantrip) continue;

                for (let rank = spellRank; rank <= maxRank; rank++) {
                    const rowRank = (rowsData[rank] ??= { rank, groups: {} });
                    const rowGroup = (rowRank.groups[collection.name] ??= []);

                    rowGroup.push({
                        value: spell.id,
                        label: spell.name,
                    });
                }
            }
        }

        return R.pipe(
            rowsData,
            R.values(),
            R.sortBy(R.prop("rank")),
            R.map(({ groups, rank }): DailyRowSelect => {
                const { label, slug } = ranks[rank];

                return {
                    type: "select",
                    slug,
                    label,
                    options: R.flatMap(R.entries(groups), ([group, options]) => {
                        return [{ group }, ...R.sortBy(options, R.prop("label"))];
                    }),
                };
            }),
        );
    },
    process: async ({ actor, addItem, custom: { maxRank, ranks }, messages, rows }) => {
        for (const { label, rank, slug } of R.values(ranks)) {
            const spell = actor.items.get(rows[slug] ?? "");
            if (!spell?.isOfType("spell")) continue;

            const source = await utils.createSpellGemSource({ level: rank, spell });

            addItem(source);

            messages.add("gems", {
                label: `${spell.name} (${label})`,
                uuid: getItemSourceId(spell),
            });
        }
    },
});

type RowsData = Record<number, { groups: Record<string, DailyRowSelectOptionValue[]>; rank: OneToTen }>;

type OneToTenSlug<R extends OneToTen = OneToTen> = `rank${R}`;

type RanksRecordEntry<R extends OneToTen = OneToTen> = {
    label: string;
    slug: OneToTenSlug<R>;
    rank: R;
};

type RanksRecord = {
    [k in OneToTen]: RanksRecordEntry<k>;
};

export { viperFirmware };
