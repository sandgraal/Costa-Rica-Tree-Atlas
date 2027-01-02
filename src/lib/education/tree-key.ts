/**
 * Copyright (c) 2024-present Costa Rica Tree Atlas contributors
 * SPDX-License-Identifier: MIT
 *
 * Identification key: the groups, and the one group each tree belongs to.
 *
 * Sorted by hand on 2027-01-02. The leaf type is the one the tree's page
 * gives; where the page does not say, it is the leaf type of the genus. Not
 * yet read by a botanist.
 */

const words = (text: string) => text.trim().split(/\s+/);

export const KEY_GROUPS = {
  palms: words(`
    coco corozo coyol palma-de-escoba palma-suita palma-yolillo palmera-real
    pejibaye`),
  conifers: words(`ciprecillo cipres pino-caribeno podocarpus-oleifolius`),
  mangroves: words(`
    mangle-blanco mangle-botoncillo mangle-negro mangle-pinuela mangle-rojo
    sota`),
  otherForms: words(`
    bambu-gigante cana-agria cana-india flor-de-itabo pitahaya`),
  fan: words(`
    ceiba cortez-blanco cortez-negro corteza-amarilla lorito pochote
    pochote-de-agua roble-de-sabana`),
  three: words(`ajo jicaro poro`),
  twice: words(`
    carboncillo cenizaro cornizuelo flamboyan gallinazo gavilan guanacaste
    jacaranda quebracho sotacaballo`),
  bean: words(`
    almendro balsamo camibar cana-fistula carao cativo chirraca cocobolo
    cristobal cristobalito granadillo guaba guaba-bejuco guaba-machete
    guachipelin guapinol ira-rosa madero-negro nazareno sangrillo tamarindo
    zorrillo`),
  feather: words(`
    aceituno arrayan caoba caobilla carambola cedro-amargo cedro-dulce
    cedro-real comenegro copal guayacan-real indio-desnudo jaboncillo jobo
    jocote llama-del-bosque mamon mamon-chino nim ron-ron sardinillo`),
  whiteSap: words(`
    achotillo caimito contra fruta-de-pan higueron hule javillo lechoso
    lechoso-montanero manchineel matapalo mora nispero ojoche tempisque
    yellow-oleander yos zapote`),
  lobed: words(`balsa guarumbo-hembra guarumo panama papaya papayillo`),
  smell: words(`
    aguacate aguacatillo canelo chilillo eucalipto hoja-santa quizarra sigua`),
  pairs: words(`
    araza botarrama cas cedro-maria cerillo chancho-blanco copey
    guayaba-chilena guayabo lengua-de-vaca madrono manzana-de-agua melina nance
    pomarrosa quina teca`),
  single: words(`
    acacia-mangium alcornoque amarillon anona anona-colorada burio cacao
    cachimbo capulin chicalaba espavel fruta-dorada guacimo guacimo-colorado
    guacimo-molenillo guanabana guanabana-cimarrona guitite icaco laurel
    laurel-negro magnolia mango manu maranon muneco olla-de-mono orey papaturro
    peine-de-mico pilon roble-corrugata roble-de-altura roble-encino sura
    targua tirra zapatero`),
} satisfies Record<string, string[]>;

export type KeyGroup = keyof typeof KEY_GROUPS;

/** Each choice leads to another step or to a group of trees. */
export const KEY_STEPS: Record<string, { to: number | KeyGroup }>[] = [
  {
    palm: { to: "palms" },
    conifer: { to: "conifers" },
    mangrove: { to: "mangroves" },
    other: { to: "otherForms" },
    broadleaf: { to: 2 },
  },
  { leaflets: { to: 3 }, blade: { to: 5 } },
  {
    fan: { to: "fan" },
    three: { to: "three" },
    twice: { to: "twice" },
    feather: { to: 4 },
  },
  { pod: { to: "bean" }, noPod: { to: "feather" } },
  {
    whiteSap: { to: "whiteSap" },
    lobed: { to: "lobed" },
    smell: { to: "smell" },
    pairs: { to: "pairs" },
    single: { to: "single" },
  },
];

/** White sap that injures skin or eyes, beside the high and severe ratings. */
const HARMFUL_SAP = new Set(["yos"]);

export function isPoisonous(tree: {
  slug: string;
  toxicityLevel?: string;
}): boolean {
  return (
    ["high", "severe"].includes(tree.toxicityLevel ?? "") ||
    HARMFUL_SAP.has(tree.slug)
  );
}
