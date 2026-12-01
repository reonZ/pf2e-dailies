import { createDaily, DailyRuleElement } from "daily";
import { R, SYSTEM } from "foundry-helpers";

const ROUTINES = ["BolsterTheBlood", "BolsterTheFury", "BolsterTheMind"] as const;

const EFFECTS: Record<RoutineType, DailyRuleElement[]> = {
    BolsterTheBlood: [
        {
            key: "Resistance",
            type: "bleed",
            value: 2,
        },
        {
            key: "ItemAlteration",
            itemType: "condition",
            mode: "subtract",
            value: 2,
            property: "pd-recovery-dc",
            predicate: ["item:damage:type:bleed"],
        },
    ],
    BolsterTheFury: [
        {
            key: "FlatModifier",
            value: 2,
            predicate: ["item:damage:type:piercing", { or: ["target:trait:vampire", "blood-drinker"] }],
            selector: ["melee-strike-damage"],
            damageType: "piercing",
        },
    ],
    BolsterTheMind: [
        {
            key: "FlatModifier",
            value: 2,
            predicate: ["origin:trait:vampire", { or: ["item:slug:vampire-true-dominate", "item:slug:dominate"] }],
            type: "circumstance",
            selector: ["will-check"],
        },
        {
            key: "Note",
            title: "PF2E.SpecificRule.BastionOfBlasphemies.Background.BloodedByTheDead.BolsterTheMind.Label",
            selector: ["saving-throw"],
            text: "PF2E.SpecificRule.BastionOfBlasphemies.Background.BloodedByTheDead.BolsterTheMind.Note",
            predicate: ["item:trait:incapacitation", "item:trait:mental"],
        },
    ],
};

const bloodedDead = createDaily({
    key: "blooded-dead",
    items: [
        {
            slug: "background", // Blooded by the Dead
            uuid: SYSTEM.itemUuid(
                "Compendium.pf2e.backgrounds.Item.kW9aZ5uxAuACeYRL",
                "Compendium.pf2e-anachronism.backgrounds.Item.kW9aZ5uxAuACeYRL",
            ),
            required: true,
        },
    ],
    label: (_actor, items) => items.background.name,
    rows: (_actor) => {
        return [
            {
                type: "select",
                slug: "routine",
                options: R.map(ROUTINES, (value) => {
                    return { label: routineLabel(value), value };
                }),
            },
        ];
    },
    process: ({ addRule, items, messages, rows }) => {
        const routine = rows.routine as RoutineType;

        for (const source of EFFECTS[routine] ?? []) {
            addRule(items.background, source);
        }

        messages.add("routine", { uuid: items.background, label: routineLabel(routine) });
    },
});

function routineLabel(key: RoutineType): string {
    const label = `PF2E.SpecificRule.BastionOfBlasphemies.Background.BloodedByTheDead.${key}.Label`;
    return game.i18n.localize(label);
}

type RoutineType = (typeof ROUTINES)[number];

export { bloodedDead };
