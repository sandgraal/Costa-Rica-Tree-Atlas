import { allTrees } from "contentlayer/generated";
import { describe, expect, it } from "vitest";

// The safety card prints these fields next to the child and pet badges, so a
// sentence that says "safe for children" under a "Not known" badge misleads.
const FIELDS = [
  "toxicityDetails",
  "safetyNotes",
  "wildlifeRisks",
  "skinContactDetails",
  "allergenDetails",
  "structuralRiskDetails",
] as const;

const SAFE = {
  en: /\bsafe(?:ly|st|r)?\b|non-?toxic|harmless|\b(?:no|without|minimal|zero) [^.]{0,30}(?:hazards?|dangers?|risks?|concerns?|worry|toxicity)\b|not toxic/i,
  es: /\bsegur[oa]s?\b|con seguridad|inofensiv|no (?:es |son )?t[oó]xic|\b(?:sin|cero|no hay) [^.]{0,30}(?:riesgos?|peligros?|preocupaci|toxicidad)|riesgo mínimo/i,
};

const AUDIENCE = {
  child: {
    en: /\bchild|\bkids?\b|\bschool|playground|toddler|\ball ages\b|\beveryone\b|\ball settings\b/i,
    es: /niñ|infant|escuel|escolar|todas las edades|para todos\b|todos los entornos/i,
  },
  pet: {
    en: /\bpets?\b|\bdogs?\b|\bcats?\b|domestic animals|\ball animals\b/i,
    es: /mascota|\bperros?\b|\bgatos?\b|animales domésticos|todos los animales/i,
  },
};

// Claims about the whole tree, whoever it is said to be safe for.
const BLANKET = {
  en: [
    /^(?:exceptionally safe|completely safe|completely non-?toxic|non-?toxic|no toxic parts)\b[^.]{0,20}\./i,
    /^(?!craft use).*\b(?:is|are) (?:completely|exceptionally|perfectly) (?:safe|non-?toxic|safe and non-?toxic)\.$/i,
    /one of the safest [^.]{0,15}trees|safe tree overall/i,
  ],
  es: [
    /^(?:excepcionalmente|completamente) segur[oa][^.]{0,20}\./i,
    /^(?:completamente )?no tóxic[oa][^.]{0,20}\.|^(?:sin|no tiene) partes tóxicas/i,
    /^(?!el uso).*\b(?:es|son) (?:completa|excepcional|perfecta)mente (?:segur[oa]s?|no tóxic[oa]s?|segur[oa] y no tóxic[oa])\.$/i,
    /uno de los árboles [^.]{0,15}más seguros|árbol seguro en general/i,
  ],
};

// Sentences that carry a warning, or say only what the sources record.
const QUALIFIED = {
  en: /toxic to|\bbut\b|though|dangerous|choking|keep\b|not safe|not known|no data|documented|reported|should not|(?:moderate|low|high) risk|supervis|unsuitable|not suitable|if ingested|upset/i,
  es: /tóxic[oa]s? para|\bpero\b|aunque|peligro|asfixia|manten|no son seguros|no se sabe|no hallamos|documentad|reportad|no deben|riesgo (?:moderado|bajo|alto)|supervis|inadecuad|no es adecuado|malestar/i,
};

type Locale = keyof typeof SAFE;

function contradictions(
  text: string,
  locale: Locale,
  flags: { child?: boolean; pet?: boolean },
  field: (typeof FIELDS)[number] = "safetyNotes"
): string[] {
  // The badges do not cover skin contact, wildlife or falling branches.
  const general = field === "toxicityDetails" || field === "safetyNotes";
  return text.split(/(?<=[.!?])\s+/).filter((sentence) => {
    if (QUALIFIED[locale].test(sentence)) return false;
    if (general && (flags.child !== true || flags.pet !== true)) {
      if (BLANKET[locale].some((claim) => claim.test(sentence))) return true;
    }
    return (["child", "pet"] as const).some(
      (audience) =>
        flags[audience] !== true &&
        AUDIENCE[audience][locale].test(sentence) &&
        SAFE[locale].test(sentence)
    );
  });
}

describe("safety text", () => {
  it("never promises more than the child and pet badges", () => {
    const found = allTrees.flatMap((tree) =>
      FIELDS.flatMap((field) =>
        contradictions(
          tree[field] ?? "",
          tree.locale as Locale,
          { child: tree.childSafe, pet: tree.petSafe },
          field
        ).map((s) => `${tree.locale}/${tree.slug} ${field}: ${s}`)
      )
    );
    expect(found).toEqual([]);
  });

  it.each([
    ["en", "Completely safe for children and pets."],
    ["en", "EXCEPTIONALLY SAFE."],
    ["en", "The tree poses minimal risk to people or pets."],
    ["es", "Seguro para niños y mascotas."],
    ["es", "EXCEPCIONALMENTE SEGURO."],
    ["es", "Los niños pueden comer el fruto con seguridad."],
  ] as const)("flags %s: %s", (locale, sentence) => {
    expect(contradictions(sentence, locale, {})).toEqual([sentence]);
  });

  it.each([
    ["en", "Chocolate is safe for humans but toxic to pets."],
    ["en", "The seeds are not safe for children."],
    ["es", "La pulpa no es tóxica, pero la semilla ha asfixiado a niños."],
    ["es", "No se sabe si es segura para niños o mascotas."],
  ] as const)("allows %s: %s", (locale, sentence) => {
    expect(contradictions(sentence, locale, {})).toEqual([]);
  });

  it("allows a claim once the badge says yes", () => {
    expect(contradictions("Safe for children.", "en", { child: true })).toEqual(
      []
    );
  });
});
