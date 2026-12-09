import { createDaily, DailyRowSelect, DailyRowSelectOptionValue } from "daily";
import {
    CharacterPF2e,
    ConsumablePF2e,
    getItemSourceId,
    OneToTen,
    R,
    SpellcastingEntryPF2e,
    SpellPF2e,
    SYSTEM,
} from "foundry-helpers";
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
        const prepared: { name: string; spells: SpellPF2e<CharacterPF2e>[] }[] = R.filter(
            actor.spellcasting.regular,
            (entry): entry is SpellcastingEntryPF2e<CharacterPF2e> & { spells: SpellPF2e<CharacterPF2e>[] } => {
                return entry.isPrepared && entry.tradition === "arcane" && !!entry.spells?.size;
            },
        );

        const chips: { name: string; spells: SpellPF2e<CharacterPF2e>[] }[] = R.pipe(
            actor.itemTypes.consumable,
            R.filter((item): item is ConsumablePF2e<CharacterPF2e> & { embeddedSpell: SpellPF2e<CharacterPF2e> } => {
                return item.category === "wand" && item.traits.has("tech") && !!item.embeddedSpell;
            }),
            R.map((item) => {
                return { name: item.name, spells: [item.embeddedSpell] };
            }),
        );

        if (prepared.length + chips.length === 0) {
            return [];
        }

        const rowsData: RowsData = {};

        for (const entry of [...prepared, ...chips]) {
            for (const spell of entry.spells) {
                const spellRank = spell.rank;
                if (spellRank > maxRank || spell.isCantrip) continue;

                for (let rank = spellRank; rank <= maxRank; rank++) {
                    const rowRank = (rowsData[rank] ??= { rank, groups: {} });
                    const rowGroup = (rowRank.groups[entry.name] ??= []);

                    rowGroup.push({
                        value: spell.parentItem?.id ?? spell.id,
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
            const item = actor.items.get(rows[slug] ?? "");
            const spell = item?.isOfType("consumable") ? item.embeddedSpell : item;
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
